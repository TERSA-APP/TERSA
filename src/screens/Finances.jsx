import { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { useUI } from '../App.jsx';
import Icon from '../components/Icon.jsx';
import Timeline from '../components/Timeline.jsx';
import { Sheet, Field, Bar, Empty, confirmDelete } from '../components/ui.jsx';
import { num, money, monthKey, monthLabel, shiftMonth } from '../lib/format.js';
import { daysUntil } from '../lib/bills.js';
import { accountBalances, ofMonth, sumOps, savingsOf, byDateDesc } from '../lib/calc.js';

function AccountSheet({ account, onClose }) {
  const { add, update, remove, byKind, notify } = useStore();
  const [name, setName] = useState(account?.data.name || '');
  const [initial, setInitial] = useState(account?.data.initial ?? '');
  async function save(e) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return notify('Donnez un nom au compte', 'err');
    if (byKind('account').some((a) => a.data.name === n && a.id !== account?.id)) return notify('Ce nom existe déjà', 'err');
    const data = { name: n, initial: Number(String(initial).replace(/\s/g, '')) || 0 };
    if (account) {
      // garde les opérations liées à l'ancien nom
      if (account.data.name !== n) for (const o of byKind('op').filter((o) => o.data.account === account.data.name)) await update(o.id, { ...o.data, account: n });
      await update(account.id, data);
    } else await add('account', data);
    onClose();
  }
  return (
    <Sheet title={account ? 'Modifier le compte' : 'Nouveau compte'} onClose={onClose}>
      <form className="col" style={{ gap: 12 }} onSubmit={save}>
        <Field label="Nom du compte"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Banque, Mobile money, Espèces" autoFocus /></Field>
        <Field label="Solde de départ (FCFA)"><input className="input" inputMode="numeric" value={initial} onChange={(e) => setInitial(e.target.value)} placeholder="0" /></Field>
        <button className="btn primary block">Enregistrer</button>
        {account && <button type="button" className="btn danger block" onClick={async () => { if (await confirmDelete('ce compte (les opérations restent)')) { await remove(account.id); onClose(); } }}>Supprimer le compte</button>}
      </form>
    </Sheet>
  );
}

function BudgetSheet({ onClose }) {
  const { settings, byKind, add, update, remove } = useStore();
  const budgets = byKind('budget');
  const [vals, setVals] = useState(() => Object.fromEntries(settings.categoriesOut.map((c) => [c, budgets.find((b) => b.data.category === c)?.data.limit ?? ''])));
  async function save(e) {
    e.preventDefault();
    for (const c of settings.categoriesOut) {
      const v = Number(String(vals[c]).replace(/\s/g, '')) || 0;
      const b = budgets.find((x) => x.data.category === c);
      if (v > 0 && b) await update(b.id, { category: c, limit: v });
      else if (v > 0) await add('budget', { category: c, limit: v });
      else if (b) await remove(b.id);
    }
    onClose();
  }
  return (
    <Sheet title="Budgets du mois" onClose={onClose}>
      <p className="small muted">Fixez une limite par catégorie. Laissez vide pour aucune limite.</p>
      <form className="col" style={{ gap: 10 }} onSubmit={save}>
        {settings.categoriesOut.map((c) => (
          <div key={c} className="row between"><span className="strong" style={{ fontSize: 14 }}>{c}</span>
            <input className="input" style={{ width: 150 }} inputMode="numeric" aria-label={`Budget ${c}`} value={vals[c]} onChange={(e) => setVals((v) => ({ ...v, [c]: e.target.value }))} placeholder="Aucune" /></div>
        ))}
        <button className="btn primary block">Enregistrer</button>
      </form>
    </Sheet>
  );
}

