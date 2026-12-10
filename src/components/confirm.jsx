import { createRoot } from 'react-dom/client';

// Boîte de confirmation intégrée (remplace window.confirm, plus jolie sur téléphone)
export function askConfirm(message, okLabel = 'Confirmer', danger = true) {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = (v) => { root.unmount(); host.remove(); resolve(v); };
    root.render(
      <div className="overlay" style={{ alignItems: 'center', padding: 20 }} onMouseDown={(e) => { if (e.target === e.currentTarget) done(false); }}>
        <div className="sheet" role="alertdialog" aria-modal="true" aria-label={message} style={{ borderRadius: 24, maxWidth: 400 }}>
          <p className="strong" style={{ fontSize: 16, lineHeight: 1.4 }}>{message}</p>
          <div className="grid2">
            <button className="btn" onClick={() => done(false)}>Annuler</button>
            <button className={'btn ' + (danger ? 'primary' : 'primary')} style={danger ? { background: 'var(--out)', borderColor: 'var(--out)' } : undefined} autoFocus onClick={() => done(true)}>{okLabel}</button>
          </div>
        </div>
      </div>
    );
  });
}
