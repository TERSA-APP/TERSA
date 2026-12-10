import { askConfirm } from './confirm.jsx';
import { useEffect } from 'react';
import Icon from './Icon.jsx';

export function Toggle({ on, onChange, label }) {
  return <button type="button" className={'toggle' + (on ? ' on' : '')} role="switch" aria-checked={!!on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="grabber" />
        <div className="row between">
          <h2 className="h1" style={{ fontSize: 20 }}>{title}</h2>
          <button className="icon-btn" style={{ border: 'none', background: 'var(--bg)' }} aria-label="Fermer" onClick={onClose}><Icon name="close" size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Header({ title, back, right }) {
  return (
    <div className="row between">
      <div className="row">
        {back && <a href={back} className="icon-btn" aria-label="Retour" style={{ width: 40, height: 40, borderRadius: 12 }}><Icon name="back" size={18} stroke={2.4} /></a>}
        <h1 className="h1">{title}</h1>
      </div>
      {right}
    </div>
  );
}

export function Field({ label, children }) {
  return <label className="field">{label}{children}</label>;
}

export function Bar({ pct, color, thin }) {
  const w = Math.max(0, Math.min(100, pct || 0));
  return <div className={'bar' + (thin ? ' thin' : '')}><i style={{ width: w + '%', background: color }} /></div>;
}

export function Empty({ children }) { return <p className="empty">{children}</p>; }

export function confirmDelete(what = 'cet élément') { return askConfirm(`Supprimer ${what} ?`, 'Supprimer'); }
