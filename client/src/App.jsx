import { useEffect } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useParams } from 'react-router';
import { MODES, PAGES, TABS } from './content.js';
import Figure from './Figure.jsx';
import Icon from './Icon.jsx';
import Logo from './Logo.jsx';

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

function Layout({ tab, title, children }) {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = `${title} · Trikalay`;
    window.scrollTo(0, 0);
  }, [pathname, title]);
  return (
    <div className={`app t-${tab}`}>
      <header className="top">
        <div className="bar">
          <Link to="/" className="logo"><Logo /></Link>
          <MainNav className="topnav" />
        </div>
        {PAGES[tab] && (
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
      <main className={PAGES[tab] ? 'has-modes' : ''}>{children}</main>
      <MainNav className="bottomnav" icons />
    </div>
  );
}

function Stage({ tab, sa, tag, heading, text, soon }) {
  return (
    <div className="stage">
      <section className="hero">
        {sa && <p className="sa" lang="sa">{sa}</p>}
        <p className="tag">{tag}</p>
        <h1>{heading}</h1>
        <p className="sub">{text}</p>
      </section>
      <p className="soon">{soon}</p>
      <Figure key={tab} name={tab} />
    </div>
  );
}

function PracticePage() {
  const { tab, mode } = useParams();
  const t = TABS.find((x) => x.id === tab);
  if (!t) return <Navigate to="/" replace />;
  const m = MODES.find((x) => x.id === mode);
  if (!m) return <Navigate to={`/${tab}/follow`} replace />;
  const [heading, text] = PAGES[tab][mode];
  return (
    <Layout tab={tab} title={t.name}>
      <Stage tab={tab} sa={t.sa} tag={`${t.name} · ${m.name}`} heading={heading} text={text} soon="This page is being built and will open here soon." />
    </Layout>
  );
}

function YouPage() {
  return (
    <Layout tab="you" title="You">
      <Stage tab="you" tag="You" heading="Your sadhana, in one place" text="Your Tri Tracker, your Why, your streak journal and your account." soon="Accounts are being built. Signing in will open here soon." />
    </Layout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/you" element={<YouPage />} />
      <Route path="/:tab/:mode?" element={<PracticePage />} />
      <Route path="*" element={<Navigate to="/yog/follow" replace />} />
    </Routes>
  );
}
