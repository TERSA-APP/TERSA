import { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import Icon from '../components/Icon.jsx';
import TodoList, { TodoSheet } from '../components/TodoList.jsx';
import { Header, Toggle, Bar } from '../components/ui.jsx';
import { dayKey, longDate } from '../lib/format.js';
import { dayList } from '../lib/todo.js';

export default function Todo() {
  const store = useStore();
  const { settings, saveSettings, items } = store;
  const [day, setDay] = useState(dayKey());
  const [adding, setAdding] = useState(false);
  const list = useMemo(() => dayList(store, day), [items, day, settings]); // eslint-disable-line
  const done = list.filter((x) => x.done).length;
  const shift = (n) => { const d = new Date(day + 'T12:00'); d.setDate(d.getDate() + n); setDay(dayKey(d)); };
  const t = settings.todo;
  const isToday = day === dayKey();

  return (
    <main className="screen">
      <Header title="À faire" back="#/accueil" />
      <div className="row between card tight">
        <button className="icon-btn" style={{ width: 40, height: 40 }} aria-label="Jour précédent" onClick={() => shift(-1)}><Icon name="left" size={18} /></button>
        <div className="col" style={{ alignItems: 'center', gap: 0 }}>
          <span className="strong" style={{ fontSize: 15 }}>{isToday ? "Aujourd'hui" : longDate(day + 'T12:00')}</span>
          {!isToday && <button className="link" style={{ padding: 0 }} onClick={() => setDay(dayKey())}>Revenir à aujourd'hui</button>}
        </div>
        <button className="icon-btn" style={{ width: 40, height: 40 }} aria-label="Jour suivant" onClick={() => shift(1)}><Icon name="right" size={18} /></button>
      </div>

      <div className="card col" style={{ gap: 8 }}>
        <div className="row between"><span className="strong" style={{ fontSize: 15 }}>{done} sur {list.length} fait{done > 1 ? 's' : ''}</span><span className="small muted">{list.length ? Math.round((done / list.length) * 100) : 0} %</span></div>
        <Bar pct={list.length ? (done / list.length) * 100 : 0} />
      </div>

      <button className="btn primary" onClick={() => setAdding(true)}>+ Ajouter une tâche</button>
      <TodoList day={day} />
      <p className="xs muted" style={{ lineHeight: 1.5 }}>La liste reprend automatiquement vos prières, vos rappels et vos tâches de travail qui arrivent à échéance ce jour. Appuyez sur une ligne pour la modifier ou la supprimer, et sur le rond pour la cocher.</p>

      <div className="card col" style={{ gap: 10 }}>
        <div className="row between">
          <div><p className="strong" style={{ fontSize: 14 }}>Rappel quotidien de ma liste</p><p className="small muted">Une notification chaque jour pour revoir ce qu'il y a à faire</p></div>
          <Toggle on={t.recap} label="Rappel quotidien de la liste" onChange={(v) => saveSettings({ todo: { ...t, recap: v } })} />
        </div>
        {t.recap && <label className="row between field" style={{ flexDirection: 'row' }}>Chaque jour à<input className="input" type="time" style={{ width: 130 }} value={t.recapTime} onChange={(e) => saveSettings({ todo: { ...t, recapTime: e.target.value } })} /></label>}
      </div>

      {adding && <TodoSheet day={day} onClose={() => setAdding(false)} />}
    </main>
  );
}
