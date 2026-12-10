import { supabase, isDemo } from './supabase.js';
import { allUpcoming } from './reminders.js';

// Clé publique VAPID (publique par conception ; la clé privée est dans le coffre-fort Supabase)
export const VAPID_PUBLIC = 'BKVuW2coqRF2EPhMJXQXykGR1LDIuDtQIIZ23o3CnA_Yuum6P-u-FkYPKplr3z2-ERJiYjERwkZ73xSuqaVWxbY';

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

const b64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };

export async function pushStatus() {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

export async function enablePush() {
  if (isDemo) throw new Error('Disponible avec la sauvegarde en ligne');
  if (!pushSupported()) throw new Error(isIOS() && !isStandalone() ? "Sur iPhone, installez d'abord Tersa sur l'écran d'accueil" : 'Ce navigateur ne gère pas les notifications');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notifications refusées');
  const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register('./sw.js'));
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC) });
  const j = sub.toJSON();
  await supabase.from('push_subscriptions').delete().eq('endpoint', j.endpoint);
  const { error } = await supabase.from('push_subscriptions').insert({ endpoint: j.endpoint, keys: j.keys, user_agent: navigator.userAgent.slice(0, 300) });
  if (error) throw error;
  return true;
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) { await supabase?.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
}

// Envoie au serveur les rappels des 14 prochains jours
export async function syncQueue(settings, byKind) {
  if (isDemo || !supabase) return;
  const list = allUpcoming(settings, byKind, new Date(), 24 * 14).slice(0, 300).map((e) => ({
    key: e.key, at: e.at.toISOString(), title: e.title,
    body: e.before ? `Dans ${e.before >= 60 ? (e.before === 1440 ? '1 jour' : e.before / 60 + ' h') : e.before + ' min'} · ${e.category}` : e.category
  }));
  await supabase.rpc('sync_notifications', { p_items: list });
}
