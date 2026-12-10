import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, isDemo } from './supabase.js';
import { DEFAULT_SETTINGS } from './defaults.js';
import { uid } from './format.js';

const LS_KEY = 'tersa:v1:items';
const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const mergeSettings = (s = {}) => ({
  ...DEFAULT_SETTINGS,
  ...s,
  modules: { ...DEFAULT_SETTINGS.modules, ...(s.modules || {}) },
  prayer: { ...DEFAULT_SETTINGS.prayer, ...(s.prayer || {}) },
  todo: { ...DEFAULT_SETTINGS.todo, ...(s.todo || {}) }
});

const readLocal = () => { try { return JSON.parse(localStorage.getItem(LS_KEY)) || []; } catch { return []; } };
const writeLocal = (items) => { try { localStorage.setItem(LS_KEY, JSON.stringify(items)); } catch { /* stockage plein */ } };

// Administration simulée sur cet appareil (mode démo), mêmes règles que la vraie base
const DEMO_ADMIN = 'tersa:demo:admin';
function demoAdmin() {
  const load = () => { try { return { max: 3, members: [], invites: [], ...JSON.parse(localStorage.getItem(DEMO_ADMIN)) }; } catch { return { max: 3, members: [], invites: [] }; } };
  const save = (d) => localStorage.setItem(DEMO_ADMIN, JSON.stringify(d));
  const ok = (data = null) => Promise.resolve({ data, error: null });
  const fail = (message) => Promise.resolve({ data: null, error: { message } });
  const used = (d) => d.members.filter((m) => m.active && !m.disabled).length + d.invites.length;
  return {
    members: () => ok(load().members),
    invites: () => ok(load().invites),
    config: () => ok({ max_members: load().max }),
    createInvite: (label) => {
      const d = load();
      if (used(d) >= d.max) return fail('Limite atteinte : ajoutez des places');
      const r = () => Math.random().toString(16).slice(2).toUpperCase();
      const code = `TERSA-${r().slice(0, 4)}-${r().slice(0, 2)}`;
      d.invites.push({ code, label: label || null, created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 7 * 864e5).toISOString() });
      save(d); return ok(code);
    },
    revokeInvite: (code) => { const d = load(); d.invites = d.invites.filter((i) => i.code !== code); save(d); return ok(); },
    // Démo uniquement : fait comme si la personne avait utilisé son code
    simulateJoin: (code) => {
      const d = load(); const i = d.invites.find((x) => x.code === code); if (!i) return fail('Invitation introuvable');
      d.invites = d.invites.filter((x) => x.code !== code);
      d.members.push({ id: uid(), display_name: i.label || 'Personne invitée', email: '', active: true, disabled: false, created_at: new Date().toISOString() });
      save(d); return ok();
    },
    setDisabled: (id, disabled) => {
      const d = load();
      if (!disabled && used(d) >= d.max) return fail('Limite atteinte : ajoutez des places');
      d.members = d.members.map((m) => (m.id === id ? { ...m, disabled, active: m.active || !disabled } : m)); save(d); return ok();
    },
    deleteMember: (id) => { const d = load(); d.members = d.members.filter((m) => m.id !== id); save(d); return ok(); },
    setMax: (n) => { if (n < 0 || n > 100) return fail('Nombre invalide'); const d = load(); d.max = n; save(d); return ok(); }
  };
}

