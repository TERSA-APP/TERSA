import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { useUI } from '../App.jsx';
import Icon from '../components/Icon.jsx';
import Timeline from '../components/Timeline.jsx';
import TodoList from '../components/TodoList.jsx';
import { dayList } from '../lib/todo.js';
import { Bar } from '../components/ui.jsx';
import { longDate, num, money, duration, dayKey, timeOf } from '../lib/format.js';
import { accountBalances, ofDay, ofWeek, sumMinutes, sumOps, byDateDesc } from '../lib/calc.js';
import { nextPrayer, prayerEvents } from '../lib/prayer.js';
import { TIMELINE_KINDS } from '../lib/describe.js';

function useNow(ms = 30000) {
  const [n, setN] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setN(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return n;
}

const until = (t, now) => {
  const min = Math.max(0, Math.round((t - now) / 60000));
  return min < 60 ? `dans ${min} min` : `dans ${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
};

export default function Home() {
  const { items, byKind, settings, isDemo, profile } = useStore();
  const { openAdd } = useUI();
  const now = useNow();
  const m = settings.modules;

  const { total } = useMemo(() => accountBalances(items), [items]);
  const todayOps = ofDay(byKind('op'), now);
  const inToday = sumOps(todayOps, 'in'), outToday = sumOps(todayOps, 'out');

  const workoutsToday = ofDay(byKind('workout'), now);
  const studyWeek = sumMinutes(ofWeek(byKind('study')));
  const studyGoal = (Number(settings.studyGoalHours) || 0) * 60;
  const slots = byKind('prayerSlot');
  const todayPrayers = prayerEvents(settings, slots, now);
  const prayersDone = byKind('prayer').filter((p) => p.data.day === dayKey(now) && todayPrayers.some((t) => t.key === p.data.key)).length;
  const openTasks = byKind('work').filter((w) => w.data.status !== 'Terminé');
  const rubNames = [...new Set(openTasks.map((t) => byKind('rubrique').find((r) => r.id === t.data.rubriqueId)?.data.name).filter(Boolean))];
  const np = m.prieres ? nextPrayer(settings, slots, now) : null;
  const modules = byKind('module');

  const today = items.filter((x) => TIMELINE_KINDS.includes(x.kind) && x.data.date && dayKey(x.data.date) === dayKey(now)).sort(byDateDesc).slice(0, 6);
  const todo = dayList({ settings, items, byKind }, dayKey(now));
  const name = settings.name || profile?.display_name || '';

  return (
    <main className="screen">
      <div className="row between" style={{ paddingTop: 6 }}>
        <div>
          <p className="muted brand" style={{ fontSize: 13 }}><span className="logo">T</span><span className="strong acc">Tersa</span> · {longDate(now)}</p>
          <h1 className="h1">Bonjour{name ? ` ${name}` : ''} !</h1>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <a href="#/prieres" className="icon-btn" aria-label="Rappels"><Icon name="bell" size={20} /></a>
          <a href="#/portail" className="icon-btn dark" aria-label="Mon portail">MOI</a>
        </div>
      </div>

      {isDemo && <p className="banner">Mode démo : vos données restent sur cet appareil. Une fois la sauvegarde en ligne configurée, vous aurez vos comptes et vos portails.</p>}

      {(isDemo || profile?.role === 'admin') && (
        <a href="#/admin" className="row between card tight" style={{ textDecoration: 'none', color: 'inherit' }}>
          <span className="row"><Icon name="lock" size={18} color="var(--accent-ink)" /><span className="strong" style={{ fontSize: 14 }}>Administration</span></span>
          <Icon name="right" size={18} color="var(--muted)" />
        </a>
      )}

      {m.finances && (
        <a href="#/finances" className="card-blue" style={{ textDecoration: 'none' }}>
          <div>
            <p className="sub">Solde total · tous comptes</p>
            <p className="big">{money(total, settings.currency)}</p>
          </div>
          <div className="grid2">
            <div className="glass"><p className="small" style={{ color: '#DBE6FF' }}>Entrées aujourd'hui</p><p className="strong" style={{ fontSize: 16 }}>+ {num(inToday)}</p></div>
            <div className="glass"><p className="small" style={{ color: '#DBE6FF' }}>Sorties aujourd'hui</p><p className="strong" style={{ fontSize: 16 }}>− {num(outToday)}</p></div>
          </div>
        </a>
      )}

      {m.prieres && (
        <a href="#/prieres" className="card row" style={{ textDecoration: 'none', color: 'inherit', padding: '12px 14px' }}>
          <span style={{ width: 42, height: 42, borderRadius: 12, background: 'var(--accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="moon" color="var(--accent-ink)" /></span>
          {np ? (
            <span className="grow"><span className="small muted" style={{ display: 'block' }}>Prochaine prière · <span className="acc" style={{ fontWeight: 600 }}>{until(np.time, now)}</span></span><span className="strong" style={{ fontSize: 15 }}>{np.name} · {timeOf(np.time)}</span></span>
          ) : (
            <span className="grow"><span className="strong" style={{ fontSize: 15, display: 'block' }}>Mes moments de prière</span><span className="small muted">Ajoutez vos heures de prière</span></span>
          )}
          <span className="pill">{settings.prayer.enabled ? 'Rappel actif' : 'Rappel coupé'}</span>
        </a>
      )}

      <div className="grid3">
        <a href="#/stats" className="card tight col" style={{ gap: 4, textDecoration: 'none', color: 'inherit', alignItems: 'center', textAlign: 'center' }}><Icon name="activity" size={20} color="var(--accent-ink)" /><span className="small strong">Statistiques</span></a>
        {m.carnet && <a href="#/carnet" className="card tight col" style={{ gap: 4, textDecoration: 'none', color: 'inherit', alignItems: 'center', textAlign: 'center' }}><Icon name="edit" size={20} color="var(--accent-ink)" /><span className="small strong">Mon journal</span></a>}
        {m.factures && <a href="#/factures" className="card tight col" style={{ gap: 4, textDecoration: 'none', color: 'inherit', alignItems: 'center', textAlign: 'center' }}><Icon name="wallet" size={20} color="var(--accent-ink)" /><span className="small strong">Factures</span></a>}
      </div>

      <section className="col">
        <div className="row between"><h2 className="h2">À faire aujourd'hui <span className="muted small">{todo.filter((x) => x.done).length}/{todo.length}</span></h2><a href="#/afaire" className="link">Ma liste</a></div>
        <TodoList limit={5} compact />
      </section>

      <div className="grid2">
        {m.sport && (
          <a href="#/activites/sport" className="card col" style={{ textDecoration: 'none', color: 'inherit', gap: 6, padding: '12px 14px' }}>
            <span className="label-up">Sport</span>
            <span className="strong" style={{ fontSize: 15 }}>{workoutsToday.length ? 'Séance faite' : 'Pas encore'}</span>
            <span className="small muted">{workoutsToday.length ? `${workoutsToday[0].data.type} · ${duration(sumMinutes(workoutsToday))}` : `${ofWeek(byKind('workout')).length} / ${settings.workoutGoal} cette semaine`}</span>
          </a>
        )}
        {m.etudes && (
          <a href="#/activites/etudes" className="card col" style={{ textDecoration: 'none', color: 'inherit', gap: 6, padding: '12px 14px' }}>
            <span className="label-up">Études</span>
            <span className="strong" style={{ fontSize: 15 }}>{duration(studyWeek)} / {duration(studyGoal)}</span>
            <Bar pct={studyGoal ? (studyWeek / studyGoal) * 100 : 0} thin />
          </a>
        )}
        {m.prieres && (
          <a href="#/prieres" className="card col" style={{ textDecoration: 'none', color: 'inherit', gap: 6, padding: '12px 14px' }}>
            <span className="label-up">Prières</span>
            <span className="strong" style={{ fontSize: 15 }}>{todayPrayers.length ? `${prayersDone} sur ${todayPrayers.length}` : 'À configurer'}</span>
            {todayPrayers.length ? <span className="dots">{todayPrayers.map((t, i) => <span key={t.key} className={i < prayersDone ? 'on' : ''} />)}</span> : <span className="small muted">Vos heures, vos jours</span>}
          </a>
        )}
        {m.travail && (
          <a href="#/activites/travail" className="card col" style={{ textDecoration: 'none', color: 'inherit', gap: 6, padding: '12px 14px' }}>
            <span className="label-up">Travail</span>
            <span className="strong" style={{ fontSize: 15 }}>{openTasks.length} tâche{openTasks.length > 1 ? 's' : ''} en cours</span>
            <span className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rubNames.join(' · ') || 'Aucune tâche ouverte'}</span>
          </a>
        )}
        {modules.map((mod) => {
          const vals = ofDay(byKind('custom').filter((c) => c.data.moduleId === mod.id), now);
          const s = vals.reduce((a, c) => a + (Number(c.data.value) || 0), 0);
          return (
            <a key={mod.id} href={'#/activites/m-' + mod.id} className="card col" style={{ textDecoration: 'none', color: 'inherit', gap: 6, padding: '12px 14px' }}>
              <span className="label-up">{mod.data.name}</span>
              <span className="strong" style={{ fontSize: 15 }}>{vals.length ? `${s} ${mod.data.unit || ''}` : 'Pas encore'}</span>
              <span className="small muted">Aujourd'hui</span>
            </a>
          );
        })}
      </div>

      <section className="col">
        <div className="row between"><h2 className="h2">Aujourd'hui</h2><a href="#/journal" className="link">Tout voir</a></div>
        <Timeline list={today} empty="Rien encore aujourd'hui. Appuyez sur + pour ajouter." />
        {!today.length && <button className="btn primary" onClick={() => openAdd()}>+ Ajouter ma première activité</button>}
      </section>
    </main>
  );
}
