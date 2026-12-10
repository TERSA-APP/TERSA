import { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { Field } from '../components/ui.jsx';

const inviteFromUrl = () => new URLSearchParams(location.search).get('invite') || '';

export default function Auth() {
  const { auth, notify } = useStore();
  const [mode, setMode] = useState(inviteFromUrl() ? 'signup' : 'login');
  const [f, setF] = useState({ email: '', password: '', name: '', invite: inviteFromUrl() });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'login') {
        const { error } = await auth.signIn(f.email.trim(), f.password);
        if (error) notify(error.message === 'Invalid login credentials' ? 'E-mail ou mot de passe incorrect' : error.message, 'err');
      } else if (mode === 'signup') {
        if (f.password.length < 8) return notify('Mot de passe : 8 caractères minimum', 'err');
        if (f.invite.trim()) {
          const { data: ok } = await auth.checkInvite(f.invite.trim());
          if (!ok) return notify("Code d'invitation invalide ou expiré", 'err');
        }
        const { data, error } = await auth.signUp(f.email.trim(), f.password, f.name.trim(), f.invite.trim());
        if (error) return notify(/database error|CODE_INVITATION/i.test(error.message) ? "Un code d'invitation valide est nécessaire pour créer un portail" : error.message, 'err');
        if (!data.session) setSent('Un e-mail de confirmation vous a été envoyé. Ouvrez-le pour activer votre portail, puis connectez-vous.');
        if (inviteFromUrl()) history.replaceState(null, '', location.pathname + location.hash);
      } else {
        const { error } = await auth.resetPassword(f.email.trim());
        if (error) return notify(error.message, 'err');
        setSent('Un lien pour choisir un nouveau mot de passe vous a été envoyé par e-mail.');
      }
    } finally { setBusy(false); }
  }

  return (
    <>
      <div className="auth-top">
        <div className="row"><span style={{ width: 40, height: 40, borderRadius: 12, background: '#fff', color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Plus Jakarta Sans'", fontSize: 22, fontWeight: 800 }}>T</span><span style={{ fontFamily: "'Plus Jakarta Sans'", fontSize: 26, fontWeight: 800 }}>Tersa</span></div>
        <h1 className="h1" style={{ fontSize: 26, color: '#fff' }}>{mode === 'signup' ? 'Créez votre portail' : mode === 'reset' ? 'Mot de passe oublié' : 'Bon retour !'}</h1>
        <p style={{ fontSize: 14, lineHeight: 1.45, color: '#DBE6FF' }}>{mode === 'signup' ? "Votre espace sera à vous seul : personne d'autre ne verra vos données." : 'Votre suivi quotidien : finances, épargne, sport, études, prières et travail.'}</p>
      </div>
      <div className="screen no-nav" style={{ paddingTop: 22 }}>
        {sent ? (
          <div className="col" style={{ gap: 14 }}>
            <p className="soft" style={{ fontSize: 14, lineHeight: 1.5 }}>{sent}</p>
            <button className="btn primary" onClick={() => { setSent(''); setMode('login'); }}>Aller à la connexion</button>
          </div>
        ) : (
          <form className="col" style={{ gap: 12 }} onSubmit={submit}>
            {mode === 'signup' && (
              <>
                <Field label="Code d'invitation"><input className="input code" style={{ fontSize: 15 }} value={f.invite} onChange={set('invite')} placeholder="TERSA-XXXX-XX" autoCapitalize="characters" /></Field>
                <p className="xs muted" style={{ marginTop: -6 }}>Laissez vide uniquement si vous êtes la personne qui installe Tersa (premier compte = administrateur).</p>
                <Field label="Votre prénom"><input className="input" value={f.name} onChange={set('name')} autoComplete="given-name" /></Field>
              </>
            )}
            <Field label="E-mail"><input className="input" type="email" required value={f.email} onChange={set('email')} autoComplete="email" placeholder="exemple@mail.com" /></Field>
            {mode !== 'reset' && <Field label="Mot de passe"><input className="input" type="password" required value={f.password} onChange={set('password')} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder={mode === 'signup' ? '8 caractères minimum' : ''} /></Field>}
            <button className="btn primary block" style={{ height: 54, fontSize: 16 }} disabled={busy}>{busy ? 'Patientez…' : mode === 'signup' ? 'Créer mon portail' : mode === 'reset' ? 'Recevoir le lien' : 'Se connecter'}</button>
            {mode === 'login' && <button type="button" className="link" onClick={() => setMode('reset')}>Mot de passe oublié ?</button>}
            <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>{mode === 'login' ? "J'ai un code d'invitation · Créer mon portail" : "J'ai déjà un compte · Se connecter"}</button>
          </form>
        )}
      </div>
    </>
  );
}

export function Pending() {
  const { profile, auth, notify } = useStore();
  const [code, setCode] = useState(inviteFromUrl());
  const disabled = profile?.disabled;
  return (
    <div className="screen no-nav" style={{ paddingTop: 60 }}>
      <h1 className="h1">{disabled ? 'Accès désactivé' : 'Portail pas encore actif'}</h1>
      <p className="muted" style={{ lineHeight: 1.5 }}>{disabled ? "L'administrateur de Tersa a désactivé votre accès. Vos données sont conservées. Contactez-le pour le réactiver." : "Entrez le code d'invitation reçu de l'administrateur pour activer votre portail."}</p>
      {!disabled && (
        <form className="col" style={{ gap: 10 }} onSubmit={async (e) => { e.preventDefault(); const { error } = await auth.redeem(code); if (error) notify(error.message, 'err'); else notify('Portail activé'); }}>
          <input className="input code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="TERSA-XXXX-XX" aria-label="Code d'invitation" />
          <button className="btn primary">Activer mon portail</button>
        </form>
      )}
      <button className="btn" onClick={() => auth.reload()}>Actualiser</button>
      <button className="btn danger" onClick={() => auth.signOut()}>Se déconnecter</button>
    </div>
  );
}
