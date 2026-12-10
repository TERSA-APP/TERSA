import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { useUI } from '../App.jsx';
import Icon from '../components/Icon.jsx';
import Timeline from '../components/Timeline.jsx';
import { Sheet, Field, Bar, Empty, confirmDelete } from '../components/ui.jsx';
import { duration, weekStart, dayKey, pad, timeOf } from '../lib/format.js';
import { ofWeek, sumMinutes, byDateDesc } from '../lib/calc.js';
import { upcoming } from '../lib/reminders.js';
import { RUBRIQUE_COLORS } from '../lib/defaults.js';

function NextReminder({ category }) {
  const { settings, byKind } = useStore();
  const { openAdd } = useUI();
  const n = upcoming(settings, byKind('reminder'), new Date(), 24 * 14, byKind('prayerSlot')).find((e) => e.category === category);
  return (
    <button className="card-blue row" style={{ padding: 14, gap: 12, border: 'none', textAlign: 'left', flexDirection: 'row', borderRadius: 18 }} onClick={() => openAdd('reminder', null, { rcat: category, title: '' })}>
      <Icon name="bell" color="#fff" />
      {n ? <span><span className="strong" style={{ fontSize: 14, display: 'block' }}>Prochain : {n.title}</span><span className="small" style={{ color: '#DBE6FF' }}>{n.eventTime.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })} · {timeOf(n.eventTime)}</span></span>
        : <span><span className="strong" style={{ fontSize: 14, display: 'block' }}>Aucun rappel prévu</span><span className="small" style={{ color: '#DBE6FF' }}>Appuyez pour programmer un rappel</span></span>}
    </button>
  );
}

function Sport() {
  const { byKind, settings } = useStore();
  const { openAdd } = useUI();
  const all = byKind('workout').sort(byDateDesc);
  const week = ofWeek(all);
  const start = weekStart();
  const done = new Set(week.map((w) => dayKey(w.data.date)));
  // Meilleure charge par exercice
  const records = useMemo(() => {
    const r = {};
    all.forEach((w) => (w.data.exercises || []).forEach((e) => {
      const k = e.name.trim().toLowerCase(); const kg = Number(String(e.weight).replace(',', '.')) || 0;
      if (!k) return;
      if (!r[k] || kg > r[k].kg) r[k] = { name: e.name.trim(), kg, date: w.data.date };
    }));
    return Object.values(r).filter((x) => x.kg > 0).sort((a, b) => b.kg - a.kg).slice(0, 6);
  }, [all]);

  return (
    <>
      <div className="card">
        <p className="small muted" style={{ marginBottom: 10 }}>Cette semaine · {week.length} séance{week.length > 1 ? 's' : ''} sur {settings.workoutGoal} · {duration(sumMinutes(week))}</p>
        <div className="week">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l, i) => {
            const d = new Date(start); d.setDate(d.getDate() + i);
            const k = dayKey(d);
            return <div key={i}>{l}<span className={'d' + (done.has(k) ? ' on' : '') + (k === dayKey() && !done.has(k) ? ' today' : '')} /></div>;
          })}
        </div>
      </div>
      <button className="btn primary" onClick={() => openAdd('workout')}>+ Noter une séance</button>
      {records.length > 0 && (
        <section className="card col" style={{ gap: 0 }}>
          <h2 className="h2" style={{ marginBottom: 6 }}>Mes records</h2>
          {records.map((r) => <div key={r.name} className="list-line" style={{ minHeight: 42 }}><span className="grow strong" style={{ fontSize: 14 }}>{r.name}</span><span className="pill in">{String(r.kg).replace('.', ',')} kg</span></div>)}
        </section>
      )}
      <NextReminder category="Sport" />
      <section className="col"><h2 className="h2">Dernières séances</h2><Timeline list={all.slice(0, 15)} showTime={false} empty="Aucune séance pour l'instant." /></section>
    </>
  );
}

