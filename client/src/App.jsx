import { Suspense, lazy, useEffect } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useParams } from 'react-router';
import { MODES, TABS } from './content.js';
import Icon from './Icon.jsx';
import Logo from './Logo.jsx';
import Home from './home/Home.jsx';
import { draft } from './lib/sankalp.js';
import { startSession, useSession } from './lib/session.js';
import { usePlayer } from './lib/player.js';
import Bringing from './ui/Bringing.jsx';
import PlayerBar from './ui/PlayerBar.jsx';
import Upgrade from './ui/Samayan.jsx';
import { useAdminMode } from './lib/admin.js';
import { useGet } from './lib/library.js';
import { holdsBefore, renewParts } from './yog/sequences.js';
import { Toasts, Waiting } from './ui/bits.jsx';

// These pages come after the first one is on the screen, one by one, so opening them later never waits for the internet.
const pages = [];
const page = (get) => {
  pages.push(get);
  return lazy(get);
};
async function fetchPages() {
  for (const get of pages) {
    while (window.location.pathname.startsWith('/sit/')) await new Promise((go) => setTimeout(go, 5000)); // a sitting needs the internet for itself
    await get().catch(() => {}); // a page that failed is asked for again when it is opened
  }
}

// Each tab's pages come in their own small files, so the first screen opens sooner on slow internet.
const part = (get, name) => page(() => get().then((m) => ({ default: m[name] })));
const GyanAbhyas = part(() => import('./gyan/Gyan.jsx'), 'GyanAbhyas');
const GyanCustomise = part(() => import('./gyan/Gyan.jsx'), 'GyanCustomise');
const GyanBrowse = page(() => import('./gyan/Browse.jsx'));
const GyanItem = page(() => import('./gyan/Item.jsx'));
const YogAbhyas = page(() => import('./yog/Abhyas.jsx'));
const YogBrowse = part(() => import('./yog/Browse.jsx'), 'YogBrowse');
const YogItem = part(() => import('./yog/Browse.jsx'), 'YogItem');
const CharyaAbhyas = part(() => import('./charya/Charya.jsx'), 'CharyaAbhyas');
const CharyaCustomise = part(() => import('./charya/Charya.jsx'), 'CharyaCustomise');
const CharyaBrowse = part(() => import('./charya/Browse.jsx'), 'CharyaBrowse');
const CharyaItem = part(() => import('./charya/Browse.jsx'), 'CharyaItem');
const Sankalp = page(() => import('./sankalp/Sankalp.jsx'));
const Track = page(() => import('./track/Track.jsx'));
const YogCustomise = page(() => import('./yog/Customise.jsx'));
const Practice = page(() => import('./yog/Practice.jsx'));
const Sit = page(() => import('./yog/Sit.jsx'));
const You = page(() => import('./account/You.jsx')); // brings Firebase, so it loads only when needed
const Gate = page(() => import('./ui/Gate.jsx'));
const AdminBrowse = lazy(() => import('./admin/Browse.jsx')); // only for admins, so nobody else loads it
const Admin = lazy(() => import('./admin/Admin.jsx'));
const Listen = lazy(() => import('./listen/Listen.jsx')); // a sound check, reached only by its address
const Smooth = lazy(() => import('./listen/Smooth.jsx')); // the same for the moving figures

const MAIN = [...TABS, { id: 'you', name: 'You' }];

function MainNav({ className, icons }) {
  return (
    <nav className={className} aria-label="Main">
      {MAIN.map((t) => (
        <NavLink key={t.id} to={`/${t.id}`} className={`t-${t.id}`}>
          {icons && <Icon name={t.id} />}
          {t.name}
        </NavLink>
      ))}
    </nav>
  );
}

