import { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import Icon from '../components/Icon.jsx';
import Timeline from '../components/Timeline.jsx';
import { Header } from '../components/ui.jsx';
import { dayKey, longDate, num, duration } from '../lib/format.js';
import { TIMELINE_KINDS, describe, makeCtx } from '../lib/describe.js';
import { sumOps, sumMinutes, byDateDesc } from '../lib/calc.js';

export default function Journal() {
  const { items } = useStore();
  const [day, setDay] = useState(dayKey());
  const [q, setQ] = useState('');
  const ctx = useMemo(() => makeCtx(items), [items]);
  const shift = (n) => { const d = new Date(day + 'T12:00'); d.setDate(d.getDate() + n); setDay(dayKey(d)); };

  const all = items.filter((x) => TIMELINE_KINDS.includes(x.kind) && x.data.date);
  let list;
  if (q.trim()) {
    const s = q.trim().toLowerCase();
    list = all.filter((x) => { const d = describe(x, ctx); return d && (d.label + ' ' + d.sub + ' ' + (x.data.note || '')).toLowerCase().includes(s); }).sort(byDateDesc).slice(0, 100);
  } else list = all.filter((x) => dayKey(x.data.date) === day).sort(byDateDesc);

  const ops = list.filter((x) => x.kind === 'op');
  const act = sumMinutes(list.filter((x) => ['workout', 'study', 'work'].includes(x.kind)));

  return (
    <main className="screen">
      <Header title="Journal" back="#/accueil" />
      <input className="input" type="search" placeholder="Rechercher (ex. transport, gym, TVA)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher dans le journal" />
      {!q.trim() && (
        <div className="row between card tight">
          <button className="icon-btn" style={{ width: 40, height: 40 }} aria-label="Jour précédent" onClick={() => shift(-1)}><Icon name="left" size={18} /></button>
          <label className="col" style={{ alignItems: 'center', gap: 2 }}>
            <span className="strong" style={{ fontSize: 15 }}>{longDate(day + 'T12:00')}</span>
            <input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Choisir une date" style={{ border: 'none', color: 'var(--accent-ink)', fontSize: 13, background: 'transparent', textAlign: 'center' }} />
          </label>
          <button className="icon-btn" style={{ width: 40, height: 40 }} aria-label="Jour suivant" onClick={() => shift(1)}><Icon name="right" size={18} /></button>
        </div>
      )}
      {list.length > 0 && (
        <div className="grid3">
          <div className="card tight"><p className="small muted">Entrées</p><p className="strong in">+ {num(sumOps(ops, 'in'))}</p></div>
          <div className="card tight"><p className="small muted">Sorties</p><p className="strong out">− {num(sumOps(ops, 'out'))}</p></div>
          <div className="card tight"><p className="small muted">Activités</p><p className="strong acc">{duration(act)}</p></div>
        </div>
      )}
      <Timeline list={list} showTime={!q.trim()} empty={q.trim() ? 'Aucun résultat.' : 'Rien ce jour-là.'} />
    </main>
  );
}
