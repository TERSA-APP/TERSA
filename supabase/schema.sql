-- =====================================================================
-- Tersa : base de données Supabase
-- À coller une seule fois dans Supabase > SQL Editor > New query > Run.
--
-- Principes :
--  * Le PREMIER compte créé devient l'administrateur (vous).
--  * Les autres ne peuvent s'inscrire qu'avec un code d'invitation créé
--    par l'administrateur, dans la limite du nombre de places.
--  * Chaque portail ne voit QUE ses propres données (Row Level Security).
--    L'administrateur voit la liste des invités, jamais leurs données.
--  * Un accès désactivé ne peut plus lire ni écrire de données.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  display_name text,
  role text not null default 'member' check (role in ('admin','member')),
  active boolean not null default false,
  disabled boolean not null default false,
  invited_with text,
  created_at timestamptz not null default now()
);

create table if not exists public.app_config (
  id int primary key default 1 check (id = 1),
  max_members int not null default 3 check (max_members between 0 and 100)
);
insert into public.app_config (id) values (1) on conflict do nothing;

create table if not exists public.invites (
  code text primary key,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users on delete set null,
  used_at timestamptz,
  revoked boolean not null default false,
  label text
);
alter table public.invites add column if not exists label text;

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists items_user_kind on public.items (user_id, kind);
-- Limites de taille (empêche de remplir la base)
alter table public.items drop constraint if exists items_taille_max;
alter table public.items add constraint items_taille_max check (pg_column_size(data) <= 102400 and char_length(kind) <= 40);
alter table public.profiles drop constraint if exists profiles_nom_max;
alter table public.profiles add constraint profiles_nom_max check (display_name is null or char_length(display_name) <= 80);

-- ---------- Fonctions utilitaires ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and not disabled);
$$;

create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and active and not disabled);
$$;

-- Places occupées = invités actifs non désactivés + invitations en attente
create or replace function public.seats_used() returns int
language sql stable security definer set search_path = public as $$
  select
    (select count(*) from profiles where role = 'member' and active and not disabled)::int
  + (select count(*) from invites where used_by is null and not revoked and expires_at > now())::int;
$$;

create or replace function public.invite_is_valid(p_code text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from invites
    where code = upper(trim(p_code)) and used_by is null and not revoked and expires_at > now()
  );
$$;

-- ---------- Création automatique du profil à l'inscription ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data->>'invite', '')));
  v_name text := left(coalesce(new.raw_user_meta_data->>'name', ''), 80);
begin
  if not exists (select 1 from profiles where role = 'admin') then
    insert into profiles (id, email, display_name, role, active)
    values (new.id, new.email, v_name, 'admin', true);
  elsif v_code <> '' and invite_is_valid(v_code) then
    update invites set used_by = new.id, used_at = now() where code = v_code;
    insert into profiles (id, email, display_name, role, active, invited_with)
    values (new.id, new.email, v_name, 'member', true, v_code);
  else
    -- sécurité : aucune inscription sans code valide une fois l'administrateur créé
    raise exception 'TERSA_CODE_INVITATION_REQUIS';
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------- Actions (RPC) ----------
-- Utiliser un code pour un compte déjà créé mais pas encore actif
create or replace function public.redeem_invite(p_code text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_code text := upper(trim(p_code));
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  if exists (select 1 from profiles where id = auth.uid() and active) then return true; end if;
  if not invite_is_valid(v_code) then raise exception 'Code invalide ou expiré'; end if;
  update invites set used_by = auth.uid(), used_at = now() where code = v_code;
  update profiles set active = true, invited_with = v_code where id = auth.uid();
  return true;
end $$;

-- Créer un code d'invitation (administrateur uniquement), avec le nom de la personne
drop function if exists public.create_invite();
create or replace function public.create_invite(p_label text default null) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  v_max int;
begin
  if not is_admin() then raise exception 'Seul l''administrateur peut inviter'; end if;
  select max_members into v_max from app_config where id = 1;
  if seats_used() >= v_max then raise exception 'Limite atteinte : ajoutez des places'; end if;
  loop
    -- gen_random_uuid() est intégré à Postgres ; ses 12 premiers caractères sont aléatoires
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
    v_code := 'TERSA-' || substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4) || '-' || substr(v_code, 9, 4);
    exit when not exists (select 1 from invites where code = v_code);
  end loop;
  insert into invites (code, created_by, label) values (v_code, auth.uid(), left(nullif(trim(p_label), ''), 60));
  return v_code;
