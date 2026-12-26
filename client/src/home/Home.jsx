import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { dayScore } from '../../../shared/track.js';
import { TABS } from '../content.js';
import { useLibrary } from '../lib/library.js';
import { glideLink } from '../lib/glide.js';
import { useSession, useToday } from '../lib/session.js';
import { stands } from '../sankalp/bits.jsx';
import Cover from '../ui/Cover.jsx';
import { chord } from './chord.js';
import DayRing from './DayRing.jsx';
import Tri from './Tri.jsx';

const PATHS = [
  {
    id: 'gyan', shape: 1, line: 'Know it', to: '/gyan/browse', act: 'Explore Gyan',
    text: 'Audio you can walk with, and short readings from the shastras in plain words. Take one line from each and carry it through the day.',
  },
  {
    id: 'yog', shape: 2, line: 'Practise it', to: '/yog/browse', act: 'Explore Yog',
    text: 'Pranayam, dhyan, visualisation, ritual and bhajan. Set your own breath ratio, close your eyes, and let the bells lead you from step to step.',
  },
  {
    id: 'charya', shape: 3, line: 'Live it', to: '/charya/browse', act: 'Explore Charya',
    text: 'Choose a few rules to live by. Mark how fully you kept each one, from slipped to fully. Honest is enough.',
  },
];

