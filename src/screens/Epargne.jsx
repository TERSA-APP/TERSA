import { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { useUI } from '../App.jsx';
import Timeline from '../components/Timeline.jsx';
import { Header, Sheet, Field, Bar, Empty, confirmDelete } from '../components/ui.jsx';
import { money, num, monthKey } from '../lib/format.js';
import { savingsOf, byDateDesc } from '../lib/calc.js';

const COLORS = ['var(--accent)', '#0EA5E9', '#EA580C', '#7C3AED', '#0F766E'];

function GoalSheet({ goal, onClose }) {
  const { add, update, remove, notify } = useStore();
  const g = goal?.data || {};
  const [f, setF] = useState({ name: g.name || '', target: g.target ?? '', monthly: g.monthly ?? '', deadline: g.deadline || '' });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  async function save(e) {
    e.preventDefault();
    if (!f.name.trim()) return notify("Donnez un nom à l'objectif", 'err');
    const data = { name: f.name.trim(), target: Number(String(f.target).replace(/\s/g, '')) || 0, monthly: Number(String(f.monthly).replace(/\s/g, '')) || 0, deadline: f.deadline };
    if (goal) await update(goal.id, data); else await add('goal', data);
    onClose();
  }
  return (
    <Sheet title={goal ? "Modifier l'objectif" : 'Nouvel objectif'} onClose={onClose}>
      <form className="col" style={{ gap: 12 }} onSubmit={save}>
        <Field label="Nom"><input className="input" value={f.name} onChange={set('name')} placeholder="Ex. Fonds d'urgence" autoFocus /></Field>
        <Field label="Montant visé (FCFA)"><input className="input" inputMode="numeric" value={f.target} onChange={set('target')} placeholder="500 000" /></Field>
        <div className="grid2">
          <Field label="Versement mensuel"><input className="input" inputMode="numeric" value={f.monthly} onChange={set('monthly')} placeholder="20 000" /></Field>
          <Field label="Avant le"><input className="input" type="date" value={f.deadline} onChange={set('deadline')} /></Field>
        </div>
        <button className="btn primary block">Enregistrer</button>
        {goal && <button type="button" className="btn danger block" onClick={async () => { if (await confirmDelete('cet objectif')) { await remove(goal.id); onClose(); } }}>Supprimer l'objectif</button>}
      </form>
    </Sheet>
  );
}

export default function Epargne() {
  const { items, byKind, settings } = useStore();
  const { openAdd } = useUI();
  const [sheet, setSheet] = useState(null);
  const s = useMemo(() => savingsOf(items), [items]);
  const goals = byKind('goal');
  const thisMonth = s.mv.filter((x) => monthKey(x.data.date) === monthKey() && x.data.type !== 'out').reduce((a, x) => a + Number(x.data.amount || 0), 0);
  const planned = goals.reduce((a, g) => a + (Number(g.data.monthly) || 0), 0);

  return (
    <main className="screen">
      <Header title="Épargne" back="#/finances" />
      <div className="card-navy">
        <div><p className="sub" style={{ color: '#B9CCF5' }}>Total épargné</p><p className="big">{money(s.total, settings.currency)}</p></div>
        <div className="grid2">
          <div className="glass" style={{ background: 'rgba(255,255,255,.1)' }}><p className="small" style={{ color: '#B9CCF5' }}>Versé ce mois</p><p className="strong" style={{ fontSize: 16 }}>+ {num(thisMonth)}</p></div>
          <div className="glass" style={{ background: 'rgba(255,255,255,.1)' }}><p className="small" style={{ color: '#B9CCF5' }}>Prévu par mois</p><p className="strong" style={{ fontSize: 16 }}>{num(planned)}</p></div>
        </div>
      </div>

      <section className="col">
        <div className="row between"><h2 className="h2">Mes objectifs</h2><button className="link" onClick={() => setSheet({})}>+ Nouvel objectif</button></div>
        {goals.length ? goals.map((g, i) => {
          const saved = s.byGoal(g.id), target = Number(g.data.target) || 0;
          const pct = target ? Math.round((saved / target) * 100) : 0;
          const bits = [`${num(saved)} sur ${num(target)} ${settings.currency}`];
          if (g.data.monthly) bits.push(`${num(g.data.monthly)} / mois`);
          if (g.data.deadline) bits.push(`avant le ${new Date(g.data.deadline).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`);
          return (
            <button key={g.id} className="card col" style={{ gap: 7, textAlign: 'left', padding: '12px 14px' }} onClick={() => setSheet({ g })}>
              <span className="row between" style={{ width: '100%' }}><span className="strong" style={{ fontSize: 15 }}>{g.data.name}</span><span className="strong acc" style={{ fontSize: 13 }}>{pct} %</span></span>
              <span style={{ width: '100%' }}><Bar pct={pct} color={COLORS[i % COLORS.length]} /></span>
              <span className="small muted">{bits.join(' · ')}</span>
            </button>
          );
        }) : <button className="btn dashed" onClick={() => setSheet({})}>+ Créer un objectif d'épargne</button>}
      </section>

      <div className="grid2">
        <button className="btn primary" onClick={() => openAdd('saving', null, { stype: 'in' })}>Verser</button>
        <button className="btn" onClick={() => openAdd('saving', null, { stype: 'out' })}>Retirer</button>
      </div>

      <section className="col">
        <h2 className="h2">Mouvements</h2>
        {s.mv.length ? <Timeline list={[...s.mv].sort(byDateDesc).slice(0, 30)} showTime={false} /> : <Empty>Aucun mouvement d'épargne.</Empty>}
      </section>

      {sheet && <GoalSheet goal={sheet.g} onClose={() => setSheet(null)} />}
    </main>
  );
}
