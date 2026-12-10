import { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { Sheet, Field, Toggle, confirmDelete } from './ui.jsx';
import { toLocalInput } from '../lib/format.js';
import { REPEATS } from '../lib/reminders.js';
import Icon from './Icon.jsx';

// type de formulaire -> sorte d'élément enregistré
const KIND = { todo: 'todo', out: 'op', in: 'op', saving: 'saving', workout: 'workout', study: 'study', work: 'work', reminder: 'reminder', custom: 'custom' };
const STATUS = ['À faire', 'En cours', 'Terminé'];

function typeOf(item) {
  if (!item) return null;
  if (item.kind === 'op') return item.data.type === 'in' ? 'in' : 'out';
  return Object.keys(KIND).find((k) => KIND[k] === item.kind) || null;
}

export default function AddSheet({ initialType = 'out', item, preset = {}, onClose }) {
  const { settings, byKind, add, update, remove, notify } = useStore();
  const editing = !!item;
  const [type, setType] = useState(typeOf(item) || initialType);
  const d0 = item?.data || {};
  const [f, setF] = useState(() => ({
    amount: d0.amount ?? '', category: d0.category ?? '', account: d0.account ?? '', date: toLocalInput(d0.date || d0.datetime || new Date()),
    note: d0.note ?? '', recurring: false,
    sportType: d0.type ?? settings.sportTypes[0], minutes: d0.minutes ?? d0.duration ?? '', exercises: d0.exercises ?? [],
    subject: d0.subject ?? '', topic: d0.topic ?? '',
    rubriqueId: d0.rubriqueId ?? '', task: d0.task ?? '', status: d0.status ?? 'À faire', due: d0.due ?? '',
    title: d0.title ?? '', rcat: d0.category ?? 'Autre', repeat: d0.repeat ?? 'none', before: d0.before ?? 10,
    todoRepeat: d0.repeat ?? 'none', remind: d0.remind ?? false,
    moduleId: d0.moduleId ?? '', value: d0.value ?? '',
    goalId: d0.goalId ?? '', stype: d0.type ?? 'in',
    ...preset
  }));
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));

  const m = settings.modules;
  const accounts = byKind('account');
  const rubriques = byKind('rubrique');
  const modules = byKind('module');
  const goals = byKind('goal');

  const types = useMemo(() => {
    const t = [];
    if (m.finances) t.push(['out', 'Sortie'], ['in', 'Entrée']);
    if (m.epargne) t.push(['saving', 'Épargne']);
    if (m.sport) t.push(['workout', 'Sport']);
    if (m.etudes) t.push(['study', 'Étude']);
    if (m.travail) t.push(['work', 'Travail']);
    t.push(['todo', 'À faire'], ['reminder', 'Rappel']);
    if (modules.length) t.push(['custom', 'Autre suivi']);
    return t;
  }, [m, modules.length]);

  const cats = type === 'in' ? settings.categoriesIn : settings.categoriesOut;
  const iso = () => new Date(f.date).toISOString();

  async function save(e) {
    e.preventDefault();
    let data;
    const amount = Number(String(f.amount).replace(/\s/g, '').replace(',', '.'));
    if (type === 'out' || type === 'in') {
      if (!(amount > 0)) return notify('Entrez un montant', 'err');
      data = { type, amount, category: f.category || cats[0], account: f.account || accounts[0]?.data.name || 'Espèces', date: iso(), note: f.note.trim() };
    } else if (type === 'saving') {
      if (!(amount > 0)) return notify('Entrez un montant', 'err');
      data = { type: f.stype, amount, goalId: f.goalId || goals[0]?.id || '', date: iso(), note: f.note.trim() };
    } else if (type === 'workout') {
      data = { type: f.sportType, minutes: Number(f.minutes) || 0, date: iso(), exercises: f.exercises.filter((x) => x.name.trim()), note: f.note.trim() };
    } else if (type === 'study') {
      if (!f.subject.trim()) return notify('Choisissez une matière', 'err');
      data = { subject: f.subject.trim(), topic: f.topic.trim(), minutes: Number(f.minutes) || 0, date: iso(), note: f.note.trim() };
    } else if (type === 'work') {
      if (!f.task.trim()) return notify('Décrivez la tâche', 'err');
      data = { rubriqueId: f.rubriqueId || rubriques[0]?.id || '', task: f.task.trim(), minutes: Number(f.minutes) || 0, status: f.status, due: f.due, date: iso(), note: f.note.trim() };
    } else if (type === 'reminder') {
      if (!f.title.trim()) return notify('Donnez un titre au rappel', 'err');
      data = { title: f.title.trim(), category: f.rcat, datetime: iso(), repeat: f.repeat, before: Number(f.before) || 0, active: d0.active ?? true };
    } else if (type === 'todo') {
      if (!f.title.trim()) return notify('Écrivez ce que vous avez à faire', 'err');
      const [day, time] = f.date.split('T');
      data = { title: f.title.trim(), day, time: time || '', repeat: f.todoRepeat, remind: f.remind, before: Number(f.before) || 0 };
    } else if (type === 'custom') {
      if (!f.moduleId && !modules[0]) return;
      data = { moduleId: f.moduleId || modules[0].id, value: Number(String(f.value).replace(',', '.')) || 0, date: iso(), note: f.note.trim() };
    }
    if (editing) await update(item.id, data);
    else {
      await add(KIND[type], data);
      if ((type === 'out' || type === 'in') && f.recurring) {
        await add('reminder', { title: `${type === 'in' ? 'Entrée' : 'Sortie'} : ${data.category} (${data.amount})`, category: 'Finances', datetime: data.date, repeat: 'monthly', before: 0, active: true });
      }
    }
    notify(editing ? 'Modifié' : 'Enregistré');
    onClose();
  }

  async function del() {
    if (!(await confirmDelete())) return;
    await remove(item.id);
    notify('Supprimé');
    onClose();
  }

  const exo = (i, k) => (e) => setF((x) => ({ ...x, exercises: x.exercises.map((r, j) => (j === i ? { ...r, [k]: e.target.value } : r)) }));

  return (
    <Sheet title={editing ? 'Modifier' : 'Ajouter'} onClose={onClose}>
      {!editing && (
        <div className="grid3">
          {types.map(([k, l]) => (
            <button key={k} type="button" className={'chip' + (type === k ? ' on' : '')} style={{ height: 46, borderRadius: 14, justifyContent: 'center' }} onClick={() => setType(k)}>{l}</button>
          ))}
        </div>
      )}

      <form className="col" style={{ gap: 12 }} onSubmit={save}>
        {(type === 'out' || type === 'in' || type === 'saving') && (
          <>
            {type === 'saving' && (
              <div className="seg"><button type="button" className={f.stype === 'in' ? 'on' : ''} onClick={() => set('stype')('in')}>Verser</button><button type="button" className={f.stype === 'out' ? 'on' : ''} onClick={() => set('stype')('out')}>Retirer</button></div>
            )}
            <div className="amount-box">
              <label className="muted small" htmlFor="amount">{type === 'in' ? 'Montant reçu' : type === 'out' ? 'Montant sorti' : 'Montant'} ({settings.currency})</label>
              <input id="amount" className="amount-input" inputMode="decimal" placeholder="0" value={f.amount} onChange={set('amount')} autoFocus={!editing} />
            </div>
          </>
        )}

        {(type === 'out' || type === 'in') && (
          <>
            <Field label={type === 'in' ? 'Source' : 'Catégorie'}>
              <select className="select" value={f.category || cats[0]} onChange={set('category')}>{cats.map((c) => <option key={c}>{c}</option>)}</select>
            </Field>
            <Field label="Compte">
              <select className="select" value={f.account || accounts[0]?.data.name || 'Espèces'} onChange={set('account')}>
                {accounts.length ? accounts.map((a) => <option key={a.id}>{a.data.name}</option>) : <option>Espèces</option>}
              </select>
            </Field>
          </>
        )}

        {type === 'saving' && (
          <Field label="Objectif">
            {goals.length ? <select className="select" value={f.goalId || goals[0].id} onChange={set('goalId')}>{goals.map((g) => <option key={g.id} value={g.id}>{g.data.name}</option>)}</select>
              : <p className="small muted">Créez d'abord un objectif dans l'écran Épargne.</p>}
          </Field>
        )}

        {type === 'workout' && (
          <>
            <div className="grid2">
              <Field label="Type"><select className="select" value={f.sportType} onChange={set('sportType')}>{settings.sportTypes.map((s) => <option key={s}>{s}</option>)}</select></Field>
              <Field label="Durée (min)"><input className="input" inputMode="numeric" value={f.minutes} onChange={set('minutes')} placeholder="45" /></Field>
            </div>
            <div className="col">
              <span className="field">Exercices</span>
              {f.exercises.map((r, i) => (
                <div key={i} className="card tight col" style={{ gap: 6 }}>
                  <div className="row" style={{ gap: 6 }}>
                    <input className="input grow" placeholder="Nom de l'exercice" aria-label="Nom de l'exercice" value={r.name} onChange={exo(i, 'name')} />
                    <button type="button" className="icon-btn" style={{ width: 40, height: 40 }} aria-label="Retirer l'exercice" onClick={() => setF((x) => ({ ...x, exercises: x.exercises.filter((_, j) => j !== i) }))}><Icon name="close" size={16} /></button>
                  </div>
                  <div className="grid3">
                    <input className="input" placeholder="Séries" aria-label="Séries" inputMode="numeric" value={r.sets} onChange={exo(i, 'sets')} />
                    <input className="input" placeholder="Rép." aria-label="Répétitions" inputMode="numeric" value={r.reps} onChange={exo(i, 'reps')} />
                    <input className="input" placeholder="kg" aria-label="Poids en kg" inputMode="decimal" value={r.weight} onChange={exo(i, 'weight')} />
                  </div>
                </div>
              ))}
              <button type="button" className="btn dashed sm" onClick={() => setF((x) => ({ ...x, exercises: [...x.exercises, { name: '', sets: '', reps: '', weight: '' }] }))}>+ Ajouter un exercice</button>
            </div>
          </>
        )}

        {type === 'study' && (
          <>
            <Field label="Matière">
              <input className="input" list="subjects" value={f.subject} onChange={set('subject')} placeholder="Ex. Comptabilité" />
              <datalist id="subjects">{settings.subjects.map((s) => <option key={s} value={s} />)}</datalist>
            </Field>
            <Field label="Ce que vous avez travaillé"><input className="input" value={f.topic} onChange={set('topic')} placeholder="Ex. Bilan et compte de résultat" /></Field>
            <Field label="Durée (min)"><input className="input" inputMode="numeric" value={f.minutes} onChange={set('minutes')} placeholder="90" /></Field>
          </>
        )}

        {type === 'work' && (
          <>
            <Field label="Rubrique">
              {rubriques.length ? <select className="select" value={f.rubriqueId || rubriques[0].id} onChange={set('rubriqueId')}>{rubriques.map((r) => <option key={r.id} value={r.id}>{r.data.name}</option>)}</select>
                : <p className="small muted">Créez une rubrique dans Activités › Travail.</p>}
            </Field>
            <Field label="Tâche"><input className="input" value={f.task} onChange={set('task')} placeholder="Ex. Saisie des factures client" /></Field>
            <div className="grid2">
              <Field label="Temps passé (min)"><input className="input" inputMode="numeric" value={f.minutes} onChange={set('minutes')} placeholder="120" /></Field>
              <Field label="Statut"><select className="select" value={f.status} onChange={set('status')}>{STATUS.map((s) => <option key={s}>{s}</option>)}</select></Field>
            </div>
            <Field label="Échéance (facultatif)"><input className="input" type="date" value={f.due} onChange={set('due')} /></Field>
          </>
        )}

        {type === 'reminder' && (
          <>
            <Field label="Titre"><input className="input" value={f.title} onChange={set('title')} placeholder="Ex. Séance jambes" /></Field>
            <Field label="Catégorie"><select className="select" value={f.rcat} onChange={set('rcat')}>{['Sport', 'Étude', 'Travail', 'Finances', 'Épargne', 'Prière', 'Autre'].map((c) => <option key={c}>{c}</option>)}</select></Field>
            <div className="grid2">
              <Field label="Répétition"><select className="select" value={f.repeat} onChange={set('repeat')}>{REPEATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
              <Field label="Prévenir avant"><select className="select" value={f.before} onChange={set('before')}>{[0, 5, 10, 15, 30, 60, 120, 1440].map((n) => <option key={n} value={n}>{n === 0 ? "À l'heure" : n >= 60 ? (n === 1440 ? '1 jour' : `${n / 60} h`) : `${n} min`}</option>)}</select></Field>
            </div>
          </>
        )}

        {type === 'todo' && (
          <>
            <Field label="À faire"><input className="input" value={f.title} onChange={set('title')} placeholder="Ex. Appeler le comptable" /></Field>
            <div className="seg">
              <button type="button" className={f.todoRepeat === 'none' ? 'on' : ''} onClick={() => set('todoRepeat')('none')}>Une fois</button>
              <button type="button" className={f.todoRepeat === 'daily' ? 'on' : ''} onClick={() => set('todoRepeat')('daily')}>Chaque jour</button>
            </div>
            <div className="row between card tight">
              <div><p className="strong" style={{ fontSize: 14 }}>Me rappeler</p><p className="small muted">À l'heure choisie ci-dessous</p></div>
              <Toggle on={f.remind} onChange={set('remind')} label="Rappel" />
            </div>
          </>
        )}

        {type === 'custom' && (
          <div className="grid2">
            <Field label="Suivi"><select className="select" value={f.moduleId || modules[0]?.id} onChange={set('moduleId')}>{modules.map((x) => <option key={x.id} value={x.id}>{x.data.name}</option>)}</select></Field>
            <Field label={`Valeur${modules.find((x) => x.id === (f.moduleId || modules[0]?.id))?.data.unit ? ' (' + modules.find((x) => x.id === (f.moduleId || modules[0]?.id)).data.unit + ')' : ''}`}><input className="input" inputMode="decimal" value={f.value} onChange={set('value')} /></Field>
          </div>
        )}

        <Field label={type === 'reminder' ? 'Date et heure de l’événement' : 'Date et heure'}><input className="input" type="datetime-local" value={f.date} onChange={set('date')} /></Field>
        {type !== 'reminder' && type !== 'todo' && <Field label="Note"><input className="input" value={f.note} onChange={set('note')} placeholder="Facultatif" /></Field>}

        {!editing && (type === 'out' || type === 'in') && (
          <div className="row between card tight">
            <div><p className="strong" style={{ fontSize: 14 }}>Me rappeler chaque mois</p><p className="small muted">Pour une {type === 'in' ? 'entrée' : 'sortie'} qui revient (loyer, salaire…)</p></div>
            <Toggle on={f.recurring} onChange={set('recurring')} label="Rappel mensuel" />
          </div>
        )}

        <button className="btn primary block" style={{ height: 54, fontSize: 16 }}>Enregistrer</button>
        {editing && <button type="button" className="btn danger block" onClick={del}><Icon name="trash" size={18} />Supprimer</button>}
      </form>
    </Sheet>
  );
}
