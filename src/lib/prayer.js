import { Coordinates, CalculationMethod, PrayerTimes, Madhab } from 'adhan';
import { PRAYERS } from './defaults.js';

export function prayerTimes(settings, date = new Date()) {
  const p = settings?.prayer;
  if (!p || p.lat == null || p.lng == null) return null;
  const params = (CalculationMethod[p.method] || CalculationMethod.MuslimWorldLeague)();
  params.madhab = p.madhab === 'Hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  const t = new PrayerTimes(new Coordinates(Number(p.lat), Number(p.lng)), date, params);
  return PRAYERS.map((x) => ({ ...x, time: t[x.key] }));
}

// Moments de prière personnels : { name, time: 'HH:MM', days: [0..6] (0 = dimanche), before, active }
export function slotsOn(slots, date = new Date()) {
  const wd = new Date(date).getDay();
  return slots
    .filter((s) => !s.data.days || !s.data.days.length || s.data.days.includes(wd))
    .map((s) => {
      const [h, m] = String(s.data.time || '00:00').split(':').map(Number);
      const t = new Date(date); t.setHours(h || 0, m || 0, 0, 0);
      return { key: s.id, id: s.id, name: s.data.name, time: t, before: Number(s.data.before) || 0, active: s.data.active !== false, slot: s };
    });
}

// Tous les moments de prière d'une journée (personnels + calcul automatique si activé), triés
export function prayerEvents(settings, slots, date = new Date()) {
  const own = slotsOn(slots, date);
  const auto = settings.prayer?.auto ? (prayerTimes(settings, date) || []).map((x) => ({ ...x, before: settings.prayer.remindBefore || 0, active: !(settings.prayer.muted || []).includes(x.key), auto: true })) : [];
  return [...own, ...auto].sort((a, b) => a.time - b.time);
}

export function nextPrayer(settings, slots, now = new Date()) {
  const n = prayerEvents(settings, slots, now).find((x) => x.time > now);
  if (n) return n;
  const tm = new Date(now); tm.setDate(tm.getDate() + 1);
  return prayerEvents(settings, slots, tm)[0] || null;
}

export const METHODS = [
  ['MuslimWorldLeague', 'Ligue islamique mondiale'],
  ['Egyptian', 'Égypte'],
  ['UmmAlQura', 'Umm al-Qura (La Mecque)'],
  ['Karachi', 'Karachi'],
  ['NorthAmerica', 'ISNA (Amérique du Nord)'],
  ['Dubai', 'Dubaï'],
  ['Qatar', 'Qatar'],
  ['Kuwait', 'Koweït'],
  ['MoonsightingCommittee', 'Moonsighting Committee'],
  ['Turkey', 'Turquie']
];