const TKEY = 'tersa:timer';
function Etudes() {
  const { byKind, settings } = useStore();
  const { openAdd } = useUI();
  const all = byKind('study').sort(byDateDesc);
  const wk = sumMinutes(ofWeek(all));
  const goal = (Number(settings.studyGoalHours) || 0) * 60;
  const pct = goal ? Math.min(100, Math.round((wk / goal) * 100)) : 0;
  const [startAt, setStartAt] = useState(() => Number(localStorage.getItem(TKEY)) || 0);
  const [, tick] = useState(0);
  useEffect(() => { if (!startAt) return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, [startAt]);
  const elapsed = startAt ? Math.floor((Date.now() - startAt) / 1000) : 0;
  const start = () => { const n = Date.now(); localStorage.setItem(TKEY, String(n)); setStartAt(n); };
  const stop = () => { localStorage.removeItem(TKEY); const min = Math.max(1, Math.round(elapsed / 60)); setStartAt(0); openAdd('study', null, { minutes: String(min) }); };
  const bySubject = Object.entries(ofWeek(all).reduce((a, s) => ({ ...a, [s.data.subject]: (a[s.data.subject] || 0) + Number(s.data.minutes || 0) }), {})).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <div className="card row" style={{ gap: 16, padding: 16 }}>
        <div className="ring" style={{ background: `conic-gradient(var(--accent) 0 ${pct}%, var(--accent-soft) ${pct}% 100%)` }}><span>{pct} %</span></div>
        <div><p className="small muted">Objectif de la semaine</p><p style={{ fontSize: 20, fontWeight: 800 }}>{duration(wk)} sur {duration(goal)}</p></div>
      </div>
      <div className="card col" style={{ gap: 10 }}>
        <p className="timer" aria-live="polite">{pad(Math.floor(elapsed / 3600))}:{pad(Math.floor(elapsed / 60) % 60)}:{pad(elapsed % 60)}</p>
        {startAt ? <button className="btn navy" onClick={stop}><Icon name="stop" size={18} />Arrêter et enregistrer</button>
          : <button className="btn primary" onClick={start}><Icon name="play" size={18} />Lancer le minuteur</button>}
        <button className="btn" onClick={() => openAdd('study')}>Noter une session à la main</button>
      </div>
      {bySubject.length > 0 && (
        <section className="card col" style={{ gap: 8 }}>
          <h2 className="h2">Par matière · cette semaine</h2>
          {bySubject.map(([s, m]) => <div key={s} className="col" style={{ gap: 4 }}><div className="row between" style={{ fontSize: 13 }}><span>{s}</span><span className="strong">{duration(m)}</span></div><Bar pct={(m / bySubject[0][1]) * 100} thin /></div>)}
        </section>
      )}
      <NextReminder category="Étude" />
      <section className="col"><h2 className="h2">Sessions</h2><Timeline list={all.slice(0, 15)} showTime={false} empty="Aucune session pour l'instant." /></section>
    </>
  );
}

function RubriqueSheet({ rub, onClose }) {
  const { add, update, remove, byKind, notify } = useStore();
  const [name, setName] = useState(rub?.data.name || '');
  const [color, setColor] = useState(rub?.data.color || RUBRIQUE_COLORS[byKind('rubrique').length % RUBRIQUE_COLORS.length]);
  async function save(e) {
    e.preventDefault();
    if (!name.trim()) return notify('Donnez un nom à la rubrique', 'err');
    if (rub) await update(rub.id, { name: name.trim(), color }); else await add('rubrique', { name: name.trim(), color });
    onClose();
  }
  return (
    <Sheet title={rub ? 'Modifier la rubrique' : 'Nouvelle rubrique'} onClose={onClose}>
      <form className="col" style={{ gap: 12 }} onSubmit={save}>
        <Field label="Nom"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Comptabilité clients" autoFocus /></Field>
        <div className="col"><span className="field">Couleur</span><div className="row">{RUBRIQUE_COLORS.map((c) => <button key={c} type="button" className={'swatch' + (c === color ? ' on' : '')} style={{ background: c, color: c }} aria-label={`Couleur ${c}`} onClick={() => setColor(c)} />)}</div></div>
        <button className="btn primary block">Enregistrer</button>
        {rub && <button type="button" className="btn danger block" onClick={async () => { if (await confirmDelete('cette rubrique (les tâches restent)')) { await remove(rub.id); onClose(); } }}>Supprimer la rubrique</button>}
      </form>
    </Sheet>
  );
}

