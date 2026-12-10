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
  let t = new Date(base);
  // l'événement lui-même ne doit pas être passé (l'alerte « avant » peut l'être : on sonne alors à l'heure)
  const ok = (x) => x.getTime() >= from.getTime() - 60000;
  if (r.repeat === 'none' || !r.repeat) return ok(t) ? t : null;
  let guard = 0;
  while (!ok(t) && guard++ < 1000) {
    if (r.repeat === 'daily') t.setDate(t.getDate() + 1);
    else if (r.repeat === 'weekly') t.setDate(t.getDate() + 7);
    else if (r.repeat === 'monthly') t.setMonth(t.getMonth() + 1);
  }
  return t;
}

// Heure de l'alerte : « X min avant » ; si ce moment est déjà passé, on sonne à l'heure de l'événement
function alertAt(ev, beforeMin, now) {
  const at = new Date(ev.getTime() - (Number(beforeMin) || 0) * 60000);
  return at.getTime() < now.getTime() ? { at: new Date(ev), before: 0 } : { at, before: Number(beforeMin) || 0 };
}

// Liste des rappels à venir (prières + rappels personnels), triés
export function upcoming(settings, reminders, now = new Date(), hours = 48, slots = [], todos = [], extra = {}) {
  const end = now.getTime() + hours * 3600000;
  const nDays = Math.ceil(hours / 24) + 1;
  const out = [];
  if (settings.modules.prieres && settings.prayer.enabled) {
    for (let d = 0; d < nDays; d++) {
      const day = new Date(now); day.setDate(day.getDate() + d);
      prayerEvents(settings, slots, day).forEach((p) => {
        if (!p.active) return;
        const { at, before } = alertAt(p.time, p.before, now);
        if (p.time.getTime() >= now.getTime() - 60000 && at.getTime() <= end) {
          const days = p.slot?.data.days;
          const rrule = p.auto || !days || days.length === 7 || !days.length ? 'FREQ=DAILY' : 'FREQ=WEEKLY;BYDAY=' + days.map((x) => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][x]).join(',');
          out.push({ key: `priere:${dayKey(p.time)}:${p.key}`, category: 'Prière', title: `${p.name} à ${fmt(p.time)}`, at, eventTime: p.time, before, rrule });
        }
      });
    }
  }
  reminders.forEach((r) => {
    if (r.data.active === false) return;
    const t = nextOccurrence(r.data, now);
    if (!t) return;
    const rrule = { daily: 'FREQ=DAILY', weekly: 'FREQ=WEEKLY', monthly: 'FREQ=MONTHLY' }[r.data.repeat];
    // rappels répétés : toutes les occurrences de la période (le serveur les envoie même sans rouvrir l'appli)
    let occ = t, guard = 0;
    while (occ && guard++ < 400) {
      const { at, before } = alertAt(occ, r.data.before, now);
      if (at.getTime() > end) break;
      out.push({ key: `rappel:${r.id}:${occ.getTime()}`, id: r.id, category: r.data.category || 'Autre', title: r.data.title, at, eventTime: occ, before, repeat: r.data.repeat, rrule });
      if (!rrule) break;
      occ = new Date(occ);
      if (r.data.repeat === 'daily') occ.setDate(occ.getDate() + 1);
      else if (r.data.repeat === 'weekly') occ.setDate(occ.getDate() + 7);
      else occ.setMonth(occ.getMonth() + 1);
    }
  });
  // Factures : quelques jours avant + le jour même
  if (settings.modules.factures !== false) (extra.bills || []).forEach((b) => {
    const d = b.data; if (d.active === false || !d.nextDue) return;
    const [h, m] = (d.time || '09:00').split(':').map(Number);
    const due = new Date(d.nextDue + 'T00:00'); due.setHours(h, m, 0, 0);
    const pts = [[0, 'day']]; if (Number(d.remindDays) > 0) pts.unshift([Number(d.remindDays), 'pre']);
    pts.forEach(([days, tag]) => {
      const at = new Date(due.getTime() - days * 864e5);
      if (at.getTime() >= now.getTime() - 15 * 60000 && at.getTime() <= end)
        out.push({ key: `bill:${b.id}:${d.nextDue}:${tag}`, category: 'Facture', title: days ? `${d.name} à payer dans ${days} jour${days > 1 ? 's' : ''}` : `${d.name} à payer aujourd'hui`, at, eventTime: due, before: 0 });
    });
  });
  // Dettes et prêts : le jour de l'échéance
  if (settings.modules.dettes !== false) (extra.debts || []).forEach((x) => {
    const d = x.data; if (d.settled || !d.due || d.remind === false) return;
    const at = new Date(d.due + 'T09:00');
    if (at.getTime() >= now.getTime() - 15 * 60000 && at.getTime() <= end)
      out.push({ key: `debt:${x.id}:${d.due}`, category: 'Dette', title: d.direction === 'owed' ? `${d.person} doit vous rembourser` : `Rembourser ${d.person}`, at, eventTime: at, before: 0 });
  });

  // Tâches « À faire » avec rappel + récapitulatif quotidien
  for (let d = 0; d < nDays; d++) {
    const day = new Date(now); day.setDate(day.getDate() + d);
    const dk = dayKey(day);
    todos.forEach((t) => {
      if (!t.data.remind || !t.data.time || !todoOn(t.data, dk)) return;
      const [h, m] = t.data.time.split(':').map(Number);
      const ev = new Date(day); ev.setHours(h, m, 0, 0);
      const { at, before } = alertAt(ev, t.data.before, now);
      if (ev.getTime() >= now.getTime() - 60000 && at.getTime() <= end) out.push({ key: `todo:${t.id}:${dk}`, category: 'À faire', title: t.data.title, at, eventTime: ev, before, rrule: t.data.repeat === 'daily' ? 'FREQ=DAILY' : undefined });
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
        if (reg) await reg.showNotification(`Tersa · ${e.title}`, { body, icon: './icon-192.png', badge: './icon-192.png', tag: e.key, renotify: true, requireInteraction: true, vibrate: [300, 150, 300, 150, 600] });
        else new Notification(`Tersa · ${e.title}`, { body });
      }
    } catch { /* notification refusée */ }
  }
  localStorage.setItem(SEEN, JSON.stringify([...s].slice(-300)));
  return due;
}

// Tous les rappels à venir, à partir des données de l'utilisateur
export function allUpcoming(settings, byKind, now = new Date(), hours = 48) {
  return upcoming(settings, byKind('reminder'), now, hours, byKind('prayerSlot'), byKind('todo'), { bills: byKind('bill'), debts: byKind('debt') });
}
