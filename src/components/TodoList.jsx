import { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { useUI } from '../App.jsx';
import Icon from './Icon.jsx';
import { Sheet, Field, Toggle, Empty } from './ui.jsx';
import { askConfirm } from './confirm.jsx';
import { dayList } from '../lib/todo.js';
import { payBill } from '../lib/bills.js';
import { dayKey, timeOf } from '../lib/format.js';

const CAT_STYLE = { bill: ['#E3F4F1', '#0F766E'], debt: ['#FDF0DD', '#B45309'], prayer: ['var(--accent-soft)', 'var(--accent)'], reminder: ['var(--soft)', '#0B3B8C'], work: ['var(--out-soft)', 'var(--out)'], todo: ['#F1EBFF', '#6D28D9'] };

export function TodoSheet({ todo, day, onClose }) {
  const { add, update, remove, notify } = useStore();
  const d = todo?.data || {};
  const [f, setF] = useState({ title: d.title || '', time: d.time || '', repeat: d.repeat || 'none', day: d.day || day || dayKey(), remind: d.remind ?? false, before: d.before ?? 0 });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  async function save(e) {
    e.preventDefault();
    if (!f.title.trim()) return notify('Écrivez ce que vous avez à faire', 'err');
    if (f.remind && !f.time) return notify("Choisissez une heure pour le rappel", 'err');
    const data = { ...d, title: f.title.trim(), time: f.time, repeat: f.repeat, day: f.day, remind: f.remind, before: Number(f.before) || 0 };
    if (todo) await update(todo.id, data); else await add('todo', data);
    notify(todo ? 'Modifié' : 'Ajouté');
    onClose();
  }
  async function del() {
    if (d.repeat === 'daily') {
      const onlyToday = await askConfirm('Supprimer seulement pour ce jour ? (Choisissez « Annuler » pour d’autres options)', 'Seulement ce jour', false);
      if (onlyToday) { await update(todo.id, { ...d, skip: [...(d.skip || []), day] }); notify('Retiré pour ce jour'); return onClose(); }
      if (!(await askConfirm('Supprimer cette tâche pour tous les jours ?', 'Supprimer partout'))) return;
    } else if (!(await askConfirm('Supprimer cette tâche ?', 'Supprimer'))) return;
    await remove(todo.id); notify('Supprimé'); onClose();
  }
  return (
    <Sheet title={todo ? 'Modifier la tâche' : 'Nouvelle tâche'} onClose={onClose}>
      <form className="col" style={{ gap: 12 }} onSubmit={save}>
        <Field label="À faire"><input className="input" value={f.title} onChange={set('title')} placeholder="Ex. Appeler le comptable, boire 2 L d'eau" autoFocus={!todo} /></Field>
        <div className="seg">
          <button type="button" className={f.repeat === 'none' ? 'on' : ''} onClick={() => set('repeat')('none')}>Une fois</button>
          <button type="button" className={f.repeat === 'daily' ? 'on' : ''} onClick={() => set('repeat')('daily')}>Chaque jour</button>
        </div>
        <div className="grid2">
          <Field label={f.repeat === 'daily' ? 'À partir du' : 'Jour'}><input className="input" type="date" value={f.day} onChange={set('day')} /></Field>
          <Field label="Heure (facultatif)"><input className="input" type="time" value={f.time} onChange={set('time')} /></Field>
        </div>
        <div className="row between card tight">
          <div><p className="strong" style={{ fontSize: 14 }}>Me rappeler</p><p className="small muted">{f.repeat === 'daily' ? 'Rappel tous les jours à cette heure' : 'Rappel ce jour-là'}</p></div>
          <Toggle on={f.remind} onChange={set('remind')} label="Rappel" />
        </div>
        {f.remind && <Field label="Prévenir"><select className="select" value={f.before} onChange={set('before')}>{[0, 5, 10, 15, 30, 60].map((n) => <option key={n} value={n}>{n ? `${n} min avant` : "À l'heure"}</option>)}</select></Field>}
        <button className="btn primary block">Enregistrer</button>
        {todo && <button type="button" className="btn danger block" onClick={del}><Icon name="trash" size={18} />Supprimer</button>}
      </form>
    </Sheet>
  );
}

export default function TodoList({ day = dayKey(), limit, compact }) {
  const store = useStore();
  const { add, remove, update, byKind, items } = store;
  const { openAdd } = useUI();
  const [sheet, setSheet] = useState(null);
  const list = useMemo(() => dayList(store, day), [items, day, store.settings]); // eslint-disable-line
  const shown = limit ? list.slice(0, limit) : list;

  const toggle = async (it) => {
    if (it.type === 'prayer') {
      if (it.log) await remove(it.log.id);
      else { const now = new Date(); await add('prayer', { day, key: it.prayerKey, name: it.prayerName, date: (day === dayKey() ? now : it.time).toISOString() }); }
    } else if (it.type === 'bill') {
      if (it.paid) return;
      if (await askConfirm(`Marquer « ${it.source.data.name} » comme payée ? Une sortie d'argent sera ajoutée.`, 'Payée', false)) await payBill(store, it.source);
    } else if (it.type === 'debt') {
      location.hash = '#/dettes';
    } else if (it.type === 'work') {
      await update(it.source.id, { ...it.source.data, status: it.done ? 'À faire' : 'Terminé' });
    } else {
      const c = byKind('check').find((x) => x.data.key === it.key);
      if (c) await remove(c.id); else await add('check', { key: it.key, day, date: new Date().toISOString() });
    }
  };
  const open = (it) => {
    if (it.type === 'todo') setSheet({ todo: it.source });
    else if (it.type === 'bill') location.hash = '#/factures';
    else if (it.type === 'debt') location.hash = '#/dettes';
    else if (it.type === 'prayer') location.hash = '#/prieres';
    else openAdd(null, it.source);
  };

  if (!list.length) return (
    <>
      <Empty>{compact ? 'Rien de prévu aujourd’hui.' : 'Rien de prévu ce jour-là. Ajoutez une tâche ou un rappel.'}</Empty>
      {sheet && <TodoSheet todo={sheet.todo} day={day} onClose={() => setSheet(null)} />}
    </>
  );

  return (
    <div className="col" style={{ gap: 6 }}>
      {shown.map((it) => {
        const [bg, fg] = CAT_STYLE[it.type];
        return (
          <div key={it.key} className="item" style={{ opacity: it.done ? 0.65 : 1 }}>
            <button className={'check' + (it.done ? ' on' : '')} aria-label={`${it.label} : ${it.done ? 'fait, décocher' : 'cocher comme fait'}`} aria-pressed={it.done} onClick={() => toggle(it)}>{it.done && <Icon name="check" size={14} stroke={3} />}</button>
            <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', minWidth: 0 }} onClick={() => open(it)}>
              <span className="t" style={{ display: 'block', textDecoration: it.done ? 'line-through' : 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.label}</span>
              <span className="xs strong" style={{ background: bg, color: fg, padding: '2px 7px', borderRadius: 6 }}>{it.cat}</span>
            </button>
            {it.time && <span className="small strong muted">{timeOf(it.time)}</span>}
          </div>
        );
      })}
      {limit && list.length > limit && <a href="#/afaire" className="link" style={{ alignSelf: 'center' }}>+ {list.length - limit} autre{list.length - limit > 1 ? 's' : ''}</a>}
      {sheet && <TodoSheet todo={sheet.todo} day={day} onClose={() => setSheet(null)} />}
    </div>
  );
}
