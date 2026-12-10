// Faire sonner le téléphone : alarme Android, événement de calendrier avec alarme, sonnerie dans l'appli.
const pad = (n) => String(n).padStart(2, '0');
const icsDate = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const esc = (s) => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');

export const isAndroid = () => /android/i.test(navigator.userAgent);

// Ouvre l'application Horloge d'Android avec l'heure remplie (Android uniquement)
export function androidAlarm(e) {
  const t = e.eventTime;
  const msg = encodeURIComponent(`Tersa : ${e.title}`);
  location.href = `intent:#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=${t.getHours()};i.android.intent.extra.alarm.MINUTES=${t.getMinutes()};S.android.intent.extra.alarm.MESSAGE=${msg};end`;
}

// Fichier calendrier (.ics) avec alarme : le calendrier du téléphone sonnera
export function addToCalendar(e) {
  const start = e.eventTime, end = new Date(start.getTime() + 15 * 60000);
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tersa//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${(e.key || 'tersa').replace(/[^a-zA-Z0-9-]/g, '-')}@tersa`, `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`, `DTEND:${icsDate(end)}`, `SUMMARY:${esc('Tersa · ' + e.title)}`, `DESCRIPTION:${esc(e.category)}`
  ];
  if (e.rrule) lines.push(`RRULE:${e.rrule}`);
  if (e.before) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-PT${e.before}M`, 'END:VALARM');
  lines.push('BEGIN:VALARM', 'ACTION:AUDIO', `DESCRIPTION:${esc(e.title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  if (!/iphone|ipad|ipod/i.test(navigator.userAgent)) a.download = 'tersa-rappel.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// Petite sonnerie jouée par Tersa quand l'application est ouverte
let ctx;
export function ring(times = 3) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = ctx.currentTime + 0.05;
    for (let r = 0; r < times; r++) {
      [[880, 0], [1175, 0.18], [1568, 0.36]].forEach(([f, dt]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        const s = t0 + r * 1.1 + dt;
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.25, s + 0.02); g.gain.exponentialRampToValueAtTime(0.001, s + 0.45);
        o.connect(g).connect(ctx.destination); o.start(s); o.stop(s + 0.5);
      });
    }
    navigator.vibrate?.([300, 150, 300, 150, 600]);
  } catch { /* son indisponible */ }
}
export function unlockAudio() { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); } catch { /* */ } }