export function StoreProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [items, setItems] = useState(isDemo ? readLocal() : []);
  const [ready, setReady] = useState(isDemo);
  const [toast, setToast] = useState(null);

  const notify = useCallback((msg, kind = 'ok') => {
    const id = Date.now() + Math.random();
    setToast({ msg, kind, id });
    setTimeout(() => setToast((t) => (t && t.id === id ? null : t)), 3200);
  }, []);

  // ---------- Authentification ----------
  useEffect(() => {
    if (isDemo) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); if (!data.session) setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => { setSession(s); if (e === 'PASSWORD_RECOVERY') location.hash = '#/portail?pwd'; });
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadAll = useCallback(async () => {
    if (isDemo || !session) return;
    const { data: prof } = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    setProfile(prof || null);
    if (prof && prof.active && !prof.disabled) {
      const all = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from('items').select('id,kind,data,created_at').order('created_at').range(from, from + 999);
        if (error) { notify('Erreur de chargement : ' + error.message, 'err'); break; }
        all.push(...data);
        if (data.length < 1000) break;
      }
      setItems(all);
    } else setItems([]);
    setReady(true);
  }, [session, notify]);

  useEffect(() => { if (session) { setReady(false); loadAll(); } else if (!isDemo) { setProfile(null); setItems([]); } }, [session, loadAll]);

  useEffect(() => { if (isDemo) writeLocal(items); }, [items]);

  // ---------- Données ----------
  const add = useCallback(async (kind, data) => {
    const item = { id: uid(), kind, data, created_at: new Date().toISOString() };
    setItems((xs) => [...xs, item]);
    if (!isDemo) {
      const { error } = await supabase.from('items').insert({ id: item.id, kind, data });
      if (error) { setItems((xs) => xs.filter((x) => x.id !== item.id)); notify("Pas enregistré : " + error.message, 'err'); return null; }
    }
    return item;
  }, [notify]);

  const update = useCallback(async (id, data) => {
    let prev;
    setItems((xs) => xs.map((x) => { if (x.id !== id) return x; prev = x; return { ...x, data }; }));
    if (!isDemo) {
      const { error } = await supabase.from('items').update({ data, updated_at: new Date().toISOString() }).eq('id', id);
      if (error) { if (prev) setItems((xs) => xs.map((x) => (x.id === id ? prev : x))); notify('Pas modifié : ' + error.message, 'err'); }
    }
  }, [notify]);

  const remove = useCallback(async (id) => {
    let prev;
    setItems((xs) => { prev = xs; return xs.filter((x) => x.id !== id); });
    if (!isDemo) {
      const { error } = await supabase.from('items').delete().eq('id', id);
      if (error) { setItems(prev); notify('Pas supprimé : ' + error.message, 'err'); }
    }
  }, [notify]);

  const settingsItem = items.find((x) => x.kind === 'settings');
  const settings = useMemo(() => mergeSettings(settingsItem?.data), [settingsItem]);
  const saveSettings = useCallback(async (patch) => {
    const next = { ...settings, ...patch };
    if (settingsItem) await update(settingsItem.id, next); else await add('settings', next);
  }, [settings, settingsItem, add, update]);

  const byKind = useCallback((kind) => items.filter((x) => x.kind === kind), [items]);

  const importItems = useCallback(async (list) => {
    const clean = list.filter((x) => x && x.kind && x.data).map((x) => ({ id: uid(), kind: x.kind, data: x.data, created_at: x.created_at || new Date().toISOString() }));
    if (!isDemo) {
      for (let i = 0; i < clean.length; i += 500) {
        const { error } = await supabase.from('items').insert(clean.slice(i, i + 500).map(({ id, kind, data, created_at }) => ({ id, kind, data, created_at })));
        if (error) { notify('Import interrompu : ' + error.message, 'err'); return; }
      }
    }
    setItems((xs) => [...xs.filter((x) => !(x.kind === 'settings' && clean.some((c) => c.kind === 'settings'))), ...clean]);
    notify(`${clean.length} éléments importés`);
  }, [notify]);

  // ---------- Compte ----------
  const auth = useMemo(() => ({
    signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
    signUp: (email, password, name, invite) => supabase.auth.signUp({
      email, password, options: { data: { name, invite: invite || '' }, emailRedirectTo: location.origin + location.pathname }
    }),
    resetPassword: (email) => supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }),
    signOut: () => supabase.auth.signOut(),
    redeem: async (code) => { const r = await supabase.rpc('redeem_invite', { p_code: code }); if (!r.error) await loadAll(); return r; },
    checkInvite: (code) => supabase.rpc('invite_is_valid', { p_code: code }),
    reload: loadAll
  }), [loadAll]);

  // ---------- Administration ----------
  const admin = useMemo(() => (isDemo ? demoAdmin() : {
    members: () => supabase.from('profiles').select('*').eq('role', 'member').order('created_at'),
    invites: () => supabase.from('invites').select('*').is('used_by', null).eq('revoked', false).gt('expires_at', new Date().toISOString()).order('created_at'),
    config: () => supabase.from('app_config').select('*').eq('id', 1).maybeSingle(),
    createInvite: (label) => supabase.rpc('create_invite', { p_label: label || null }),
    revokeInvite: (code) => supabase.rpc('revoke_invite', { p_code: code }),
    setDisabled: (user, disabled) => supabase.rpc('set_member_disabled', { p_user: user, p_disabled: disabled }),
    deleteMember: (user) => supabase.rpc('delete_member', { p_user: user }),
    setMax: (n) => supabase.rpc('set_max_members', { p_max: n })
  }), []);

  const value = { isDemo, ready, session, profile, items, byKind, add, update, remove, settings, saveSettings, importItems, auth, admin, toast, notify };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
