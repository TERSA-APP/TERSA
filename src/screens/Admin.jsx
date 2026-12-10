import { useCallback, useEffect, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import Icon from '../components/Icon.jsx';
import { askConfirm } from '../components/confirm.jsx';
import { Header, Toggle, Field, Sheet, Empty } from '../components/ui.jsx';

const inviteLink = (code) => `${location.origin}${location.pathname}?invite=${encodeURIComponent(code)}`;
const fmtDate = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

function InviteSheet({ onCreate, onClose }) {
  const [label, setLabel] = useState('');
  const [code, setCode] = useState(null);
  const [busy, setBusy] = useState(false);
  const { notify } = useStore();
  const text = code && `Je t'invite sur Tersa. Crée ton portail avec ce code : ${code}\n${inviteLink(code)}`;
  const copy = async () => { try { await navigator.clipboard.writeText(text); notify('Invitation copiée'); } catch { notify('Copiez le code : ' + code); } };
  const share = async () => { if (navigator.share) { try { await navigator.share({ title: 'Invitation Tersa', text }); return; } catch { /* annulé */ } } copy(); };

  return (
    <Sheet title="Inviter une personne" onClose={onClose}>
      {!code ? (
        <form className="col" style={{ gap: 12 }} onSubmit={async (e) => { e.preventDefault(); setBusy(true); const c = await onCreate(label.trim()); setBusy(false); if (c) setCode(c); }}>
          <Field label="Nom de la personne"><input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex. Marie, mon frère…" autoFocus /></Field>
          <p className="small muted">Un code unique sera créé. Il est valable 7 jours et ne sert qu'une fois. La personne créera elle-même son portail, privé.</p>
          <button className="btn primary block" disabled={busy}>{busy ? 'Création…' : 'Créer le code'}</button>
        </form>
      ) : (
        <div className="col" style={{ gap: 12 }}>
          <div className="soft col" style={{ alignItems: 'center', gap: 6, padding: 18 }}>
            <p className="small muted">Code pour {label || 'la personne invitée'}</p>
            <p className="code" style={{ fontSize: 22 }}>{code}</p>
          </div>
          <div className="grid2">
            <button className="btn" onClick={copy}>Copier</button>
            <button className="btn primary" onClick={share}>Partager</button>
          </div>
          <p className="xs muted">Envoyez-le par WhatsApp, SMS ou e-mail. Le lien ouvre directement la création du portail.</p>
          <button className="btn block" onClick={onClose}>Terminé</button>
        </div>
      )}
    </Sheet>
  );
}

export default function Admin() {
  const { admin, notify, isDemo, profile } = useStore();
  const isAdmin = isDemo || profile?.role === 'admin';
  const [members, setMembers] = useState([]);
  const [invites, setInvites] = useState([]);
  const [max, setMax] = useState(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('all');
  const [inviting, setInviting] = useState(false);

  const load = useCallback(async () => {
    const [m, i, c] = await Promise.all([admin.members(), admin.invites(), admin.config()]);
    const err = m.error || i.error || c.error;
    if (err) return notify(err.message, 'err');
    setMembers(m.data || []); setInvites(i.data || []); setMax(c.data?.max_members ?? 0);
  }, [admin, notify]);
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  if (!isAdmin) {
    return <main className="screen"><Header title="Administration" back="#/portail" /><Empty>Cette partie est réservée à l'administrateur de Tersa.</Empty></main>;
  }

  const activeN = members.filter((x) => x.active && !x.disabled).length;
  const offN = members.filter((x) => x.disabled).length;
  const used = activeN + invites.length;
  const full = max !== null && used >= max;
  const run = async (p, ok) => { setBusy(true); const { error } = await p; setBusy(false); if (error) { notify(error.message, 'err'); return false; } if (ok) notify(ok); await load(); return true; };
  const shown = members.filter((x) => filter === 'all' || (filter === 'on' ? x.active && !x.disabled : x.disabled || !x.active));
  const nameOf = (p) => p.display_name || p.email || 'Sans nom';

  return (
    <main className="screen">
      <Header title="Administration" back="#/portail" />
      <p className="small muted" style={{ marginTop: -6 }}>Visible uniquement par vous. Vous gérez qui peut utiliser Tersa ; vous ne voyez jamais les données des autres portails.</p>
      {isDemo && <p className="banner">Démo : les invitations sont simulées sur cet appareil. Avec la sauvegarde en ligne, ce seront de vraies personnes.</p>}

      <div className="grid3">
        <div className="card tight"><p className="small muted">Actives</p><p className="strong acc" style={{ fontSize: 20 }}>{activeN}</p></div>
        <div className="card tight"><p className="small muted">En attente</p><p className="strong" style={{ fontSize: 20 }}>{invites.length}</p></div>
        <div className="card tight"><p className="small muted">Désactivées</p><p className="strong out" style={{ fontSize: 20 }}>{offN}</p></div>
      </div>

      <div className="card col" style={{ gap: 10 }}>
        <div className="row between">
          <div><p className="strong" style={{ fontSize: 15 }}>Personnes autorisées</p><p className="small muted">{max === null ? '…' : `${used} place${used > 1 ? 's' : ''} utilisée${used > 1 ? 's' : ''} sur ${max}`}</p></div>
          <div className="row">
            <button className="icon-btn" style={{ width: 40, height: 40, borderRadius: 10, fontSize: 18, fontWeight: 700 }} aria-label="Diminuer le nombre de places" disabled={busy || !max} onClick={() => run(admin.setMax(max - 1))}>−</button>
            <span style={{ fontSize: 18, fontWeight: 800, minWidth: 24, textAlign: 'center' }}>{max ?? '…'}</span>
            <button className="icon-btn" style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--accent)', borderColor: 'var(--accent)', color: '#fff', fontSize: 18, fontWeight: 700 }} aria-label="Augmenter le nombre de places" disabled={busy || max >= 100} onClick={() => run(admin.setMax(max + 1))}>+</button>
          </div>
        </div>
        <div className="bar"><i style={{ width: max ? Math.min(100, (used / max) * 100) + '%' : '0%' }} /></div>
      </div>

      {full ? <p className="btn" style={{ background: 'var(--out-soft)', color: 'var(--out)', border: 'none' }}>Limite atteinte : ajoutez des places</p>
        : <button className="btn primary" style={{ height: 52 }} disabled={busy || max === null} onClick={() => setInviting(true)}>+ Inviter une personne</button>}

      <section className="col">
        <div className="row between">
          <h2 className="h2">Personnes</h2>
          <div className="row" style={{ gap: 4 }}>
            {[['all', 'Toutes'], ['on', 'Actives'], ['off', 'Désactivées']].map(([k, l]) => <button key={k} className={'chip' + (filter === k ? ' on' : '')} style={{ height: 32, padding: '0 10px', fontSize: 12 }} onClick={() => setFilter(k)}>{l}</button>)}
          </div>
        </div>
        {shown.length ? shown.map((p) => {
          const on = p.active && !p.disabled;
          return (
            <div key={p.id} className="card row" style={{ padding: '10px 12px', opacity: on ? 1 : 0.8 }}>
              <span style={{ width: 40, height: 40, borderRadius: 12, background: on ? '#EEF3FF' : 'var(--out-soft)', color: on ? 'var(--accent)' : 'var(--out)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, flexShrink: 0 }}>{nameOf(p)[0].toUpperCase()}</span>
              <div className="grow">
                <p className="strong" style={{ fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nameOf(p)}</p>
                <p className="small" style={{ fontWeight: 600, color: on ? 'var(--in)' : 'var(--out)' }}>{p.disabled ? 'Accès désactivé' : p.active ? `Active · depuis le ${fmtDate(p.created_at)}` : 'Inscrite sans code'}</p>
              </div>
              <Toggle on={on} label={`${on ? 'Désactiver' : 'Activer'} l'accès de ${nameOf(p)}`} onChange={(v) => run(admin.setDisabled(p.id, !v), v ? 'Accès activé' : 'Accès désactivé')} />
              <button className="icon-btn" style={{ width: 40, height: 40, borderRadius: 10, color: 'var(--out)', borderColor: '#F6C9B3' }} aria-label={`Supprimer ${nameOf(p)}`}
                onClick={async () => { if (await askConfirm(`Supprimer définitivement ${nameOf(p)} et toutes ses données ? Cette action est irréversible.`, 'Supprimer')) run(admin.deleteMember(p.id), 'Personne supprimée'); }}>
                <Icon name="trash" size={18} />
              </button>
            </div>
          );
        }) : <Empty>{members.length ? 'Personne dans ce filtre.' : "Personne pour l'instant. Invitez quelqu'un avec le bouton ci-dessus."}</Empty>}
      </section>

      {invites.length > 0 && (
        <section className="col">
          <h2 className="h2">Invitations en attente</h2>
          {invites.map((i) => (
            <div key={i.code} className="card col" style={{ gap: 8, padding: '12px 14px' }}>
              <div className="row between"><span className="strong" style={{ fontSize: 14 }}>{i.label || 'Sans nom'}</span><span className="small muted">jusqu'au {fmtDate(i.expires_at)}</span></div>
              <span className="code">{i.code}</span>
              <div className="grid2">
                <button className="btn sm primary" onClick={async () => { const t = `Je t'invite sur Tersa. Crée ton portail avec ce code : ${i.code}\n${inviteLink(i.code)}`; if (navigator.share) { try { await navigator.share({ title: 'Invitation Tersa', text: t }); return; } catch { /* annulé */ } } try { await navigator.clipboard.writeText(t); notify('Invitation copiée'); } catch { notify(i.code); } }}>Partager</button>
                <button className="btn sm danger" onClick={async () => { if (await askConfirm(`Annuler l'invitation de ${i.label || 'cette personne'} ?`, 'Oui, annuler')) run(admin.revokeInvite(i.code), 'Invitation annulée'); }}>Annuler</button>
              </div>
              {isDemo && <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => run(admin.simulateJoin(i.code), 'Inscription simulée')}>Démo : simuler son inscription</button>}
            </div>
          ))}
        </section>
      )}

      {inviting && <InviteSheet onClose={() => { setInviting(false); load(); }} onCreate={async (label) => { const { data, error } = await admin.createInvite(label); if (error) { notify(error.message, 'err'); return null; } return data; }} />}
    </main>
  );
}
