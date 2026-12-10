import { num, duration } from './format.js';
import { PRAYERS } from './defaults.js';

// Transforme un élément en ligne lisible pour la chronologie
export function describe(x, ctx) {
  const d = x.data;
  switch (x.kind) {
    case 'op': return { label: d.note || d.category, sub: d.note ? `${d.category} · ${d.account}` : d.account, value: (d.type === 'in' ? '+ ' : '− ') + num(d.amount), tone: d.type === 'in' ? 'in' : 'out', sign: d.type === 'in' ? '+' : '−' };
    case 'saving': return { label: `Épargne · ${ctx.goalName(d.goalId)}`, sub: d.note || (d.type === 'in' ? 'Versement' : 'Retrait'), value: (d.type === 'in' ? '+ ' : '− ') + num(d.amount), tone: 'acc', sign: 'É' };
    case 'workout': return { label: `Sport · ${d.type}`, sub: (d.exercises || []).map((e) => e.name).join(', ') || d.note || 'Séance', value: duration(d.minutes), tone: 'acc', sign: 'S' };
    case 'study': return { label: `Étude · ${d.subject}`, sub: d.topic || d.note || '', value: duration(d.minutes), tone: 'acc', sign: 'É' };
    case 'work': return { label: d.task, sub: `${ctx.rubName(d.rubriqueId)} · ${d.status}`, value: d.minutes ? duration(d.minutes) : '', tone: 'acc', sign: 'T' };
    case 'prayer': { const n = ctx.slotName(d.key) || PRAYERS.find((p) => p.key === d.key)?.name || d.name || 'Prière'; return { label: /pri[eè]re/i.test(n) ? n : `Prière · ${n}`, sub: 'Faite', value: '✓', tone: 'acc', sign: 'P' }; }
    case 'custom': { const m = ctx.module(d.moduleId); return { label: m?.data.name || 'Suivi', sub: d.note || '', value: `${d.value}${m?.data.unit ? ' ' + m.data.unit : ''}`, tone: 'acc', sign: (m?.data.name || 'S')[0].toUpperCase() }; }
    default: return null;
  }
}

export const TIMELINE_KINDS = ['op', 'saving', 'workout', 'study', 'work', 'prayer', 'custom'];

export function makeCtx(items) {
  const goals = new Map(items.filter((x) => x.kind === 'goal').map((g) => [g.id, g.data.name]));
  const rubs = new Map(items.filter((x) => x.kind === 'rubrique').map((r) => [r.id, r.data.name]));
  const mods = new Map(items.filter((x) => x.kind === 'module').map((m) => [m.id, m]));
  const slots = new Map(items.filter((x) => x.kind === 'prayerSlot').map((s) => [s.id, s.data.name]));
  return { slotName: (id) => slots.get(id), goalName: (id) => goals.get(id) || 'Objectif', rubName: (id) => rubs.get(id) || 'Sans rubrique', module: (id) => mods.get(id) };
}