function Layout({ tab, title, modes, children }) {
  const { pathname } = useLocation();
  const { item } = usePlayer();
  const { saving, problem, auth, plan, ready } = useSession();
  const old = ready && holdsBefore(plan);
  const { data: library } = useGet(old && '/library');
  useEffect(() => void (old && library && renewParts(library.items)), [old, library]);
  const admin = useAdminMode();
  const drafted = !pathname.startsWith('/sankalp') && draft.get();
  useEffect(() => {
    document.title = tab === 'home' ? 'Trikalay · Gyan, Yog, Charya' : `${title} · Trikalay`;
    window.scrollTo(0, 0);
  }, [pathname, title, tab]);
  return (
    <div className={`app t-${tab}${item ? ' has-player' : ''}`}>
      <header className="top">
        <div className="bar">
          <Link to="/" className="logo"><Logo /></Link>
          <MainNav className="topnav" />
          {admin && <Link to="/you#admin" className="mode-on">Admin mode</Link>}
        </div>
        {modes && (
          <nav className="modes" aria-label={title}>
            {MODES.map((m) => (
              <NavLink key={m.id} to={`/${tab}/${m.id}`}>
                <span>{m.name}</span>
                <small>{m.about}</small>
              </NavLink>
            ))}
          </nav>
        )}
      </header>
      <main className={modes ? 'has-modes' : ''}>
        {saving === 'offline' && <p className="strip" role="status">No connection. Your changes are kept on this device and will be saved when it returns.</p>}
        {drafted && <p className="strip">Your sankalp is waiting for you. <Link className="text" to={`/sankalp/${drafted.path}`}>Back to it</Link></p>}
        {auth === 'in' && problem && <p className="strip" role="alert">We can’t reach your saved sadhana right now, so what you see here is not yours yet.</p>}
        <Suspense fallback={<Waiting />}>{children}</Suspense>
      </main>
      <PlayerBar />
      <MainNav className="bottomnav" icons />
    </div>
  );
}

const PAGES = {
  gyan: { abhyas: GyanAbhyas, customise: GyanCustomise, browse: GyanBrowse, item: GyanItem },
  yog: { abhyas: YogAbhyas, customise: YogCustomise, browse: YogBrowse, item: YogItem },
  charya: { abhyas: CharyaAbhyas, customise: CharyaCustomise, browse: CharyaBrowse, item: CharyaItem },
};

function PathPage({ t }) {
  const { mode, id } = useParams();
  const tab = t.id;
  const { auth, ready, problem, plan } = useSession();
  const admin = useAdminMode();
  const { search } = useLocation();
  if (mode === 'follow') return <Navigate to={`/${tab}/abhyas`} replace />;
  if (!MODES.some((m) => m.id === mode)) {
    // Someone with a sadhana lands on today. Everyone else lands where there is something to find.
    if (auth === 'starting' || (auth === 'in' && !ready && !problem)) return <Layout tab={tab} title={t.name} modes><Waiting /></Layout>;
    return <Navigate to={`/${tab}/${plan[tab].length ? 'abhyas' : 'browse'}`} replace />;
  }
  if (id && mode !== 'browse' && !(tab === 'yog' && mode === 'customise')) return <Navigate to={`/${tab}/${mode}`} replace />;
  // Someone choosing for their own practice sees Browse as everyone does, also in admin mode.
  const change = admin && mode === 'browse' && !id && !new URLSearchParams(search).has('for');
  const Page = change ? AdminBrowse : mode === 'track' ? Track : id ? (mode === 'browse' ? PAGES[tab].item : Practice) : PAGES[tab][mode];
  return (
    <Layout tab={tab} title={t.name} modes>
      <Page key={id || mode} tab={tab} id={id} />
    </Layout>
  );
}

export default function App() {
  useEffect(startSession, []);
  useEffect(() => {
    const t = setTimeout(fetchPages, 2500);
    return () => clearTimeout(t);
  }, []);
  const { gate, upgrade } = useSession();
  return (
    <>
      <Routes>
        <Route path="/" element={<Layout tab="home" title="Trikalay"><Home /></Layout>} />
        <Route path="/you" element={<Layout tab="you" title="You"><You /></Layout>} />
        <Route path="/admin/*" element={<Layout tab="you" title="Admin"><Admin /></Layout>} />
        <Route path="/listen" element={<Suspense fallback={<Waiting />}><Listen /></Suspense>} />
        <Route path="/smooth" element={<Suspense fallback={<Waiting />}><Smooth /></Suspense>} />
        <Route path="/sit/:what" element={<Suspense fallback={<Waiting />}><Sit /></Suspense>} />
        {TABS.map((t) => <Route key={`s-${t.id}`} path={`/sankalp/${t.id}`} element={<Layout tab={t.id} title="Your sankalp"><Sankalp key={t.id} path={t.id} /></Layout>} />)}
        {TABS.map((t) => <Route key={t.id} path={`/${t.id}/:mode?/:id?`} element={<PathPage t={t} />} />)}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toasts><Bringing /></Toasts>
      {gate && <Suspense fallback={null}><Gate key={gate.why} /></Suspense>}
      {upgrade && <Upgrade />}
    </>
  );
}
