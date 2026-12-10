import { prayerEvents } from './prayer.js';
import { todoOn } from './todo.js';
import { dayKey } from './format.js';

export const REPEATS = [
  ['none', 'Une seule fois'],
  ['daily', 'Tous les jours'],
  ['weekly', 'Toutes les semaines'],
  ['monthly', 'Tous les mois']
];

// Prochaine occurrence d'un rappel (à partir de "from")
export function nextOccurrence(r, from = new Date()) {
  const base = new Date(r.datetime);
  if (isNaN(base)) return null;
  const before = (Number(r.before) || 0) * 60000;
  let t = new Date(base);
  const ok = (x) => x.getTime() - before >= from.getTime() - 60000;
  if (r.repeat === 'none' || !r.repeat) return ok(t) ? t : null;
  let guard = 0;
  while (!ok(t) && guard++ < 1000) {
    if (r.repeat === 'daily') t.setDate(t.getDate() + 1);
    else if (r.repeat === 'weekly') t.setDate(t.getDate() + 7);
    else if (r.repeat === 'monthly') t.setMonth(t.getMonth() + 1);
  }
  return t;
}

// Liste des rappels à venir (prières + rappels personnels), triés
export function upcoming(settings, reminders, now = new Date(), hours = 48, slots = [], todos = []) {
  const end = now.getTime() + hours * 3600000;
  const out = [];
  if (settings.modules.prieres && settings.prayer.enabled) {
    for (let d = 0; d < 2; d++) {
      const day = new Date(now); day.setDate(day.getDate() + d);
      prayerEvents(settings, slots, day).forEach((p) => {
        if (!p.active) return;
        const at = new Date(p.time.getTime() - p.before * 60000);
        if (p.time.getTime() >= now.getTime() - 60000 && at.getTime() <= end) {
          out.push({ key: `priere:${dayKey(p.time)}:${p.key}`, category: 'Prière', title: `${p.name} à ${fmt(p.time)}`, at, eventTime: p.time, before: p.before });
        }
      });
    }
  }
  reminders.forEach((r) => {
    if (r.data.active === false) return;
    const t = nextOccurrence(r.data, now);
    if (!t) return;
    const at = new Date(t.getTime() - (Number(r.data.before) || 0) * 60000);
    if (at.getTime() <= end) out.push({ key: `rappel:${r.id}:${t.getTime()}`, id: r.id, category: r.data.category || 'Autre', title: r.data.title, at, eventTime: t, before: r.data.before, repeat: r.data.repeat });
  });
  // Tâches « À faire » avec rappel + récapitulatif quotidien
  for (let d = 0; d < 2; d++) {
    const day = new Date(now); day.setDate(day.getDate() + d);
    const dk = dayKey(day);
    todos.forEach((t) => {
      if (!t.data.remind || !t.data.time || !todoOn(t.data, dk)) return;
      const [h, m] = t.data.time.split(':').map(Number);
      const ev = new Date(day); ev.setHours(h, m, 0, 0);
      const at = new Date(ev.getTime() - (Number(t.data.before) || 0) * 60000);
      if (ev.getTime() >= now.getTime() - 60000 && at.getTime() <= end) out.push({ key: `todo:${t.id}:${dk}`, category: 'À faire', title: t.data.title, at, eventTime: ev, before: Number(t.data.before) || 0 });
    });
    const rc = settings.todo;
    if (rc?.recap && rc.recapTime) {
      const [h, m] = rc.recapTime.split(':').map(Number);
      const ev = new Date(day); ev.setHours(h, m, 0, 0);
      if (ev.getTime() >= now.getTime() - 60000 && ev.getTime() <= end) out.push({ key: `recap:${dk}`, category: 'À faire', title: 'Votre liste À faire du jour', at: ev, eventTime: ev, before: 0 });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

const fmt = (d) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

const SEEN = 'tersa:notified';
const seen = () => { try { return new Set(JSON.parse(localStorage.getItem(SEEN)) || []); } catch { return new Set(); } };

// Envoie les notifications arrivées à échéance. Renvoie celles envoyées.
export async function fireDue(list, now = new Date()) {
  const s = seen();
  const due = list.filter((e) => e.at <= now && now - e.at < 15 * 60000 && !s.has(e.key));
  if (!due.length) return [];
  for (const e of due) {
    s.add(e.key);
    const body = e.before ? `Dans ${e.before} min · ${e.category}` : e.category;
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (reg) await reg.showNotification(`Tersa · ${e.title}`, { body, icon: './icon-192.png', badge: './icon-192.png', tag: e.key });
        else new Notification(`Tersa · ${e.title}`, { body });
      }
    } catch { /* notification refusée */ }
  }
  localStorage.setItem(SEEN, JSON.stringify([...s].slice(-300)));
  return due;
}