function Today() {
  const { plan } = useSession();
  const { day, key } = useToday();
  return (
    <nav className="home-today" aria-label="Today">
      {TABS.map((t) => {
        const s = dayScore(day, t.id);
        return (
          <Link key={t.id} to={`/${t.id}`} className={`t-${t.id}`} style={{ '--p': (s || 0) / 100 }}>
            <b>{t.name}</b>
            <span>{!plan[t.id].length ? 'Choose what to live' : s == null ? stands(plan, t.id, key) || 'Waiting for you' : `${s}% today`}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function Glimpse({ area }) {
  const { data } = useLibrary();
  const items = data?.items.filter((x) => x.area === area).slice(0, 3) || [];
  if (!items.length) return null;
  return (
    <ul className="glimpse">
      {items.map((x) => (
        <li key={x.id}>
          <Link to={`/${area}/browse/${x.id}`}>
            <Cover item={x} />
            <span><b>{x.title}</b><small>{x.rules ? `${x.rules} rules` : `${x.minutes} min${x.type === 'reading' ? ' read' : ''}`}</small></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  const s = useSession();
  const { day } = useToday();
  const inside = s.auth === 'in' && s.ready;
  const look = useRef({ shape: 0, hot: null, lit: [0.5, 0.5, 0.5], hold: false, apart: false, at: [], r: 1 });
  const [one, setOne] = useState(false);
  const story = useRef(null);

  // The figure follows the reading: between two parts of the story it is between two shapes.
  useEffect(() => {
    const parts = [...story.current.querySelectorAll('[data-shape]')];
    const read = () => {
      const mid = innerHeight / 2;
      const at = parts.map((p) => {
        const r = p.getBoundingClientRect();
        return { y: r.top + r.height / 2 - mid, shape: Number(p.dataset.shape) };
      });
      const next = at.findIndex((p) => p.y > 0);
      if (next === 0) look.current.shape = at[0].shape;
      else if (next < 0) look.current.shape = at.at(-1).shape;
      else {
        const a = at[next - 1];
        const b = at[next];
        look.current.shape = a.shape + (b.shape - a.shape) * (-a.y / (b.y - a.y));
      }
    };
    read();
    addEventListener('scroll', read, { passive: true });
    addEventListener('resize', read);
    return () => {
      removeEventListener('scroll', read);
      removeEventListener('resize', read);
    };
  }, []);
  // Signed in, each light is as bright as that path was lived today.
  look.current.lit = inside ? TABS.map((t) => (dayScore(day, t.id) || 0) / 100) : [0.5, 0.5, 0.5];

  const begin = () => {
    chord.wake();
    look.current.hold = true;
  };
  const end = () => (look.current.hold = false);
  const met = () => {
    chord.bell();
    navigator.vibrate?.(40);
    look.current.hold = false;
    setOne(true);
  };
  const part = () => {
    look.current.apart = true;
    setOne(false);
  };
  // Pressing the sky holds the lights together; a mouse passing near a light wakes it.
  const near = (e) => {
    const { at, r } = look.current;
    const g = at.findIndex(([x, y]) => Math.hypot(e.clientX - x, e.clientY - y) < r * 0.5);
    look.current.hot = g < 0 ? null : g;
  };
  const press = (e) => {
    if (e.target.closest('a, button') || e.button) return;
    near(e);
    if (!one) begin();
  };
  const words = (g) => ({ onPointerEnter: () => (look.current.hot = g), onPointerLeave: () => (look.current.hot = null) });

  return (
    <div className="home">
      <div className="story" ref={story} onClick={glideLink}>
        <div className="sky"><Tri look={look} onOne={met} /></div>

        <section
          className="scene first" data-shape="0"
          onPointerDown={press} onPointerUp={end} onPointerCancel={end} onPointerLeave={() => { end(); look.current.hot = null; }}
          onPointerMove={(e) => e.pointerType === 'mouse' && !e.target.closest('h1, a, button') && near(e)} onContextMenu={(e) => look.current.hold && e.preventDefault()}
        >
          <div>
            {inside ? (
              <>
                <h1>Welcome back, {s.user.name.split(' ')[0]}</h1>
                <Today />
              </>
            ) : (
              <>
                <h1 className="triad">
                  {TABS.map((t, g) => <a key={t.id} href={`#${t.id}`} className={`t-${t.id}${one ? ' on' : ''}`} {...words(g)}>{PATHS[g].line}.</a>)}
                </h1>
                <p className="sub" role="status">{one ? 'Knowing, practice and living were never three things. This is what Trika means.' : 'Trikalay is a home for daily sadhana. Three paths, a little of each, every day.'}</p>
              </>
            )}
            <div className="act">
              <Link className="btn main" to={inside ? '/yog' : '/sit/minute'}>{inside ? 'Open today’s Abhyas' : 'Breathe for one minute'}</Link>
              {one ? <button key="part" className="btn" onClick={part}>Let them be three</button> : (
                <button key="hold" className="btn hold" onPointerDown={begin} onPointerUp={end} onPointerLeave={end} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && begin()} onKeyUp={end}>
                  Hold to make them one
                </button>
              )}
            </div>
          </div>
        </section>

        {PATHS.map((p, i) => (
          <section key={p.id} id={p.id} className={`scene t-${p.id}`} data-shape={p.shape}>
            <div>
              <p className="sa" lang="sa">{TABS[i].sa}</p>
              <h2>{TABS[i].name}. {p.line}.</h2>
              <p className="sub">{p.text}</p>
              <Glimpse area={p.id} />
              <Link className="btn" to={p.to}>{p.act}</Link>
            </div>
          </section>
        ))}
      </div>

      <section className="why">
        <h2>Why Trikalay exists</h2>
        <div>
          <p>Most of us are not short of wisdom. We have saved the talks and underlined the books. Then evening comes, and the day went the way it always goes.</p>
          <p>The phone was in the hand before we chose to pick it up. The sharp word was out before we heard it. The practice was done quickly, to say it was done.</p>
          <p>Nobody else did this to us. That is the hard part, and it is also the good news, because it means the way out is in our hands too.</p>
          <p>The old teachers knew this well. They did not ask for belief. They gave something to understand, something to practise and something to live by, every day, for ordinary people with ordinary days. Trikalay puts those three in one place and helps you keep them.</p>
        </div>
      </section>

      <section className="day3">
        <h2>Your day has three parts. You decide where they begin.</h2>
        <DayRing />
      </section>

      <section className="better">
        <div>
          <h2>Better than yesterday</h2>
          <p className="sub">Write down where you slipped. Tomorrow it is waiting for you before the day begins, so you don’t fall in the same place twice. New mistakes are welcome.</p>
        </div>
        <ol>
          <li><span>Tuesday night</span><p>I skipped my sadhana and studies beacuse i woke up late , said its already late ,will start Fresh tommorow a hihgly dicipline life ,today last time. </p></li>
          <li><span>Wednesday morning</span><p>Yesterday I skipped your entire day just beacuse the starting was late , fell into for "All or Nothing" , Today if not all i do some if not some i do few if not few i do little even if not little i do tiny bit but no matter what i do it as much as i could do </p></li>
          <li><span>Wednesday night</span><p>Same distractions ,same problems but still did a lot more than "nothing" , satisfaction of doing something insetad of just procastinating</p></li>
        </ol>
      </section>

      <section className="two">
        <h2>Two people walk in here</h2>
        <div>
          <div>
            <h3>You are finding your own way</h3>
            <p>Everything open is open. Listen, read, sit and build your own sadhana. Sign in only when you want to keep it.</p>
          </div>
          <div>
            <h3>You have received diksha</h3>
            <p>Private sadhana stays private. Ask once, and what was given to you opens after an admin confirms you.</p>
            <Link className="text" to="/you">Ask to open private sadhana</Link>
          </div>
        </div>
      </section>

      <section className="last">
        <p className="sa" lang="sa">अभ्यास</p>
        <h2>Start small enough that you will keep it</h2>
        <Link className="btn main" to={inside ? '/yog' : '/sit/minute'}>{inside ? 'Open today’s Abhyas' : 'Breathe for one minute'}</Link>
      </section>
      <footer>
        <p>Made by Shaan Trik, for anyone who wants to live their sadhana.</p>
        <p>Trikalay supports your practice. It does not replace a teacher or a doctor.</p>
      </footer>
    </div>
  );
}
