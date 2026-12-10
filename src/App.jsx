import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useStore } from './lib/store.jsx';
import { allUpcoming, fireDue } from './lib/reminders.js';
import { ring, unlockAudio } from './lib/alarm.js';
import { syncQueue } from './lib/push.js';
import Icon from './components/Icon.jsx';
import AddSheet from './components/AddSheet.jsx';
import Home from './screens/Home.jsx';
import Finances from './screens/Finances.jsx';
import Epargne from './screens/Epargne.jsx';
import Activites from './screens/Activites.jsx';
import Prieres from './screens/Prieres.jsx';
import Journal from './screens/Journal.jsx';
import Portail from './screens/Portail.jsx';
import Personnaliser from './screens/Personnaliser.jsx';
import Admin from './screens/Admin.jsx';
import Todo from './screens/Todo.jsx';
import Stats from './screens/Stats.jsx';
import Factures from './screens/Factures.jsx';
import Dettes from './screens/Dettes.jsx';
import Carnet from './screens/Carnet.jsx';
import Auth, { Pending } from './screens/Auth.jsx';

const UICtx = createContext(null);
export const useUI = () => useContext(UICtx);

function useRoute() {
  const get = () => (location.hash.replace(/^#\/?/, '') || 'accueil').split('?')[0];
  const [r, setR] = useState(get);
  useEffect(() => {
    const on = () => { setR(get()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return r;
}

const NAV = [
  ['accueil', 'Accueil', 'home'],
  ['finances', 'Finances', 'wallet'],
  ['+', '', 'plus'],
  ['activites', 'Activités', 'activity'],
  ['prieres', 'Rappels', 'clock']
];

export default function App() {
  const { isDemo, ready, session, profile, settings, items, toast, notify } = useStore();
  const route = useRoute();
  const [sheet, setSheet] = useState(null);
  const openAdd = useCallback((type, item, preset) => setSheet({ type, item, preset }), []);

  // Couleur choisie par l'utilisateur
  useEffect(() => {
    const r = document.documentElement.style;
    r.setProperty('--accent', settings.accent);
    r.setProperty('--accent-soft', `color-mix(in srgb, ${settings.accent} var(--soft-pct), var(--soft-base))`);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', settings.accent);
  }, [settings.accent]);

  // Les navigateurs n'autorisent le son qu'après un premier toucher
  useEffect(() => { const u = () => unlockAudio(); window.addEventListener('pointerdown', u, { once: true }); return () => window.removeEventListener('pointerdown', u); }, []);

  // Thème clair / sombre / automatique (suit le téléphone)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { document.documentElement.dataset.theme = settings.theme === 'dark' || (settings.theme !== 'light' && mq.matches) ? 'dark' : 'light'; };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);

  // Vérifie les rappels chaque minute pendant que Tersa est ouvert
  const remItems = useMemo(() => items.filter((x) => ['reminder', 'prayerSlot', 'todo', 'bill', 'debt'].includes(x.kind)), [items]);
  useEffect(() => {
    if (!ready) return;
    const tick = async () => {
      const bk = (k) => remItems.filter((x) => x.kind === k);
      const due = await fireDue(allUpcoming(settings, bk, new Date(), 2));
      if (due.length && document.visibilityState === 'visible') { notify(`Rappel : ${due[0].title}`); if (settings.ringInApp !== false) ring(); }
    };
    tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, [ready, settings, remItems, notify]);

  // Le serveur reçoit les rappels des 14 prochains jours (envoi même application fermée)
  useEffect(() => {
    if (!ready || isDemo || !session) return;
    const run = () => { const bk = (k) => remItems.filter((x) => x.kind === k); syncQueue(settings, bk).catch(() => {}); };
    const t = setTimeout(run, 300);
    // quand on quitte l'appli ou verrouille le téléphone : envoi immédiat
    const onHide = () => { if (document.visibilityState === 'hidden') run(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', run);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', run); };
  }, [ready, isDemo, session, settings, remItems]);


  if (!isDemo && !ready) return <div className="app"><p className="empty" style={{ paddingTop: 120 }}>Chargement…</p></div>;
  if (!isDemo && !session) return <div className="app"><Auth />{toast && <div className={'toast ' + toast.kind}>{toast.msg}</div>}</div>;
  if (!isDemo && (!profile || !profile.active || profile.disabled)) return <div className="app"><Pending />{toast && <div className={'toast ' + toast.kind}>{toast.msg}</div>}</div>;

  const m = settings.modules;
  let Screen;
  switch (route.split('/')[0]) {
    case 'finances': Screen = Finances; break;
    case 'epargne': Screen = Epargne; break;
    case 'activites': Screen = Activites; break;
    case 'prieres': Screen = Prieres; break;
    case 'journal': Screen = Journal; break;
    case 'portail': Screen = Portail; break;
    case 'personnaliser': Screen = Personnaliser; break;
    case 'admin': Screen = Admin; break;
    case 'afaire': Screen = Todo; break;
    case 'stats': Screen = Stats; break;
    case 'factures': Screen = Factures; break;
    case 'dettes': Screen = Dettes; break;
    case 'carnet': Screen = Carnet; break;
    default: Screen = Home;
  }
  const active = route.split('/')[0];
  const navKey = ['epargne', 'factures', 'dettes'].includes(active) ? 'finances' : NAV.some(([n]) => n === active) ? active : ['journal', 'portail', 'personnaliser', 'admin', 'afaire', 'stats', 'carnet'].includes(active) ? '' : 'accueil';
  const defaultType = m.finances ? 'out' : m.sport ? 'workout' : m.etudes ? 'study' : m.travail ? 'work' : 'reminder';

  return (
    <UICtx.Provider value={{ openAdd, route }}>
      <div className="app">
        <Screen />
        <nav className="nav" aria-label="Navigation principale">
          {NAV.filter(([k]) => k !== 'finances' || m.finances || m.epargne).map(([k, l, ic]) => k === '+'
            ? <a key={k} href="#" className="fab" aria-label="Ajouter" onClick={(e) => { e.preventDefault(); openAdd(defaultType); }}><Icon name="plus" size={26} stroke={2.5} /></a>
            : <a key={k} href={'#/' + k} className={navKey === k ? 'on' : ''} aria-current={navKey === k ? 'page' : undefined}><Icon name={ic} />{l}</a>)}
        </nav>
        {sheet && <AddSheet initialType={sheet.type || defaultType} item={sheet.item} preset={sheet.preset} onClose={() => setSheet(null)} />}
        {toast && <div className={'toast ' + toast.kind} role="status">{toast.msg}</div>}
      </div>
    </UICtx.Provider>
  );
}
