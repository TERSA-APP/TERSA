const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

export const money = (n, cur = 'FCFA') => `${nf.format(Math.round(Number(n) || 0)).replace(/ | /g, ' ')} ${cur}`;
export const num = (n) => nf.format(Math.round(Number(n) || 0)).replace(/ | /g, ' ');
export const signed = (n) => (n >= 0 ? '+ ' : '− ') + num(Math.abs(n));

export const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
export const monthKey = (d = new Date()) => dayKey(d).slice(0, 7);
export const timeOf = (d) => { const x = new Date(d); return `${pad(x.getHours())}:${pad(x.getMinutes())}`; };
export const toLocalInput = (d = new Date()) => { const x = new Date(d); return `${dayKey(x)}T${timeOf(x)}`; };

export const longDate = (d = new Date()) => {
  const s = new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const shortDate = (d) => {
  const k = dayKey(d);
  if (k === dayKey()) return "Aujourd'hui";
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (k === dayKey(y)) return 'Hier';
  return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};
export const monthLabel = (mk) => {
  const [y, m] = mk.split('-').map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const shiftMonth = (mk, delta) => { const [y, m] = mk.split('-').map(Number); return monthKey(new Date(y, m - 1 + delta, 1)); };

export const duration = (min) => {
  min = Math.round(Number(min) || 0);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${pad(m)}` : `${h} h`;
};

// Début de semaine (lundi)
export const weekStart = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return x; };
export const inThisWeek = (d) => { const s = weekStart(); const e = new Date(s); e.setDate(e.getDate() + 7); const x = new Date(d); return x >= s && x < e; };

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
