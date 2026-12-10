import { prayerEvents } from './prayer.js';
import { dayKey } from './format.js';

// Un rappel personnel a-t-il lieu ce jour-là ? Renvoie l'heure de l'occurrence ou null.
export function reminderOn(r, day) {
  const base = new Date(r.datetime);
  if (isNaN(base)) return null;
  const d = new Date(day + 'T00:00');
  const start = new Date(base); start.setHours(0, 0, 0, 0);
  if (d < start) return null;
  const at = new Date(d); at.setHours(base.getHours(), base.getMinutes(), 0, 0);
  switch (r.repeat) {
    case 'daily': return at;
    case 'weekly': return d.getDay() === base.getDay() ? at : null;
    case 'monthly': return d.getDate() === base.getDate() ? at : null;
    default: return dayKey(base) === day ? at : null;
  }
}

// Une tâche manuelle a-t-elle lieu ce jour-là ?
export function todoOn(t, day) {
  if (t.repeat === 'daily') return (!t.day || t.day <= day) && !(t.skip || []).includes(day);
  return t.day === day;
}

const atTime = (day, hhmm) => { if (!hhmm) return null; const [h, m] = hhmm.split(':').map(Number); const x = new Date(day + 'T00:00'); x.setHours(h, m, 0, 0); return x; };

// Liste de la journée : prières, rappels, tâches de travail à échéance et tâches manuelles
export function dayList({ settings, items, byKind }, day) {
  const checks = new Set(byKind('check').filter((c) => c.data.day === day).map((c) => c.data.key));
  const out = [];
  if (settings.modules.prieres) {
    const logs = byKind('prayer').filter((l) => l.data.day === day);
    prayerEvents(settings, byKind('prayerSlot'), new Date(day + 'T12:00')).forEach((p) => {
      const log = logs.find((l) => l.data.key === p.key);
      out.push({ key: 'prayer:' + p.key, type: 'prayer', label: p.name, cat: 'Prière', time: p.time, done: !!log, log, prayerKey: p.key, prayerName: p.name });
    });
  }
  byKind('reminder').forEach((r) => {
    if (r.data.active === false) return;
    const t = reminderOn(r.data, day);
    if (t) { const key = `rem:${r.id}:${day}`; out.push({ key, type: 'reminder', label: r.data.title, cat: r.data.category || 'Rappel', time: t, done: checks.has(key), source: r }); }
  });
  if (settings.modules.travail) {
    const rubs = new Map(byKind('rubrique').map((r) => [r.id, r.data.name]));
    byKind('work').forEach((w) => {
      if (w.data.due !== day) return;
      out.push({ key: 'work:' + w.id, type: 'work', label: w.data.task, cat: rubs.get(w.data.rubriqueId) || 'Travail', time: null, done: w.data.status === 'Terminé', source: w });
    });
  }
  if (settings.modules.factures !== false) byKind('bill').forEach((b) => {
    const d = b.data; if (d.active === false) return;
    if (d.nextDue === day) out.push({ key: 'bill:' + b.id, type: 'bill', label: `Payer ${d.name}`, cat: 'Facture', time: atTime(day, d.time || '09:00'), done: false, source: b });
    else if (d.paidFor === day) out.push({ key: 'bill:' + b.id + ':paid', type: 'bill', label: `Payer ${d.name}`, cat: 'Facture', time: atTime(day, d.time || '09:00'), done: true, source: b, paid: true });
  });
  if (settings.modules.dettes !== false) byKind('debt').forEach((x) => {
    const d = x.data; if (d.settled || d.due !== day) return;
    out.push({ key: 'debt:' + x.id, type: 'debt', label: d.direction === 'owed' ? `${d.person} doit vous rembourser` : `Rembourser ${d.person}`, cat: 'Dette', time: null, done: false, source: x });
  });
  byKind('todo').forEach((t) => {
    if (!todoOn(t.data, day)) return;
    const key = `todo:${t.id}:${day}`;
    out.push({ key, type: 'todo', label: t.data.title, cat: t.data.repeat === 'daily' ? 'Chaque jour' : 'À faire', time: atTime(day, t.data.time), done: checks.has(key), source: t });
  });
  return out.sort((a, b) => (a.done - b.done) || ((a.time ? a.time.getTime() : 9e15) - (b.time ? b.time.getTime() : 9e15)));
}
