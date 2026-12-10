import { dayKey, monthKey, inThisWeek } from './format.js';

export const opsOf = (items) => items.filter((x) => x.kind === 'op');
export const sumOps = (ops, type) => ops.reduce((s, x) => s + (x.data.type === type ? Number(x.data.amount) || 0 : 0), 0);

export function accountBalances(items) {
  const accounts = items.filter((x) => x.kind === 'account');
  const ops = opsOf(items);
  const map = accounts.map((a) => {
    const mine = ops.filter((o) => o.data.account === a.data.name);
    return { ...a, balance: (Number(a.data.initial) || 0) + sumOps(mine, 'in') - sumOps(mine, 'out') };
  });
  const known = new Set(accounts.map((a) => a.data.name));
  const orphan = ops.filter((o) => !known.has(o.data.account));
  const orphanBal = sumOps(orphan, 'in') - sumOps(orphan, 'out');
  const total = map.reduce((s, a) => s + a.balance, 0) + orphanBal;
  return { accounts: map, total, orphanBal };
}

export const ofDay = (list, d = new Date()) => list.filter((x) => dayKey(x.data.date) === dayKey(d));
export const ofMonth = (list, mk = monthKey()) => list.filter((x) => monthKey(x.data.date) === mk);
export const ofWeek = (list) => list.filter((x) => inThisWeek(x.data.date));
export const sumMinutes = (list) => list.reduce((s, x) => s + (Number(x.data.minutes) || 0), 0);

export function savingsOf(items) {
  const mv = items.filter((x) => x.kind === 'saving');
  const sign = (x) => (x.data.type === 'out' ? -1 : 1) * (Number(x.data.amount) || 0);
  const total = mv.reduce((s, x) => s + sign(x), 0);
  const byGoal = (id) => mv.filter((x) => x.data.goalId === id).reduce((s, x) => s + sign(x), 0);
  return { mv, total, byGoal, sign };
}

export const byDateDesc = (a, b) => new Date(b.data.date) - new Date(a.data.date);
