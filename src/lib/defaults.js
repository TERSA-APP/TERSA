export const DEFAULT_SETTINGS = {
  name: '',
  currency: 'FCFA',
  accent: '#1D4ED8',
  theme: 'auto',
  modules: { finances: true, epargne: true, factures: true, dettes: true, sport: true, etudes: true, prieres: true, travail: true, carnet: true },
  categoriesOut: ['Alimentation', 'Transport', 'Loyer', 'Factures', 'Famille', 'Santé', 'Loisirs', 'Abonnements', 'Autre'],
  categoriesIn: ['Salaire', 'Vente', 'Prestation', 'Cadeau', 'Remboursement', 'Autre'],
  sportTypes: ['Musculation', 'Cardio', 'Course', 'Football', 'Natation', 'Marche', 'Autre'],
  subjects: ['Comptabilité', 'Fiscalité', 'Anglais'],
  studyGoalHours: 10,
  workoutGoal: 4,
  prayer: { auto: false, enabled: true, city: '', lat: null, lng: null, method: 'MuslimWorldLeague', madhab: 'Shafi', remindBefore: 10 },
  todo: { recap: false, recapTime: '07:00' },
  notifications: false
};

export const ACCENTS = ['#1D4ED8', '#0B3B8C', '#0369A1', '#4F46E5', '#0F766E'];

export const CITIES = [
  { name: 'Abidjan', lat: 5.36, lng: -4.008 },
  { name: 'Dakar', lat: 14.716, lng: -17.467 },
  { name: 'Bamako', lat: 12.639, lng: -8.003 },
  { name: 'Ouagadougou', lat: 12.371, lng: -1.52 },
  { name: 'Niamey', lat: 13.512, lng: 2.112 },
  { name: 'Lomé', lat: 6.131, lng: 1.223 },
  { name: 'Cotonou', lat: 6.365, lng: 2.418 },
  { name: 'Conakry', lat: 9.641, lng: -13.578 },
  { name: 'Douala', lat: 4.051, lng: 9.768 },
  { name: 'Yaoundé', lat: 3.848, lng: 11.502 },
  { name: 'Libreville', lat: 0.416, lng: 9.467 },
  { name: "N'Djamena", lat: 12.134, lng: 15.056 },
  { name: 'Bangui', lat: 4.394, lng: 18.558 },
  { name: 'Brazzaville', lat: -4.263, lng: 15.242 },
  { name: 'Paris', lat: 48.857, lng: 2.352 }
];

export const PRAYERS = [
  { key: 'fajr', name: 'Fajr' },
  { key: 'dhuhr', name: 'Dhuhr' },
  { key: 'asr', name: 'Asr' },
  { key: 'maghrib', name: 'Maghrib' },
  { key: 'isha', name: 'Isha' }
];

export const RUBRIQUE_COLORS = ['#1D4ED8', '#EA580C', '#0EA5E9', '#7C3AED', '#0F766E', '#DB2777', '#CA8A04'];
