import { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import Icon from '../components/Icon.jsx';
import { Header, Sheet, Field, Toggle, Empty, confirmDelete } from '../components/ui.jsx';
import { askConfirm } from '../components/confirm.jsx';
import { num, money, dayKey } from '../lib/format.js';
import { FREQS, daysUntil, monthlyCost, payBill } from '../lib/bills.js';

const when = (n) => (n < 0 ? `en retard de ${-n} jour${n < -1 ? 's' : ''}` : n === 0 ? "aujourd'hui" : n === 1 ? 'demain' : `dans ${n} jours`);

function BillSheet({ bill, onClose }) {
  const { add, update, remove, notify, settings, byKind } = useStore();
  const d = bill?.data || {};
  const accounts = byKind('account');
  const [f, setF] = useState({ name: d.name || '', amount: d.amount ?? '', category: d.category || 'Factures', account: d.account || accounts[0]?.data.name || 'Espèces', frequency: d.frequency || 'monthly', nextDue: d.nextDue || dayKey(), remindDays: d.remindDays ?? 2, time: d.time || '09:00', active: d.active !== false });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  async function save(e) {
    e.preventDefault();
    if (!f.name.trim()) return notify('Donnez un nom (ex. Électricité)', 'err');
    const amount = Number(String(f.amount).replace(/\s/g, '').replace(',', '.'));
    if (!(amount > 0)) return notify('Entrez un montant', 'err');
    const data = { ...d, ...f, name: f.name.trim(), amount, remindDays: Number(f.remindDays) || 0 };
    if (bill) await update(bill.id, data); else await add('bill', data);
    notify(bill ? 'Modifié' : 'Ajouté'); onClose();
  }
  return (
    <Sheet title={bill ? 'Modifier' : 'Nouvelle facture'} onClose={onClose}>
      <form className="col" style={{ gap: 12 }} onSubmit={save}>
        <Field label="Nom"><input className="input" value={f.name} onChange={set('name')} placeholder="Ex. Électricité, Internet, Loyer, Canal+" autoFocus={!bill} /></Field>
        <div className="grid2">
          <Field label={`Montant (${settings.currency})`}><input className="input" inputMode="numeric" value={f.amount} onChange={set('amount')} placeholder="25000" /></Field>
          <Field label="Fréquence"><select className="select" value={f.frequency} onChange={set('frequency')}>{FREQS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        </div>
        <div className="grid2">
          <Field label="Prochaine échéance"><input className="input" type="date" value={f.nextDue} onChange={set('nextDue')} required /></Field>
          <Field label="Heure du rappel"><input className="input" type="time" value={f.time} onChange={set('time')} /></Field>
        </div>
        <Field label="Me prévenir"><select className="select" value={f.remindDays} onChange={set('remindDays')}>{[0, 1, 2, 3, 5, 7].map((n) => <option key={n} value={n}>{n ? `${n} jour${n > 1 ? 's' : ''} avant, et le jour même` : 'Le jour même'}</option>)}</select></Field>
        <div className="grid2">
          <Field label="Catégorie"><select className="select" value={f.category} onChange={set('category')}>{settings.categoriesOut.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Payé avec"><select className="select" value={f.account} onChange={set('account')}>{accounts.length ? accounts.map((a) => <option key={a.id}>{a.data.name}</option>) : <option>Espèces</option>}</select></Field>
        </div>
        <div className="row between card tight"><span className="strong" style={{ fontSize: 14 }}>Rappels actifs</span><Toggle on={f.active} onChange={set('active')} label="Rappels actifs" /></div>
        <button className="btn primary block">Enregistrer</button>
        {bill && <button type="button" className="btn danger block" onClick={async () => { if (await confirmDelete('cette facture')) { await remove(bill.id); onClose(); } }}><Icon name="trash" size={18} />Supprimer</button>}
      </form>
    </Sheet>
  );
}

export default function Factures() {
  const store = useStore();
  const { byKind, settings, notify } = store;
  const [sheet, setSheet] = useState(null);
  const bills = byKind('bill').sort((a, b) => a.data.nextDue.localeCompare(b.data.nextDue));
  const perMonth = bills.filter((b) => b.data.active !== false).reduce((a, b) => a + monthlyCost(b.data), 0);
  const soon = bills.filter((b) => daysUntil(b.data.nextDue) <= 7);
  const soonTotal = soon.reduce((a, b) => a + Number(b.data.amount || 0), 0);

  const pay = async (b) => {
    if (!(await askConfirm(`Marquer « ${b.data.name} » comme payée ? Une sortie de ${num(b.data.amount)} ${settings.currency} sera ajoutée.`, 'Payée', false))) return;
    await payBill(store, b); notify('Payée · prochaine échéance mise à jour');
  };

  return (
    <main className="screen">
      <Header title="Factures et abonnements" back="#/finances" />
      <div className="grid2">
        <div className="card tight"><p className="small muted">Coût par mois</p><p className="strong" style={{ fontSize: 18 }}>{money(perMonth, settings.currency)}</p></div>
        <div className="card tight"><p className="small muted">À payer sous 7 jours</p><p className="strong out" style={{ fontSize: 18 }}>{num(soonTotal)}</p></div>
      </div>
      <button className="btn primary" onClick={() => setSheet({})}>+ Ajouter une facture ou un abonnement</button>
      {bills.length ? bills.map((b) => {
        const n = daysUntil(b.data.nextDue);
        const late = n < 0, near = n >= 0 && n <= (b.data.remindDays || 2);
        return (
          <div key={b.id} className="card col" style={{ gap: 8, padding: '12px 14px', opacity: b.data.active === false ? 0.6 : 1 }}>
            <button className="row between" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left' }} onClick={() => setSheet({ b })}>
              <span><span className="strong" style={{ fontSize: 15, display: 'block' }}>{b.data.name}</span><span className="small muted">{FREQS.find(([k]) => k === b.data.frequency)?.[1]} · {b.data.category}</span></span>
              <span className="strong" style={{ fontSize: 15 }}>{num(b.data.amount)}</span>
            </button>
            <div className="row between">
              <span className={'pill' + (late ? ' out' : near ? '' : ' in')}>{new Date(b.data.nextDue + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} · {when(n)}</span>
              <button className="btn sm primary" onClick={() => pay(b)}><Icon name="check" size={16} />Payée</button>
            </div>
          </div>
        );
      }) : <Empty>Ajoutez vos factures (électricité, eau, internet, loyer) et abonnements : Tersa vous préviendra avant chaque échéance.</Empty>}
      {sheet && <BillSheet bill={sheet.b} onClose={() => setSheet(null)} />}
    </main>
  );
}
