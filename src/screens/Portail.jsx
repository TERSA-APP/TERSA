import { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import Icon from '../components/Icon.jsx';
import { Field } from '../components/ui.jsx';
import { supabase } from '../lib/supabase.js';


function PasswordForm() {
  const { notify } = useStore();
  const [pw, setPw] = useState('');
  return (
    <form className="card col" style={{ gap: 10 }} onSubmit={async (e) => { e.preventDefault(); if (pw.length < 8) return notify('8 caractères minimum', 'err'); const { error } = await supabase.auth.updateUser({ password: pw }); if (error) notify(error.message, 'err'); else { notify('Mot de passe modifié'); setPw(''); } }}>
      <Field label="Nouveau mot de passe"><input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="8 caractères minimum" /></Field>
      <button className="btn sm">Changer le mot de passe</button>
    </form>
  );
}

export default function Portail() {
  const { isDemo, profile, session, settings, saveSettings, auth } = useStore();
  const isAdmin = isDemo || profile?.role === 'admin';
  const [name, setName] = useState(settings.name || profile?.display_name || '');
  const [showPw, setShowPw] = useState(location.hash.includes('pwd'));

  return (
    <main className="screen">
      <h1 className="h1">Accès et portails</h1>
      <div className="card row" style={{ padding: '12px 14px' }}>
        <span className="icon-btn dark" style={{ width: 46, height: 46 }}>MOI</span>
        <div className="grow"><p className="strong" style={{ fontSize: 15 }}>Mon portail</p><p className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{isDemo ? 'Mode démo' : `${isAdmin ? 'Administrateur · seul à pouvoir inviter' : 'Membre'} · ${session?.user.email}`}</p></div>
        <a href="#/personnaliser" className="btn sm" style={{ background: 'var(--accent-soft)', border: 'none', color: 'var(--accent-ink)' }}>Personnaliser</a>
      </div>

      <form className="row" onSubmit={(e) => { e.preventDefault(); saveSettings({ name: name.trim() }); if (!isDemo) supabase.from('profiles').update({ display_name: name.trim() }).eq('id', session.user.id).then(() => {}); }}>
        <input className="input grow" value={name} onChange={(e) => setName(e.target.value)} placeholder="Votre prénom" aria-label="Votre prénom" />
        <button className="btn">OK</button>
      </form>

      <div className="soft row" style={{ alignItems: 'flex-start' }}>
        <Icon name="lock" size={20} color="var(--accent-ink)" style={{ flexShrink: 0, marginTop: 1 }} />
        <p style={{ fontSize: 13, lineHeight: 1.4 }}>Chaque portail est <b>séparé et privé</b> : vous ne voyez pas les données des invités, et ils ne voient pas les vôtres.</p>
      </div>

      {isAdmin && (
        <a href="#/admin" className="card-navy" style={{ textDecoration: 'none', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
          <span style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(255,255,255,.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="lock" color="#fff" /></span>
          <span className="grow"><span className="strong" style={{ fontSize: 16, display: 'block' }}>Administration</span><span className="small" style={{ color: '#B9CCF5' }}>Inviter, activer, désactiver ou supprimer des personnes · visible par vous seul</span></span>
          <Icon name="right" color="#fff" />
        </a>
      )}
      {!isAdmin && <p className="small muted">Votre portail a été créé sur invitation. Seul l'administrateur peut gérer les accès.</p>}

      {!isDemo && (
        <>
          <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setShowPw((v) => !v)}>Changer mon mot de passe</button>
          {showPw && <PasswordForm />}
          <button className="btn danger" onClick={() => auth.signOut()}><Icon name="logout" size={18} />Se déconnecter</button>
        </>
      )}
    </main>
  );
}
