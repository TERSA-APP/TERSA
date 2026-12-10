import { useEffect, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { useUI } from '../App.jsx';
import Icon from '../components/Icon.jsx';
import { Field, Toggle, Empty, Sheet, confirmDelete } from '../components/ui.jsx';
import { prayerEvents, METHODS } from '../lib/prayer.js';
import { allUpcoming, nextOccurrence, REPEATS } from '../lib/reminders.js';
import { CITIES } from '../lib/defaults.js';
import { addToCalendar, androidAlarm, isAndroid, ring } from '../lib/alarm.js';
import { pushStatus, enablePush, disablePush, isIOS, isStandalone } from '../lib/push.js';
import { dayKey, timeOf, weekStart } from '../lib/format.js';

const CAT_COLOR = { Facture: '#0F766E', Dette: '#B45309', 'À faire': '#7C3AED', Prière: 'var(--accent)', Sport: '#0B3B8C', Travail: '#C2410C', Étude: '#0369A1', Finances: '#157F3D', Épargne: '#0B1F4D', Autre: '#4B5A7A' };
// Lundi en premier ; valeurs = getDay() (0 = dimanche)
const DAYS = [[1, 'L'], [2, 'M'], [3, 'M'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']];
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const SUGGESTIONS = [
  { name: 'Prière du matin', time: '06:00' },
  { name: 'Prière de midi', time: '12:00' },
  { name: 'Prière du soir', time: '21:00' },
  { name: 'Culte / Messe', time: '09:00', days: [0] }
];

const daysLabel = (days) => {
  if (!days || !days.length || days.length === 7) return 'Tous les jours';
  if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return 'Du lundi au vendredi';
  const names = { 0: 'dim.', 1: 'lun.', 2: 'mar.', 3: 'mer.', 4: 'jeu.', 5: 'ven.', 6: 'sam.' };
  return DAYS.filter(([d]) => days.includes(d)).map(([d]) => names[d]).join(', ');
};

function SlotSheet({ slot, preset, onClose }) {
  const { add, update, remove, notify, byKind } = useStore();
  const d = slot?.data || preset || {};
  const [name, setName] = useState(d.name || '');
  const [time, setTime] = useState(d.time || '06:00');
  const [days, setDays] = useState(d.days?.length ? d.days : ALL_DAYS);
  const [before, setBefore] = useState(d.before ?? 10);
  const [active, setActive] = useState(d.active !== false);
  const toggleDay = (x) => setDays((ds) => (ds.includes(x) ? ds.filter((y) => y !== x) : [...ds, x]));

  async function save(e) {
    e.preventDefault();
    if (!name.trim()) return notify('Donnez un nom à ce moment de prière', 'err');
    if (!days.length) return notify('Choisissez au moins un jour', 'err');
    const data = { name: name.trim(), time, days: [...days].sort(), before: Number(before) || 0, active };
    if (slot) await update(slot.id, data); else await add('prayerSlot', data);
    notify(slot ? 'Modifié' : 'Ajouté');
    onClose();
  }
  async function del() {
    if (!(await confirmDelete('ce moment de prière'))) return;
    // retire aussi les cases cochées liées
    for (const l of byKind('prayer').filter((l) => l.data.key === slot.id)) await remove(l.id);
    await remove(slot.id);
    notify('Supprimé');
    onClose();
  }

  return (
    <Sheet title={slot ? 'Modifier la prière' : 'Nouveau moment de prière'} onClose={onClose}>
      <form className="col" style={{ gap: 12 }} onSubmit={save}>
        <Field label="Nom"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Prière du matin, Lecture de la Bible" autoFocus={!slot} /></Field>
        <Field label="Heure"><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} required /></Field>
        <div className="col">
          <span className="field">Jours</span>
          <div className="row" style={{ gap: 6 }}>
            {DAYS.map(([v, l]) => <button key={v} type="button" className={'chip' + (days.includes(v) ? ' on' : '')} style={{ width: 40, padding: 0, justifyContent: 'center' }} aria-pressed={days.includes(v)} aria-label={['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][v]} onClick={() => toggleDay(v)}>{l}</button>)}
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="link" onClick={() => setDays(ALL_DAYS)}>Tous les jours</button>
            <button type="button" className="link" onClick={() => setDays([0])}>Dimanche seulement</button>
          </div>
        </div>
        <Field label="Rappel">
          <select className="select" value={before} onChange={(e) => setBefore(e.target.value)}>{[0, 5, 10, 15, 30, 60].map((n) => <option key={n} value={n}>{n ? `${n} min avant` : "À l'heure"}</option>)}</select>
        </Field>
        <div className="row between card tight"><span className="strong" style={{ fontSize: 14 }}>Me rappeler</span><Toggle on={active} onChange={setActive} label="Rappel actif" /></div>
        <button className="btn primary block">Enregistrer</button>
        {slot && <button type="button" className="btn danger block" onClick={del}><Icon name="trash" size={18} />Supprimer</button>}
      </form>
    </Sheet>
  );
}

function AutoSettings() {
  const { settings, saveSettings, notify } = useStore();
  const p = settings.prayer;
  const setCity = (name) => { const c = CITIES.find((x) => x.name === name); if (c) saveSettings({ prayer: { ...p, city: c.name, lat: c.lat, lng: c.lng } }); };
  const locate = () => {
    if (!navigator.geolocation) return notify('Localisation indisponible', 'err');
    navigator.geolocation.getCurrentPosition(
      (pos) => saveSettings({ prayer: { ...p, city: 'Ma position', lat: +pos.coords.latitude.toFixed(4), lng: +pos.coords.longitude.toFixed(4) } }),
      () => notify('Localisation refusée. Choisissez votre ville.', 'err'), { timeout: 10000 });
  };
  return (
    <div className="card col" style={{ gap: 10 }}>
      <Field label="Ville">
        <select className="select" value={CITIES.some((c) => c.name === p.city) ? p.city : ''} onChange={(e) => setCity(e.target.value)}>
          <option value="">{p.city === 'Ma position' ? 'Ma position actuelle' : 'Choisir une ville'}</option>
          {CITIES.map((c) => <option key={c.name}>{c.name}</option>)}
        </select>
      </Field>
      <button className="btn sm" onClick={locate}><Icon name="pin" size={16} />Utiliser ma position</button>
      <Field label="Méthode de calcul"><select className="select" value={p.method} onChange={(e) => saveSettings({ prayer: { ...p, method: e.target.value } })}>{METHODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      <Field label="Rappel"><select className="select" value={p.remindBefore} onChange={(e) => saveSettings({ prayer: { ...p, remindBefore: Number(e.target.value) } })}>{[0, 5, 10, 15, 30].map((n) => <option key={n} value={n}>{n ? `${n} min avant` : "À l'heure"}</option>)}</select></Field>
    </div>
  );
}

function PushCard() {
  const { isDemo, settings, saveSettings, notify } = useStore();
  const [st, setSt] = useState('…');
  const [busy, setBusy] = useState(false);
  useEffect(() => { pushStatus().then(setSt).catch(() => setSt('unsupported')); }, []);
  const on = async () => { setBusy(true); try { await enablePush(); setSt('on'); notify('Rappels activés sur ce téléphone'); } catch (e) { notify(e.message, 'err'); setSt(await pushStatus().catch(() => 'off')); } setBusy(false); };
  const off = async () => { setBusy(true); try { await disablePush(); setSt('off'); notify('Rappels désactivés sur ce téléphone'); } catch (e) { notify(e.message, 'err'); } setBusy(false); };
  const iosHint = isIOS() && !isStandalone();
  return (
    <div className="card col" style={{ gap: 10 }}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <Icon name="bell" color="var(--accent-ink)" style={{ flexShrink: 0, marginTop: 2 }} />
        <div className="grow">
          <p className="strong" style={{ fontSize: 15 }}>Rappels sur ce téléphone</p>
          <p className="small muted" style={{ lineHeight: 1.45 }}>
            {st === 'on' ? 'Actifs : le téléphone sonne même quand Tersa est fermé (sauf en mode silencieux).'
              : isDemo ? 'Disponible avec votre compte en ligne.'
              : iosHint ? "Sur iPhone : installez d'abord Tersa sur l'écran d'accueil (Partager › Sur l'écran d'accueil), puis ouvrez-le depuis l'icône."
              : st === 'denied' ? 'Notifications bloquées : autorisez-les dans les réglages du téléphone pour ce site.'
              : st === 'unsupported' ? 'Ce navigateur ne gère pas les rappels en arrière-plan.'
              : 'Recevez vos rappels même quand Tersa est fermé et le téléphone verrouillé.'}
          </p>
        </div>
      </div>
      {!isDemo && st !== 'unsupported' && st !== 'denied' && !iosHint && (st === 'on'
        ? <button className="btn sm" disabled={busy} onClick={off}>Désactiver sur ce téléphone</button>
        : <button className="btn primary" disabled={busy} onClick={on}>{busy ? 'Activation…' : 'Activer les rappels'}</button>)}
      <div className="row between"><span className="small">Sonnerie quand Tersa est ouvert</span><Toggle on={settings.ringInApp !== false} label="Sonnerie dans l'application" onChange={(v) => { saveSettings({ ringInApp: v }); if (v) ring(1); }} /></div>
      <p className="xs muted" style={{ lineHeight: 1.45 }}>Pour une vraie sonnerie de réveil : touchez l'icône calendrier d'un rappel ci-dessous (le calendrier du téléphone sonnera){isAndroid() ? ", ou l'icône réveil pour créer une alarme dans l'Horloge" : ''}.</p>
    </div>
  );
}

export default function Prieres() {
  const { settings, saveSettings, byKind, add, remove, update } = useStore();
  const { openAdd } = useUI();
  const [sheet, setSheet] = useState(null);
  const [showMore, setShowMore] = useState(false);
  const now = new Date();
  const p = settings.prayer;
  const slots = byKind('prayerSlot').sort((a, b) => String(a.data.time).localeCompare(String(b.data.time)));
  const today = dayKey(now);
  const events = settings.modules.prieres ? prayerEvents(settings, slots, now) : [];
  const logs = byKind('prayer');
  const doneToday = (k) => logs.find((l) => l.data.day === today && l.data.key === k);
  const nextKey = events.find((t) => t.time > now)?.key;
  const weekDone = logs.filter((l) => new Date(l.data.date) >= weekStart()).length;
  const reminders = byKind('reminder');
  const list = allUpcoming(settings, byKind, now, 72).slice(0, 8);
  const otherDays = slots.filter((s) => !events.some((e) => e.key === s.id));

  const toggleDone = async (t) => {
    const d = doneToday(t.key);
    if (d) await remove(d.id); else await add('prayer', { day: today, key: t.key, name: t.name, date: (t.time < now ? now : t.time).toISOString() });
  };
  const toggleBell = (t) => {
    if (t.auto) { const muted = p.muted || []; saveSettings({ prayer: { ...p, muted: muted.includes(t.key) ? muted.filter((x) => x !== t.key) : [...muted, t.key] } }); }
    else update(t.slot.id, { ...t.slot.data, active: !t.active });
  };

  return (
    <main className="screen">
      <h1 className="h1">Prières et rappels</h1>

      <PushCard />

      {settings.modules.prieres && (
        <section className="col">
          <div className="row between"><h2 className="h2">Mes prières aujourd'hui</h2><button className="link" onClick={() => setSheet({})}>+ Ajouter</button></div>
          {events.length ? (
            <div className="card" style={{ padding: '6px 14px' }}>
              {events.map((t) => {
                const d = doneToday(t.key), isNext = t.key === nextKey;
                return (
                  <div key={t.key} className="list-line" style={{ minHeight: 58 }}>
                    <button className={'check' + (d ? ' on' : isNext ? ' next' : '')} aria-label={`${t.name} : ${d ? 'faite, décocher' : 'marquer comme faite'}`} onClick={() => toggleDone(t)}>{d && <Icon name="check" size={14} stroke={3} />}</button>
                    <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left' }} onClick={() => !t.auto && setSheet({ slot: t.slot })} aria-label={t.auto ? t.name : `Modifier ${t.name}`}>
                      <span style={{ display: 'block', fontSize: 15, fontWeight: isNext ? 800 : 600 }}>{t.name}</span>
                      <span className="small" style={{ color: isNext ? 'var(--accent)' : 'var(--muted)' }}>{d ? 'Faite' : isNext ? 'Prochaine' : t.time < now ? 'Pas cochée' : 'À venir'}{t.auto ? ' · calcul automatique' : ` · ${daysLabel(t.slot.data.days)}`}</span>
                    </button>
                    <span className="strong" style={{ fontSize: 15 }}>{timeOf(t.time)}</span>
                    <button className="icon-btn" style={{ width: 36, height: 36, borderRadius: 10, border: 'none', background: t.active ? 'var(--accent-soft)' : 'var(--bg)', color: t.active ? 'var(--accent)' : '#9AA6C2' }}
                      aria-label={`Rappel ${t.name} : ${t.active ? 'actif, couper' : 'coupé, activer'}`} aria-pressed={t.active} onClick={() => toggleBell(t)}>
                      <Icon name="bell" size={16} stroke={2.2} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="card col" style={{ gap: 10 }}>
              <p style={{ fontSize: 14, lineHeight: 1.45 }}>Ajoutez vos propres moments de prière : le nom, l'heure, les jours et le rappel. Vous pourrez les modifier ou les supprimer quand vous voulez.</p>
              <p className="small muted">Suggestions (modifiables) :</p>
              <div className="chips">{SUGGESTIONS.map((s) => <button key={s.name} className="chip soft" onClick={() => setSheet({ preset: s })}>+ {s.name} · {s.time}</button>)}</div>
              <button className="btn primary" onClick={() => setSheet({})}>+ Ajouter un moment de prière</button>
            </div>
          )}

          {otherDays.length > 0 && (
            <div className="col" style={{ gap: 6 }}>
              <p className="small muted">Les autres jours</p>
              {otherDays.map((s) => (
                <button key={s.id} className="item" onClick={() => setSheet({ slot: s })}>
                  <span className="grow"><span className="t" style={{ display: 'block' }}>{s.data.name}</span><span className="small muted">{daysLabel(s.data.days)}</span></span>
                  <span className="v acc">{s.data.time}</span>
                </button>
              ))}
            </div>
          )}

          <div className="row between">
            <p className="small muted">{weekDone} prière{weekDone > 1 ? 's' : ''} cochée{weekDone > 1 ? 's' : ''} cette semaine</p>
            <div className="row" style={{ gap: 8 }}><span className="small muted">Rappels</span><Toggle on={p.enabled} label="Tous les rappels de prière" onChange={(v) => saveSettings({ prayer: { ...p, enabled: v } })} /></div>
          </div>
          <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setShowMore((v) => !v)}>{showMore ? 'Masquer les options' : 'Plus d’options'}</button>
          {showMore && (
            <div className="col">
              <div className="row between card tight">
                <div><p className="strong" style={{ fontSize: 14 }}>Heures musulmanes calculées</p><p className="small muted">Ajoute automatiquement Fajr, Dhuhr, Asr, Maghrib et Isha selon la ville</p></div>
                <Toggle on={!!p.auto} label="Heures musulmanes calculées" onChange={(v) => saveSettings({ prayer: { ...p, auto: v } })} />
              </div>
              {p.auto && <AutoSettings />}
            </div>
          )}
        </section>
      )}

      <section className="col">
        <div className="row between"><h2 className="h2">Prochains rappels</h2><button className="link" onClick={() => openAdd('reminder')}>+ Rappel</button></div>
        {list.length ? list.map((e) => (
          <div key={e.key} className="item">
            <span className="xs strong" style={{ color: '#fff', background: CAT_COLOR[e.category] || CAT_COLOR.Autre, padding: '4px 6px', borderRadius: 8, width: 64, textAlign: 'center', flexShrink: 0 }}>{e.category}</span>
            <span className="grow" style={{ minWidth: 0 }}><span className="t" style={{ display: 'block' }}>{e.title}</span><span className="small muted">{dayKey(e.eventTime) === today ? "Aujourd'hui" : e.eventTime.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' })} · {timeOf(e.eventTime)}{e.before ? ` · ${e.before >= 60 ? (e.before === 1440 ? '1 jour' : e.before / 60 + ' h') : e.before + ' min'} avant` : ''}</span></span>
            <span className="row" style={{ gap: 4, flexShrink: 0 }}>
              {isAndroid() && <button className="icon-btn" style={{ width: 36, height: 36, borderRadius: 10 }} aria-label={`Créer une alarme : ${e.title}`} title="Créer une alarme" onClick={() => androidAlarm(e)}><Icon name="alarm" size={17} /></button>}
              <button className="icon-btn" style={{ width: 36, height: 36, borderRadius: 10 }} aria-label={`Ajouter au calendrier avec alarme : ${e.title}`} title="Ajouter au calendrier" onClick={() => addToCalendar(e)}><Icon name="calendar" size={17} /></button>
            </span>
          </div>
        )) : <Empty>Aucun rappel dans les 3 prochains jours.</Empty>}
      </section>

      <section className="col">
        <h2 className="h2">Mes autres rappels</h2>
        {reminders.length ? reminders.map((r) => {
          const n = nextOccurrence(r.data);
          return (
            <div key={r.id} className="item" style={{ opacity: r.data.active === false ? 0.6 : 1 }}>
              <button className="grow" style={{ background: 'none', border: 'none', textAlign: 'left', padding: 0 }} onClick={() => openAdd(null, r)}>
                <span className="t" style={{ display: 'block' }}>{r.data.title}</span>
                <span className="small muted">{r.data.category} · {REPEATS.find(([k]) => k === r.data.repeat)?.[1]}{n ? ` · prochain ${n.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} ${timeOf(n)}` : ' · passé'}</span>
              </button>
              <Toggle on={r.data.active !== false} label={`Rappel ${r.data.title}`} onChange={(v) => update(r.id, { ...r.data, active: v })} />
            </div>
          );
        }) : <Empty>Ajoutez des rappels pour vos séances de sport, d'étude, de travail ou vos paiements.</Empty>}
        <p className="xs muted" style={{ lineHeight: 1.5 }}>Appuyez sur un élément pour le modifier ou le supprimer. Les rappels s'affichent quand Tersa est ouvert ou utilisé récemment sur votre téléphone.</p>
      </section>

      {sheet && <SlotSheet slot={sheet.slot} preset={sheet.preset} onClose={() => setSheet(null)} />}
    </main>
  );
}
