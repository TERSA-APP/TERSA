import { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import BarChart from '../components/BarChart.jsx';
import { Header, Bar, Empty } from '../components/ui.jsx';
import { monthKey, shiftMonth, monthLabel, num, duration } from '../lib/format.js';
import { sumOps, savingsOf } from '../lib/calc.js';

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export default function Stats() {
  const { byKind, items, settings } = useStore();
  const [span, setSpan] = useState(6);
  const months = useMemo(() => { const now = monthKey(); return Array.from({ length: span }, (_, i) => shiftMonth(now, i - span + 1)); }, [span]);
  const lab = (mk) => MOIS[Number(mk.slice(5)) - 1];
  const inMonth = (list, mk) => list.filter((x) => x.data.date && monthKey(x.data.date) === mk);
  const [catMonth, setCatMonth] = useState(monthKey());

  const ops = byKind('op');
  const money = months.map((mk) => { const o = inMonth(ops, mk); return { label: lab(mk), full: monthLabel(mk), values: [sumOps(o, 'in'), sumOps(o, 'out')] }; });
  const outs = money.map((m) => m.values[1]);
  const avgOut = outs.reduce((a, b) => a + b, 0) / (outs.filter((v) => v > 0).length || 1);
  const maxIdx = outs.indexOf(Math.max(...outs));

  const sport = months.map((mk) => { const w = inMonth(byKind('workout'), mk); return { label: lab(mk), full: `${monthLabel(mk)} · ${w.length} séance${w.length > 1 ? 's' : ''}`, values: [w.reduce((a, x) => a + (Number(x.data.minutes) || 0), 0) / 60] }; });
  const study = months.map((mk) => { const s = inMonth(byKind('study'), mk); return { label: lab(mk), full: monthLabel(mk), values: [s.reduce((a, x) => a + (Number(x.data.minutes) || 0), 0) / 60] }; });

  const sv = savingsOf(items);
  const savings = months.map((mk) => {
    const upto = sv.mv.filter((x) => monthKey(x.data.date) <= mk).reduce((a, x) => a + sv.sign(x), 0);
    return { label: lab(mk), full: monthLabel(mk), values: [Math.max(0, upto)] };
  });

  const cats = useMemo(() => {
    const o = inMonth(ops, catMonth).filter((x) => x.data.type === 'out');
    const m = {};
    o.forEach((x) => { m[x.data.category] = (m[x.data.category] || 0) + Number(x.data.amount || 0); });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [ops, catMonth]); // eslint-disable-line
  const catTotal = cats.reduce((a, [, v]) => a + v, 0);

  const cur = settings.currency;
  const hasData = ops.length || byKind('workout').length || byKind('study').length;
  const fmtH = (v) => duration(v * 60);

  return (
    <main className="screen">
      <Header title="Statistiques" back="#/accueil" />
      <div className="seg">
        {[3, 6, 12].map((n) => <button key={n} className={span === n ? 'on' : ''} onClick={() => setSpan(n)}>{n} mois</button>)}
      </div>
      {!hasData && <Empty>Les graphiques se rempliront au fil de vos ajouts.</Empty>}

      {settings.modules.finances && (
        <>
          <section className="card col" style={{ gap: 10 }}>
            <h2 className="h2">Entrées et sorties par mois ({cur})</h2>
            <BarChart title="Entrées et sorties par mois" data={money} series={[{ name: 'Entrées', color: 'var(--c1)' }, { name: 'Sorties', color: 'var(--c2)' }]} format={num} />
          </section>
          <div className="grid2">
            <div className="card tight"><p className="small muted">Sorties moyennes / mois</p><p className="strong" style={{ fontSize: 17 }}>{num(avgOut)}</p></div>
            <div className="card tight"><p className="small muted">Mois le plus dépensier</p><p className="strong" style={{ fontSize: 17 }}>{outs[maxIdx] > 0 ? money[maxIdx].full : '—'}</p></div>
          </div>

          <section className="card col" style={{ gap: 10 }}>
            <div className="row between wrap">
              <h2 className="h2">Dépenses par catégorie</h2>
              <select className="select" style={{ width: 'auto', height: 38 }} value={catMonth} onChange={(e) => setCatMonth(e.target.value)} aria-label="Mois">
                {months.slice().reverse().map((mk) => <option key={mk} value={mk}>{monthLabel(mk)}</option>)}
              </select>
            </div>
            {cats.length ? cats.map(([c, v]) => (
              <div key={c} className="col" style={{ gap: 4 }}>
                <div className="row between" style={{ fontSize: 13 }}><span>{c}</span><span className="strong">{num(v)} · {Math.round((v / catTotal) * 100)} %</span></div>
                <Bar pct={(v / cats[0][1]) * 100} color="var(--c2)" />
              </div>
            )) : <p className="small muted">Aucune dépense ce mois-là.</p>}
          </section>
        </>
      )}

      {settings.modules.epargne && sv.mv.length > 0 && (
        <section className="card col" style={{ gap: 10 }}>
          <h2 className="h2">Épargne totale en fin de mois ({cur})</h2>
          <BarChart title="Épargne totale en fin de mois" data={savings} series={[{ name: 'Épargne', color: 'var(--c1)' }]} format={num} />
        </section>
      )}

      {settings.modules.sport && (
        <section className="card col" style={{ gap: 10 }}>
          <h2 className="h2">Temps de sport par mois (heures)</h2>
          <BarChart title="Temps de sport par mois" data={sport} series={[{ name: 'Sport', color: 'var(--c1)' }]} format={fmtH} />
        </section>
      )}

      {settings.modules.etudes && (
        <section className="card col" style={{ gap: 10 }}>
          <h2 className="h2">Temps d'étude par mois (heures)</h2>
          <BarChart title="Temps d'étude par mois" data={study} series={[{ name: 'Études', color: 'var(--c1)' }]} format={fmtH} />
        </section>
      )}
    </main>
  );
}
