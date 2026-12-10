import { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import Icon from '../components/Icon.jsx';
import { Header, Sheet, Field, Toggle, Bar, Empty, confirmDelete } from '../components/ui.jsx';
import { num, money, dayKey } from '../lib/format.js';
import { remaining, daysUntil } from '../lib/bills.js';

function DebtSheet({ debt, onClose }) {
  const { add, update, remove, notify, settings } = useStore();
  const d = debt?.data || {};
  const [f, setF] = useState({ direction: d.direction || 'owed', person: d.person || '', amount: d.amount ?? '', date: d.date || dayKey(), due: d.due || '', note: d.note || '', remind: d.remind ?? true });
  const [pay, setPay] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const left = debt ? remaining(d) : 0;
  async function save(e) {
    e.preventDefault();
    if (!f.person.trim()) return notify('Indiquez la personne', 'err');
    const amount = Number(String(f.amount).replace(/\s/g, '').replace(',', '.'));
    if (!(amount > 0)) return notify('Entrez un montant', 'err');
    const data = { ...d, ...f, person: f.person.trim(), amount, payments: d.payments || [], settled: d.settled || false };
    if (debt) await update(debt.id, data); else await add('debt', data);
    notify(debt ? 'Modifié' : 'Ajouté'); onClose();
  }
  async function addPayment() {
    const a = Number(String(pay).replace(/\s/g, '').replace(',', '.'));
    if (!(a > 0)) return notify('Entrez le montant remboursé', 'err');
    const payments = [...(d.payments || []), { amount: Math.min(a, left), date: dayKey() }];
    const settled = remaining({ ...d, payments }) <= 0;
    await update(debt.id, { ...d, payments, settled });
    notify(settled ? 'Entièrement remboursé' : 'Remboursement noté'); onClose();
  }
  return (
    <Sheet title={debt ? (f.direction === 'owed' ? `${d.person} vous doit` : `Vous devez à ${d.person}`) : 'Nouvelle dette ou nouveau prêt'} onClose={onClose}>
      {debt && !d.settled && (
        <div className="soft col" style={{ gap: 8 }}>
          <p className="strong">Reste à rembourser : {money(left, settings.currency)}</p>
          <div className="row"><input className="input grow" inputMode="numeric" value={pay} onChange={(e) => setPay(e.target.value)} placeholder="Montant remboursé" aria-label="Montant remboursé" /><button type="button" className="btn primary" onClick={addPayment}>Noter</button></div>
          <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={() => { setPay(String(left)); }}>Tout est remboursé</button>
        </div>
      )}
      {debt && (d.payments || []).length > 0 && (
        <div className="col" style={{ gap: 4 }}>
          <p className="small muted">Remboursements</p>
          {d.payments.map((p, i) => <p key={i} className="row between small"><span>{new Date(p.date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</span><span className="strong">{num(p.amount)}</span></p>)}
        </div>
      )}
      <form className="col" style={{ gap: 12 }} onSubmit={save}>
        <div className="seg">
          <button type="button" className={f.direction === 'owed' ? 'on' : ''} onClick={() => set('direction')('owed')}>On me doit</button>
          <button type="button" className={f.direction === 'owe' ? 'on' : ''} onClick={() => set('direction')('owe')}>Je dois</button>
        </div>
        <Field label="Personne"><input className="input" value={f.person} onChange={set('person')} placeholder="Ex. Koffi" /></Field>
        <div className="grid2">
          <Field label={`Montant (${settings.currency})`}><input className="input" inputMode="numeric" value={f.amount} onChange={set('amount')} /></Field>
          <Field label="Date du prêt"><input className="input" type="date" value={f.date} onChange={set('date')} /></Field>
        </div>
        <Field label="À rembourser avant le (facultatif)"><input className="input" type="date" value={f.due} onChange={set('due')} /></Field>
        <Field label="Note"><input className="input" value={f.note} onChange={set('note')} placeholder="Facultatif" /></Field>
        {f.due && <div className="row between card tight"><span className="strong" style={{ fontSize: 14 }}>Me rappeler à l'échéance</span><Toggle on={f.remind} onChange={set('remind')} label="Rappel à l'échéance" /></div>}
        <button className="btn primary block">Enregistrer</button>
        {debt && <button type="button" className="btn danger block" onClick={async () => { if (await confirmDelete('cette dette')) { await remove(debt.id); onClose(); } }}><Icon name="trash" size={18} />Supprimer</button>}
      </form>
    </Sheet>
  );
}

export default function Dettes() {
  const { byKind, settings } = useStore();
  const [sheet, setSheet] = useState(null);
  const [tab, setTab] = useState('open');
  const all = byKind('debt');
  const open = all.filter((d) => !d.data.settled);
  const owed = open.filter((d) => d.data.direction === 'owed').reduce((a, d) => a + remaining(d.data), 0);
  const owe = open.filter((d) => d.data.direction === 'owe').reduce((a, d) => a + remaining(d.data), 0);
  const list = (tab === 'open' ? open : all.filter((d) => d.data.settled)).sort((a, b) => (a.data.due || '9999').localeCompare(b.data.due || '9999'));

  return (
    <main className="screen">
      <Header title="Dettes et prêts" back="#/finances" />
      <div className="grid2">
        <div className="card tight"><p className="small muted">On me doit</p><p className="strong in" style={{ fontSize: 18 }}>{money(owed, settings.currency)}</p></div>
        <div className="card tight"><p className="small muted">Je dois</p><p className="strong out" style={{ fontSize: 18 }}>{money(owe, settings.currency)}</p></div>
      </div>
      <button className="btn primary" onClick={() => setSheet({})}>+ Ajouter</button>
      <div className="seg"><button className={tab === 'open' ? 'on' : ''} onClick={() => setTab('open')}>En cours ({open.length})</button><button className={tab === 'done' ? 'on' : ''} onClick={() => setTab('done')}>Remboursées</button></div>
      {list.length ? list.map((x) => {
        const d = x.data, left = remaining(d), paid = d.amount - left, n = d.due ? daysUntil(d.due) : null;
        return (
          <button key={x.id} className="card col" style={{ gap: 8, padding: '12px 14px', textAlign: 'left' }} onClick={() => setSheet({ x })}>
            <span className="row between" style={{ width: '100%' }}>
              <span><span className="strong" style={{ fontSize: 15, display: 'block' }}>{d.person}</span><span className="small muted">{d.direction === 'owed' ? 'Vous doit' : 'Vous lui devez'}{d.note ? ' · ' + d.note : ''}</span></span>
              <span className={'strong ' + (d.direction === 'owed' ? 'in' : 'out')} style={{ fontSize: 15 }}>{num(d.settled ? d.amount : left)}</span>
            </span>
            {!d.settled && <span style={{ width: '100%' }}><Bar pct={(paid / d.amount) * 100} thin color={d.direction === 'owed' ? 'var(--in)' : 'var(--out)'} /></span>}
            <span className="small muted">{d.settled ? 'Remboursé' : `${num(paid)} remboursé sur ${num(d.amount)}`}{n !== null && !d.settled ? ` · échéance ${n < 0 ? 'dépassée' : n === 0 ? "aujourd'hui" : 'dans ' + n + ' j'}` : ''}</span>
          </button>
        );
      }) : <Empty>{tab === 'open' ? "Rien en cours. Notez ce qu'on vous doit et ce que vous devez." : 'Aucune dette remboursée pour le moment.'}</Empty>}
      {sheet && <DebtSheet debt={sheet.x} onClose={() => setSheet(null)} />}
    </main>
  );
}