export default function Finances() {
  const { items, byKind, settings } = useStore();
  const { openAdd } = useUI();
  const [mk, setMk] = useState(monthKey());
  const [filter, setFilter] = useState('all');
  const [sheet, setSheet] = useState(null);
  const cur = settings.currency;

  const { accounts, orphanBal } = useMemo(() => accountBalances(items), [items]);
  const ops = ofMonth(byKind('op'), mk);
  const inM = sumOps(ops, 'in'), outM = sumOps(ops, 'out');
  const pctOut = inM ? Math.round((outM / inM) * 100) : 0;
  const savings = savingsOf(items).total;
  const billsSoon = byKind('bill').filter((b) => b.data.active !== false && daysUntil(b.data.nextDue) <= 7).length;
  const debtsOpen = byKind('debt').filter((d) => !d.data.settled).length;
  const budgets = byKind('budget');
  const spentBy = (c) => ops.filter((o) => o.data.type === 'out' && o.data.category === c).reduce((s, o) => s + (Number(o.data.amount) || 0), 0);
  const byCat = settings.categoriesOut.map((c) => [c, spentBy(c)]).concat([['Autres', ops.filter((o) => o.data.type === 'out' && !settings.categoriesOut.includes(o.data.category)).reduce((s, o) => s + Number(o.data.amount || 0), 0)]]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const list = ops.filter((o) => filter === 'all' || o.data.type === filter).sort(byDateDesc);

  return (
    <main className="screen">
      <div className="row between">
        <h1 className="h1">Finances</h1>
        <div className="row" style={{ gap: 4 }}>
          <button className="icon-btn" style={{ width: 36, height: 36, borderRadius: 10 }} aria-label="Mois précédent" onClick={() => setMk(shiftMonth(mk, -1))}><Icon name="left" size={16} stroke={2.5} /></button>
          <span className="strong" style={{ fontSize: 13, minWidth: 104, textAlign: 'center' }}>{monthLabel(mk)}</span>
          <button className="icon-btn" style={{ width: 36, height: 36, borderRadius: 10 }} aria-label="Mois suivant" onClick={() => setMk(shiftMonth(mk, 1))}><Icon name="right" size={16} stroke={2.5} /></button>
        </div>
      </div>

      {settings.modules.finances && (
        <>
          <div className="card grid3">
            <div><p className="small muted">Entrées</p><p className="strong in" style={{ fontSize: 16 }}>{num(inM)}</p></div>
            <div><p className="small muted">Sorties</p><p className="strong out" style={{ fontSize: 16 }}>{num(outM)}</p></div>
            <div><p className="small muted">Reste</p><p className="strong acc" style={{ fontSize: 16 }}>{num(inM - outM)}</p></div>
            <div style={{ gridColumn: 'span 3', display: 'flex', height: 10, borderRadius: 5, overflow: 'hidden', marginTop: 4, background: 'var(--accent-soft)' }}>
              {inM + outM > 0 && <><span style={{ width: `${(inM / (inM + outM)) * 100}%`, background: 'var(--in)' }} /><span style={{ flex: 1, background: 'var(--out)' }} /></>}
            </div>
            <p className="small muted" style={{ gridColumn: 'span 3' }}>Montants en {cur}{inM ? ` · vous avez dépensé ${pctOut} % de vos entrées` : ''}</p>
          </div>

          <section className="col">
            <div className="row between"><h2 className="h2">Mes comptes</h2><button className="link" onClick={() => setSheet({ t: 'account' })}>+ Compte</button></div>
            {accounts.length ? (
              <div className="grid3">
                {accounts.map((a) => (
                  <button key={a.id} className="card tight" style={{ textAlign: 'left' }} onClick={() => setSheet({ t: 'account', a })}>
                    <p className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.data.name}</p>
                    <p className="strong" style={{ fontSize: 14 }}>{num(a.balance)}</p>
                  </button>
                ))}
              </div>
            ) : <button className="btn dashed" onClick={() => setSheet({ t: 'account' })}>+ Créer mon premier compte (Banque, Mobile money…)</button>}
            {orphanBal !== 0 && <p className="small muted">Opérations sans compte : {num(orphanBal)}</p>}
          </section>
        </>
      )}

      {settings.modules.epargne && (
        <a href="#/epargne" className="row between" style={{ background: 'var(--navy)', color: '#fff', borderRadius: 14, padding: '12px 14px', textDecoration: 'none' }}>
          <span className="strong" style={{ fontSize: 14 }}>Épargne · {money(savings, cur)}</span>
          <span className="small" style={{ color: '#B9CCF5' }}>Voir mes objectifs →</span>
        </a>
      )}

      <div className="grid3">
        {settings.modules.factures && <a href="#/factures" className="card tight col" style={{ gap: 2, textDecoration: 'none', color: 'inherit' }}><span className="small muted">Factures</span><span className="strong" style={{ fontSize: 14 }}>{billsSoon ? `${billsSoon} à payer` : 'À jour'}</span></a>}
        {settings.modules.dettes && <a href="#/dettes" className="card tight col" style={{ gap: 2, textDecoration: 'none', color: 'inherit' }}><span className="small muted">Dettes, prêts</span><span className="strong" style={{ fontSize: 14 }}>{debtsOpen} en cours</span></a>}
        <a href="#/stats" className="card tight col" style={{ gap: 2, textDecoration: 'none', color: 'inherit' }}><span className="small muted">Graphiques</span><span className="strong" style={{ fontSize: 14 }}>Statistiques</span></a>
      </div>

      {settings.modules.finances && (
        <>
          <section className="card col" style={{ gap: 10 }}>
            <div className="row between"><h2 className="h2">Budgets du mois</h2><button className="link" onClick={() => setSheet({ t: 'budget' })}>Gérer</button></div>
            {budgets.length ? budgets.map((b) => {
              const s = spentBy(b.data.category), p = (s / b.data.limit) * 100;
              const col = p >= 100 ? 'var(--out)' : p >= 85 ? '#EA580C' : 'var(--accent)';
              return (
                <div key={b.id} className="col" style={{ gap: 5 }}>
                  <div className="row between" style={{ fontSize: 13 }}><span className="strong">{b.data.category}</span><span className={p >= 100 ? 'out strong' : 'muted'}>{num(s)} / {num(b.data.limit)}{p >= 100 ? ' · dépassé' : p >= 85 ? ' · attention' : ''}</span></div>
                  <Bar pct={p} color={col} />
                </div>
              );
            }) : <p className="small muted">Aucun budget. Appuyez sur « Gérer » pour fixer des limites.</p>}
          </section>

          {byCat.length > 0 && (
            <section className="card col" style={{ gap: 8 }}>
              <h2 className="h2">Où part l'argent</h2>
              {byCat.map(([c, v]) => (
                <div key={c} className="col" style={{ gap: 4 }}>
                  <div className="row between" style={{ fontSize: 13 }}><span>{c}</span><span className="strong">{num(v)} · {Math.round((v / outM) * 100)} %</span></div>
                  <Bar pct={(v / byCat[0][1]) * 100} thin />
                </div>
              ))}
            </section>
          )}

          <section className="col">
            <div className="row" style={{ gap: 6 }}>
              {[['all', 'Tout'], ['in', 'Entrées'], ['out', 'Sorties']].map(([k, l]) => <button key={k} className={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{l}</button>)}
            </div>
            {list.length ? <Timeline list={list} showTime={false} /> : <Empty>Aucune opération ce mois-ci.</Empty>}
            <div className="grid2">
              <button className="btn" onClick={() => openAdd('in')}>+ Entrée</button>
              <button className="btn primary" onClick={() => openAdd('out')}>− Sortie</button>
            </div>
          </section>
        </>
      )}

      {sheet?.t === 'account' && <AccountSheet account={sheet.a} onClose={() => setSheet(null)} />}
      {sheet?.t === 'budget' && <BudgetSheet onClose={() => setSheet(null)} />}
    </main>
  );
}
