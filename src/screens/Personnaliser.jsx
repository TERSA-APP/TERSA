import { useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import Icon from '../components/Icon.jsx';
import { askConfirm } from '../components/confirm.jsx';
import { Header, Toggle, Sheet, Field, confirmDelete } from '../components/ui.jsx';
import { ACCENTS } from '../lib/defaults.js';
import { dayKey } from '../lib/format.js';

const MODS = [['finances', 'Finances'], ['epargne', 'Épargne'], ['factures', 'Factures et abonnements'], ['dettes', 'Dettes et prêts'], ['sport', 'Sport'], ['etudes', 'Études'], ['prieres', 'Prières'], ['travail', 'Travail'], ['carnet', 'Journal intime']];

function ListEditor({ title, list, onChange }) {
  const [v, setV] = useState('');
  const addOne = (e) => { e.preventDefault(); const x = v.trim(); if (x && !list.includes(x)) onChange([...list, x]); setV(''); };
  return (
    <div className="card col" style={{ gap: 8 }}>
      <p className="label-up">{title}</p>
      <div className="chips">
        {list.map((c) => (
          <span key={c} className="chip soft" style={{ paddingRight: 6 }}>{c}
            <button aria-label={`Retirer ${c}`} onClick={() => onChange(list.filter((x) => x !== c))} style={{ border: 'none', background: 'none', padding: 2, display: 'flex', color: 'var(--muted)' }}><Icon name="close" size={14} /></button>
          </span>
        ))}
      </div>
      <form className="row" onSubmit={addOne}><input className="input grow" value={v} onChange={(e) => setV(e.target.value)} placeholder="Ajouter…" aria-label={`Ajouter à ${title}`} /><button className="btn">+</button></form>
    </div>
  );
}

function ModuleSheet({ mod, onClose }) {
  const { add, update, remove, notify } = useStore();
  const [name, setName] = useState(mod?.data.name || '');
  const [unit, setUnit] = useState(mod?.data.unit || '');
  return (
    <Sheet title={mod ? 'Modifier le module' : 'Créer un module'} onClose={onClose}>
      <form className="col" style={{ gap: 12 }} onSubmit={async (e) => { e.preventDefault(); if (!name.trim()) return notify('Donnez un nom', 'err'); const d = { name: name.trim(), unit: unit.trim() }; if (mod) await update(mod.id, d); else await add('module', d); onClose(); }}>
        <Field label="Nom du suivi"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Sommeil, Lecture, Eau bue" autoFocus /></Field>
        <Field label="Unité"><input className="input" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Ex. heures, pages, verres" /></Field>
        <button className="btn primary block">Enregistrer</button>
        {mod && <button type="button" className="btn danger block" onClick={async () => { if (await confirmDelete('ce module')) { await remove(mod.id); onClose(); } }}>Supprimer le module</button>}
      </form>
    </Sheet>
  );
}

const csvCell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && typeof v !== 'number') s = "'" + s; return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Personnaliser() {
  const { settings, saveSettings, byKind, items, importItems, isDemo, notify } = useStore();
  const [sheet, setSheet] = useState(null);
  const fileRef = useRef();
  const m = settings.modules;
  const mods = byKind('module');

  const exportCsv = () => {
    const rows = [['Date', 'Type', 'Catégorie', 'Compte', 'Montant', 'Note']];
    byKind('op').sort((a, b) => new Date(a.data.date) - new Date(b.data.date)).forEach((o) => rows.push([new Date(o.data.date).toLocaleString('fr-FR'), o.data.type === 'in' ? 'Entrée' : 'Sortie', o.data.category, o.data.account, o.data.amount, o.data.note]));
    download(`tersa-finances-${dayKey()}.csv`, '﻿' + rows.map((r) => r.map(csvCell).join(';')).join('\n'), 'text/csv;charset=utf-8');
  };
  const exportJson = () => download(`tersa-sauvegarde-${dayKey()}.json`, JSON.stringify({ app: 'tersa', version: 1, items: items.map(({ kind, data, created_at }) => ({ kind, data, created_at })) }, null, 1), 'application/json');
  const importJson = async (file) => {
    try {
      const j = JSON.parse(await file.text());
      if (!Array.isArray(j.items)) throw new Error();
      if (await askConfirm(`Importer ${j.items.length} éléments dans ce portail ?`, 'Importer', false)) await importItems(j.items);
    } catch { notify('Fichier non reconnu', 'err'); }
  };

  return (
    <main className="screen">
      <Header title="Personnaliser Tersa" back="#/portail" />

      <div className="card" style={{ padding: '6px 14px' }}>
        <p className="label-up" style={{ padding: '8px 0 2px' }}>Modules affichés</p>
        {MODS.map(([k, l]) => (
          <div key={k} className="list-line" style={{ minHeight: 46 }}><span className="grow strong" style={{ fontSize: 14 }}>{l}</span><Toggle on={m[k]} label={`${m[k] ? 'Masquer' : 'Afficher'} ${l}`} onChange={(v) => saveSettings({ modules: { ...m, [k]: v } })} /></div>
        ))}
        {mods.map((x) => (
          <div key={x.id} className="list-line" style={{ minHeight: 46 }}><span className="grow strong" style={{ fontSize: 14 }}>{x.data.name} <span className="small muted">({x.data.unit || 'sans unité'})</span></span><button className="link" onClick={() => setSheet({ mod: x })}>Modifier</button></div>
        ))}
        <button className="link" style={{ padding: '10px 0', fontSize: 14 }} onClick={() => setSheet({})}>+ Créer un module (ex. Sommeil, Lecture)</button>
      </div>

      <ListEditor title="Catégories de dépenses" list={settings.categoriesOut} onChange={(v) => saveSettings({ categoriesOut: v })} />
      <ListEditor title="Sources d'entrées" list={settings.categoriesIn} onChange={(v) => saveSettings({ categoriesIn: v })} />
      <ListEditor title="Types de sport" list={settings.sportTypes} onChange={(v) => saveSettings({ sportTypes: v })} />
      <ListEditor title="Matières d'étude" list={settings.subjects} onChange={(v) => saveSettings({ subjects: v })} />

      <div className="card col" style={{ gap: 12 }}>
        <p className="label-up">Objectifs et réglages</p>
        <div className="grid2">
          <Field label="Heures d'étude / semaine"><input className="input" inputMode="numeric" value={settings.studyGoalHours} onChange={(e) => saveSettings({ studyGoalHours: Number(e.target.value) || 0 })} /></Field>
          <Field label="Séances de sport / semaine"><input className="input" inputMode="numeric" value={settings.workoutGoal} onChange={(e) => saveSettings({ workoutGoal: Number(e.target.value) || 0 })} /></Field>
        </div>
        <Field label="Devise affichée"><input className="input" value={settings.currency} onChange={(e) => saveSettings({ currency: e.target.value })} /></Field>
        <div className="col" style={{ gap: 6 }}><span className="strong" style={{ fontSize: 14 }}>Apparence</span>
          <div className="seg">{[['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, l]) => <button key={k} className={(settings.theme || 'auto') === k ? 'on' : ''} aria-pressed={(settings.theme || 'auto') === k} onClick={() => saveSettings({ theme: k })}>{l}</button>)}</div>
        </div>
        <div className="row between"><span className="strong" style={{ fontSize: 14 }}>Couleur</span>
          <div className="row" style={{ gap: 10 }}>{ACCENTS.map((c) => <button key={c} className={'swatch' + (settings.accent === c ? ' on' : '')} style={{ background: c, color: c }} aria-label={`Couleur ${c}`} aria-pressed={settings.accent === c} onClick={() => saveSettings({ accent: c })} />)}</div>
        </div>
        <a href="#/prieres" className="row between" style={{ textDecoration: 'none', color: 'inherit', fontSize: 14 }}><span className="strong">Mes moments de prière</span><span className="muted">{byKind('prayerSlot').length} ›</span></a>
      </div>

      <div className="card col" style={{ gap: 10 }}>
        <p className="label-up">Mes données</p>
        <button className="btn" onClick={exportCsv}><Icon name="download" size={18} />Exporter mes finances (Excel / CSV)</button>
        <button className="btn" onClick={exportJson}><Icon name="download" size={18} />Sauvegarde complète (fichier)</button>
        <button className="btn" onClick={() => fileRef.current.click()}><Icon name="upload" size={18} />Importer une sauvegarde</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { if (e.target.files[0]) importJson(e.target.files[0]); e.target.value = ''; }} />
        {isDemo && <p className="xs muted">En mode démo, faites une sauvegarde complète avant de passer à la version en ligne : vous pourrez l'importer dans votre portail.</p>}
      </div>

      {sheet && <ModuleSheet mod={sheet.mod} onClose={() => setSheet(null)} />}
    </main>
  );
}
