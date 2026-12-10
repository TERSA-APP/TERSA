import { dayKey } from './format.js';

export const FREQS = [['monthly', 'Chaque mois'], ['yearly', 'Chaque année'], ['weekly', 'Chaque semaine'], ['quarterly', 'Chaque trimestre']];

export function nextDate(day, freq) {
  const d = new Date(day + 'T12:00');
  if (freq === 'weekly') d.setDate(d.getDate() + 7);
  else if (freq === 'yearly') d.setFullYear(d.getFullYear() + 1);
  else if (freq === 'quarterly') d.setMonth(d.getMonth() + 3);
  else d.setMonth(d.getMonth() + 1);
  return dayKey(d);
}

export const daysUntil = (day) => Math.round((new Date(day + 'T12:00') - new Date(dayKey() + 'T12:00')) / 864e5);

export const monthlyCost = (b) => {
  const a = Number(b.amount) || 0;
  return b.frequency === 'yearly' ? a / 12 : b.frequency === 'weekly' ? a * 52 / 12 : b.frequency === 'quarterly' ? a / 3 : a;
};

// Marque une facture payée : crée la sortie d'argent et passe à l'échéance suivante
export async function payBill({ add, update }, bill) {
  const b = bill.data;
  await add('op', { type: 'out', amount: Number(b.amount) || 0, category: b.category || 'Factures', account: b.account || 'Espèces', date: new Date().toISOString(), note: b.name });
  await update(bill.id, { ...b, lastPaid: dayKey(), paidFor: b.nextDue, nextDue: nextDate(b.nextDue, b.frequency) });
}

export const remaining = (debt) => Math.max(0, (Number(debt.amount) || 0) - (debt.payments || []).reduce((a, p) => a + (Number(p.amount) || 0), 0));
