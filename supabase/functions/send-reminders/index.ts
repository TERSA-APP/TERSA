// Tersa : envoie les rappels arrivés à échéance en notifications « push »,
// même quand l'application est fermée. Appelé chaque minute par pg_cron.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

Deno.serve(async (req: Request) => {
  const { data: secrets, error: se } = await db.rpc("push_secrets");
  if (se || !secrets) return new Response("config", { status: 500 });
  if (req.headers.get("x-cron-secret") !== secrets.tersa_cron_secret) return new Response("interdit", { status: 401 });

  webpush.setVapidDetails("https://tersa-app.github.io/TERSA/", secrets.tersa_vapid_public, secrets.tersa_vapid_private);

  const now = new Date();
  const { data: due, error } = await db.from("notification_queue")
    .select("id,user_id,key,title,body,at")
    .is("sent_at", null).lte("at", now.toISOString()).gte("at", new Date(now.getTime() - 30 * 60000).toISOString())
    .order("at").limit(500);
  if (error) return new Response(error.message, { status: 500 });
  if (!due?.length) return Response.json({ envoyees: 0 });

  const users = [...new Set(due.map((d) => d.user_id))];
  const [{ data: subs }, { data: profs }] = await Promise.all([
    db.from("push_subscriptions").select("id,user_id,endpoint,keys").in("user_id", users),
    db.from("profiles").select("id,active,disabled").in("id", users),
  ]);
  const ok = new Set((profs || []).filter((p) => p.active && !p.disabled).map((p) => p.id));
  let sent = 0;
  const dead: number[] = [];

  for (const n of due) {
    let lastError: string | null = null;
    if (ok.has(n.user_id)) {
      const payload = JSON.stringify({ title: `Tersa · ${n.title}`, body: n.body || "", tag: n.key, url: "./#/prieres" });
      for (const s of (subs || []).filter((x) => x.user_id === n.user_id)) {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: 1800, urgency: "high" });
          sent++;
        } catch (e) {
          const err = e as { statusCode?: number; body?: string; message?: string };
          const code = err.statusCode;
          lastError = `${code ?? "?"} ${err.body || err.message || String(e)}`.slice(0, 480);
          console.error("push échec", lastError);
          if (code === 404 || code === 410) dead.push(s.id);
        }
      }
    }
    await db.from("notification_queue").update({ sent_at: new Date().toISOString(), last_error: lastError }).eq("id", n.id);
  }
  if (dead.length) await db.from("push_subscriptions").delete().in("id", dead);
  return Response.json({ envoyees: sent, rappels: due.length });
});