end $$;

create or replace function public.revoke_invite(p_code text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Réservé à l''administrateur'; end if;
  update invites set revoked = true where code = p_code and used_by is null;
end $$;

-- Désactiver / réactiver l'accès d'un invité
create or replace function public.set_member_disabled(p_user uuid, p_disabled boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_max int;
begin
  if not is_admin() then raise exception 'Réservé à l''administrateur'; end if;
  if p_user = auth.uid() then raise exception 'Impossible de vous désactiver vous-même'; end if;
  if not p_disabled then
    select max_members into v_max from app_config where id = 1;
    if seats_used() >= v_max then raise exception 'Limite atteinte : ajoutez des places'; end if;
  end if;
  -- réactiver une personne l'active aussi (utile pour quelqu'un inscrit sans code)
  update profiles set disabled = p_disabled, active = (active or not p_disabled) where id = p_user and role = 'member';
end $$;

-- Supprimer définitivement une personne et toutes ses données (administrateur uniquement)
create or replace function public.delete_member(p_user uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not is_admin() then raise exception 'Réservé à l''administrateur'; end if;
  if p_user = auth.uid() then raise exception 'Impossible de supprimer votre propre compte'; end if;
  if not exists (select 1 from profiles where id = p_user and role = 'member') then raise exception 'Personne introuvable'; end if;
  delete from items where user_id = p_user;
  delete from profiles where id = p_user;
  begin
    delete from auth.users where id = p_user;
  exception when others then
    null; -- le compte de connexion reste mais n'a plus aucun accès ni donnée
  end;
end $$;

-- Fixer le nombre de personnes autorisées
create or replace function public.set_max_members(p_max int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Réservé à l''administrateur'; end if;
  if p_max < 0 or p_max > 100 then raise exception 'Nombre invalide'; end if;
  update app_config set max_members = p_max where id = 1;
end $$;

revoke all on function public.create_invite(text) from public, anon;
revoke all on function public.delete_member(uuid) from public, anon;
revoke all on function public.revoke_invite(text) from public, anon;
revoke all on function public.set_member_disabled(uuid, boolean) from public, anon;
revoke all on function public.set_max_members(int) from public, anon;
revoke all on function public.redeem_invite(text) from public, anon;
grant execute on function public.create_invite(text) to authenticated;
grant execute on function public.delete_member(uuid) to authenticated;
grant execute on function public.revoke_invite(text) to authenticated;
grant execute on function public.set_member_disabled(uuid, boolean) to authenticated;
grant execute on function public.set_max_members(int) to authenticated;
grant execute on function public.redeem_invite(text) to authenticated;
grant execute on function public.invite_is_valid(text) to anon, authenticated;
-- Fonctions internes : pas appelables depuis l'extérieur sans connexion
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_active() from public, anon;
revoke all on function public.seats_used() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_active() to authenticated;
grant execute on function public.seats_used() to authenticated;

-- ---------- Droits sur les tables (les règles RLS ci-dessous filtrent ensuite les lignes) ----------
grant usage on schema public to authenticated, anon;
grant select on public.profiles to authenticated;
grant select on public.app_config to authenticated;
grant select on public.invites to authenticated;
grant select, insert, update, delete on public.items to authenticated;

-- ---------- Sécurité : Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.app_config enable row level security;
alter table public.invites enable row level security;
alter table public.items enable row level security;

drop policy if exists "profil: soi ou admin" on public.profiles;
create policy "profil: soi ou admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());

drop policy if exists "profil: modifier son nom" on public.profiles;
create policy "profil: modifier son nom" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- Empêche un utilisateur de changer lui-même son rôle ou son statut
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

drop policy if exists "config: lecture" on public.app_config;
create policy "config: lecture" on public.app_config
  for select to authenticated using (true);

drop policy if exists "invitations: admin" on public.invites;
create policy "invitations: admin" on public.invites
  for select to authenticated using (public.is_admin());

-- Chaque portail ne voit et ne modifie que SES données
drop policy if exists "items: lecture" on public.items;
create policy "items: lecture" on public.items
  for select to authenticated using (user_id = auth.uid() and public.is_active());
drop policy if exists "items: ajout" on public.items;
create policy "items: ajout" on public.items
  for insert to authenticated with check (user_id = auth.uid() and public.is_active());
drop policy if exists "items: modification" on public.items;
create policy "items: modification" on public.items
  for update to authenticated using (user_id = auth.uid() and public.is_active())
  with check (user_id = auth.uid());
drop policy if exists "items: suppression" on public.items;
create policy "items: suppression" on public.items
  for delete to authenticated using (user_id = auth.uid() and public.is_active());

-- =====================================================================
-- Rappels envoyés par le serveur (notifications push, application fermée)
-- Les clés VAPID et le secret du déclencheur sont dans le coffre-fort
-- (vault) sous les noms tersa_vapid_public, tersa_vapid_private,
-- tersa_cron_secret. Ils ne sont JAMAIS écrits dans ce fichier.
-- Fonction serveur : supabase/functions/send-reminders (verify_jwt = false,
-- protégée par l'en-tête x-cron-secret). Déclenchement : pg_cron chaque minute.
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  keys jsonb not null check (pg_column_size(keys) <= 2000),
  user_agent text check (char_length(user_agent) <= 300),
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "abonnements: les miens" on public.push_subscriptions;
create policy "abonnements: les miens" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid() and public.is_active()) with check (user_id = auth.uid() and public.is_active());
grant select, insert, update, delete on public.push_subscriptions to authenticated;

create table if not exists public.notification_queue (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text not null check (char_length(key) <= 200),
  at timestamptz not null,
  title text not null check (char_length(title) <= 200),
  body text check (char_length(body) <= 300),
  sent_at timestamptz,
  last_error text check (last_error is null or char_length(last_error) <= 500),
  unique (user_id, key)
);
create index if not exists notification_queue_due on public.notification_queue (at) where sent_at is null;
alter table public.notification_queue enable row level security;
drop policy if exists "file: la mienne" on public.notification_queue;
create policy "file: la mienne" on public.notification_queue for all to authenticated
  using (user_id = auth.uid() and public.is_active()) with check (user_id = auth.uid() and public.is_active());
grant select, insert, update, delete on public.notification_queue to authenticated;

create or replace function public.sync_notifications(p_items jsonb) returns int
language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  if not public.is_active() then raise exception 'Accès inactif'; end if;
  if jsonb_array_length(p_items) > 300 then raise exception 'Trop de rappels'; end if;
  delete from notification_queue where user_id = auth.uid() and sent_at is null;
  insert into notification_queue (key, at, title, body)
  select left(i->>'key', 200), (i->>'at')::timestamptz, left(i->>'title', 200), left(i->>'body', 300)
  from jsonb_array_elements(p_items) i
  where (i->>'at')::timestamptz > now() - interval '5 minutes'
  on conflict (user_id, key) do nothing;
  get diagnostics n = row_count;
  delete from notification_queue where user_id = auth.uid() and sent_at < now() - interval '7 days';
  return n;
end $$;
revoke all on function public.sync_notifications(jsonb) from public, anon;
grant execute on function public.sync_notifications(jsonb) to authenticated;

create or replace function public.push_secrets() returns jsonb
language sql security definer set search_path = public, vault as $$
  select jsonb_object_agg(name, decrypted_secret) from vault.decrypted_secrets
  where name in ('tersa_vapid_public', 'tersa_vapid_private', 'tersa_cron_secret');
$$;
revoke all on function public.push_secrets() from public, anon, authenticated;
grant execute on function public.push_secrets() to service_role;
grant select, update, delete on public.notification_queue to service_role;
grant select, delete on public.push_subscriptions to service_role;
grant select on public.profiles to service_role;

-- Déclencheur (à créer une fois, après avoir mis les secrets dans le vault) :
-- select cron.schedule('tersa-envoi-rappels', '* * * * *', $cron$
--   select net.http_post(url := 'https://<REF>.supabase.co/functions/v1/send-reminders',
--     headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',
--       (select decrypted_secret from vault.decrypted_secrets where name = 'tersa_cron_secret')),
--     body := '{}'::jsonb, timeout_milliseconds := 20000);
-- $cron$);
