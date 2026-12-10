import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import Icon from '../components/Icon.jsx';
import { Header, Empty } from '../components/ui.jsx';
import { askConfirm } from '../components/confirm.jsx';
import { dayKey, longDate } from '../lib/format.js';

export const MOODS = [
  { v: 1, label: 'Difficile', color: '#C2410C' },
  { v: 2, label: 'Moyen', color: '#CA8A04' },
  { v: 3, label: 'Bien', color: '#0EA5E9' },
  { v: 4, label: 'Très bien', color: '#1D4ED8' },
  { v: 5, label: 'Excellent', color: '#157F3D' }
];

function Editor({ day, onBack }) {
  const { byKind, add, update, remove, notify } = useStore();
  const note = byKind('note').find((n) => n.data.day === day);
  const [text, setText] = useState(note?.data.text || '');
  const [title, setTitle] = useState(note?.data.title || '');
  const [mood, setMood] = useState(note?.data.mood || 0);
  const [saved, setSaved] = useState(true);
  const timer = useRef(null);
  const idRef = useRef(note?.id || null);
  const creating = useRef(false);

  useEffect(() => { idRef.current = note?.id || idRef.current; }, [note]);

  const persist = async (data) => {
    if (!data.text.trim() && !data.title.trim() && !data.mood) return;
    if (idRef.current) await update(idRef.current, { day, ...data, updated: new Date().toISOString() });
    else if (creating.current) { setTimeout(() => persist(data), 400); return; }
    else {
      creating.current = true;
      const it = await add('note', { day, ...data, date: new Date(day + 'T21:00').toISOString(), updated: new Date().toISOString() });
      idRef.current = it?.id || null; creating.current = false;
    }
    setSaved(true);
  };
  const change = (patch) => {
    const next = { text, title, mood, ...patch };
    if ('text' in patch) setText(patch.text); if ('title' in patch) setTitle(patch.title); if ('mood' in patch) setMood(patch.mood);
    setSaved(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => persist(next), 700);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="row between">
        <button className="link" onClick={onBack}>← Toutes mes pages</button>
        <span className="small muted">{saved ? 'Enregistré' : 'Enregistrement…'}</span>
      </div>
      <h2 className="h2">{day === dayKey() ? "Aujourd'hui" : longDate(day + 'T12:00')}</h2>
      <div className="col" style={{ gap: 6 }}>
        <span className="field">Comment s'est passée la journée ?</span>
        <div className="row wrap" style={{ gap: 6 }}>
          {MOODS.map((m) => (
            <button key={m.v} className={'chip' + (mood === m.v ? ' on' : '')} aria-pressed={mood === m.v} onClick={() => change({ mood: mood === m.v ? 0 : m.v })}
              style={mood === m.v ? { background: m.color, borderColor: m.color } : undefined}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: mood === m.v ? '#fff' : m.color }} />{m.label}
            </button>
          ))}
        </div>
      </div>
      <input className="input" value={title} onChange={(e) => change({ title: e.target.value })} placeholder="Titre (facultatif)" aria-label="Titre" maxLength={120} />
      <textarea className="textarea" style={{ minHeight: 260, lineHeight: 1.55 }} value={text} onChange={(e) => change({ text: e.target.value })} placeholder="Écrivez librement : ce qui s'est passé, ce que vous ressentez, ce dont vous êtes reconnaissant…" aria-label="Texte du journal" maxLength={20000} />
      <p className="xs muted row" style={{ gap: 6 }}><Icon name="lock" size={14} />Privé : vous seul pouvez lire votre journal.</p>
      {idRef.current && (
        <button className="btn danger" onClick={async () => { if (await askConfirm('Supprimer cette page du journal ?', 'Supprimer')) { clearTimeout(timer.current); await remove(idRef.current); notify('Page supprimée'); onBack(); } }}>
          <Icon name="trash" size={18} />Supprimer cette page
        </button>
      )}
    </div>
  );
}

export default function Carnet() {
  const { byKind } = useStore();
  const [day, setDay] = useState(dayKey());
  const [list, setList] = useState(false);
  const [q, setQ] = useState('');
  const notes = byKind('note').sort((a, b) => b.data.day.localeCompare(a.data.day));
  const shown = q.trim() ? notes.filter((n) => (n.data.title + ' ' + n.data.text).toLowerCase().includes(q.trim().toLowerCase())) : notes;
  const last30 = notes.filter((n) => n.data.mood && (new Date() - new Date(n.data.day + 'T12:00')) / 864e5 <= 30);
  const avg = last30.length ? last30.reduce((a, n) => a + n.data.mood, 0) / last30.length : 0;

  return (
    <main className="screen">
      <Header title="Mon journal" back="#/accueil" />
      {!list ? <Editor key={day} day={day} onBack={() => setList(true)} /> : (
        <>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn primary grow" onClick={() => { setDay(dayKey()); setList(false); }}>Écrire aujourd'hui</button>
            <label className="btn" style={{ position: 'relative' }}>Autre jour
              <input type="date" max={dayKey()} onChange={(e) => { if (e.target.value) { setDay(e.target.value); setList(false); } }} style={{ position: 'absolute', inset: 0, opacity: 0 }} aria-label="Choisir un jour" />
            </label>
          </div>
          {last30.length > 0 && (
            <div className="card col" style={{ gap: 8 }}>
              <p className="small muted">Humeur sur 30 jours · {last30.length} page{last30.length > 1 ? 's' : ''}</p>
              <div className="row" style={{ gap: 3, alignItems: 'flex-end', height: 40 }}>
                {last30.slice().reverse().map((n) => <span key={n.id} title={n.data.day} style={{ flex: 1, maxWidth: 14, height: 8 * n.data.mood, borderRadius: 3, background: MOODS[n.data.mood - 1].color }} />)}
              </div>
              <p className="small">En moyenne : <b>{MOODS[Math.round(avg) - 1]?.label}</b></p>
            </div>
          )}
          <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher dans mon journal" aria-label="Rechercher dans mon journal" />
          {shown.length ? shown.map((n) => (
            <button key={n.id} className="item" style={{ alignItems: 'flex-start' }} onClick={() => { setDay(n.data.day); setList(false); }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', marginTop: 6, flexShrink: 0, background: n.data.mood ? MOODS[n.data.mood - 1].color : 'var(--off)' }} />
              <span className="grow">
                <span className="t" style={{ display: 'block' }}>{n.data.title || longDate(n.data.day + 'T12:00')}</span>
                <span className="small muted" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n.data.title ? longDate(n.data.day + 'T12:00') + ' · ' : ''}{n.data.text || '—'}</span>
              </span>
            </button>
          )) : <Empty>{q ? 'Aucun résultat.' : 'Votre journal est vide pour le moment.'}</Empty>}
        </>
      )}
    </main>
  );
}