function Travail() {
  const { byKind, update } = useStore();
  const { openAdd } = useUI();
  const [sheet, setSheet] = useState(null);
  const [open, setOpen] = useState(null);
  const rubs = byKind('rubrique');
  const tasks = byKind('work').sort(byDateDesc);
  const next = { 'À faire': 'En cours', 'En cours': 'Terminé', 'Terminé': 'À faire' };

  return (
    <>
      <p className="small muted">Vos rubriques de travail. Ajoutez-en autant que vous voulez.</p>
      {rubs.map((r) => {
        const mine = tasks.filter((t) => t.data.rubriqueId === r.id);
        const openT = mine.filter((t) => t.data.status !== 'Terminé');
        const nextDue = openT.filter((t) => t.data.due).sort((a, b) => a.data.due.localeCompare(b.data.due))[0];
        const isOpen = open === r.id;
        return (
          <div key={r.id} className="card col" style={{ gap: 8, padding: '12px 14px' }}>
            <button className="row between" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left' }} onClick={() => setOpen(isOpen ? null : r.id)} aria-expanded={isOpen}>
              <span className="row"><span style={{ width: 12, height: 12, borderRadius: 4, background: r.data.color }} /><span className="strong" style={{ fontSize: 15 }}>{r.data.name}</span></span>
              <span className="small muted">{duration(sumMinutes(ofWeek(mine)))} cette semaine</span>
            </button>
            <p className="small muted">{openT.length} tâche{openT.length > 1 ? 's' : ''} en cours{nextDue ? ` · échéance ${new Date(nextDue.data.due).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}` : ''}</p>
            {isOpen && (
              <div className="col" style={{ gap: 6 }}>
                {mine.length ? mine.map((t) => (
                  <div key={t.id} className="row" style={{ borderTop: '1px solid var(--line-soft)', paddingTop: 8 }}>
                    <button className={'check' + (t.data.status === 'Terminé' ? ' on' : t.data.status === 'En cours' ? ' next' : '')} aria-label={`Statut : ${t.data.status}. Changer`} onClick={() => update(t.id, { ...t.data, status: next[t.data.status] || 'À faire' })}>{t.data.status === 'Terminé' && <Icon name="check" size={14} stroke={3} />}</button>
                    <button className="grow" style={{ background: 'none', border: 'none', textAlign: 'left', padding: 0 }} onClick={() => openAdd(null, t)}>
                      <span className="strong" style={{ fontSize: 14, display: 'block', textDecoration: t.data.status === 'Terminé' ? 'line-through' : 'none' }}>{t.data.task}</span>
                      <span className="small muted">{t.data.status}{t.data.minutes ? ' · ' + duration(t.data.minutes) : ''}</span>
                    </button>
                  </div>
                )) : <p className="small muted">Aucune tâche.</p>}
                <div className="grid2">
                  <button className="btn sm" onClick={() => openAdd('work', null, { rubriqueId: r.id })}>+ Tâche</button>
                  <button className="btn sm" onClick={() => setSheet({ r })}><Icon name="edit" size={16} />Modifier</button>
                </div>
              </div>
            )}
          </div>
        );
      })}
      {!rubs.length && <Empty>Aucune rubrique pour l'instant.</Empty>}
      <button className="btn dashed" style={{ height: 52 }} onClick={() => setSheet({})}>+ Nouvelle rubrique</button>
      <NextReminder category="Travail" />
      {sheet && <RubriqueSheet rub={sheet.r} onClose={() => setSheet(null)} />}
    </>
  );
}

function Custom({ mod }) {
  const { byKind } = useStore();
  const { openAdd } = useUI();
  const list = byKind('custom').filter((c) => c.data.moduleId === mod.id).sort(byDateDesc);
  const wk = ofWeek(list).reduce((a, c) => a + (Number(c.data.value) || 0), 0);
  return (
    <>
      <div className="card"><p className="small muted">Total cette semaine</p><p style={{ fontSize: 22, fontWeight: 800 }}>{Math.round(wk * 100) / 100} {mod.data.unit}</p></div>
      <button className="btn primary" onClick={() => openAdd('custom', null, { moduleId: mod.id })}>+ Ajouter</button>
      <Timeline list={list.slice(0, 30)} showTime={false} empty="Rien pour l'instant." />
    </>
  );
}

export default function Activites() {
  const { settings, byKind } = useStore();
  const { route } = useUI();
  const m = settings.modules;
  const mods = byKind('module');
  const tabs = [m.sport && ['sport', 'Sport'], m.etudes && ['etudes', 'Études'], m.travail && ['travail', 'Travail'], ...mods.map((x) => ['m-' + x.id, x.data.name])].filter(Boolean);
  const want = route.split('/')[1];
  const tab = tabs.find((t) => t[0] === want)?.[0] || tabs[0]?.[0];
  const mod = tab?.startsWith('m-') ? mods.find((x) => 'm-' + x.id === tab) : null;

  return (
    <main className="screen">
      <h1 className="h1">Activités</h1>
      {tabs.length ? (
        <div className={tabs.length > 3 ? 'scroll-x' : 'seg'} style={tabs.length > 3 ? {} : undefined}>
          {tabs.map(([k, l]) => tabs.length > 3
            ? <a key={k} href={'#/activites/' + k} className={'chip' + (tab === k ? ' on' : '')} style={{ textDecoration: 'none' }}>{l}</a>
            : <button key={k} className={tab === k ? 'on' : ''} onClick={() => { location.hash = '#/activites/' + k; }}>{l}</button>)}
        </div>
      ) : <Empty>Tous les modules d'activité sont masqués. Activez-les dans Personnaliser.</Empty>}
      {tab === 'sport' && <Sport />}
      {tab === 'etudes' && <Etudes />}
      {tab === 'travail' && <Travail />}
      {mod && <Custom mod={mod} />}
    </main>
  );
}
