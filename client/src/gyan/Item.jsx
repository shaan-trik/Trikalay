import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import Icon from '../Icon.jsx';
import { useItem, useLibrary } from '../lib/library.js';
import { heard, jump, playItem, seek, setRate, time, toggle, usePlayer } from '../lib/player.js';
import { changePlan, useSession, whenIn } from '../lib/session.js';
import Cover from '../ui/Cover.jsx';
import { Locked } from '../ui/Private.jsx';
import Text from '../ui/Text.jsx';
import { Back, Broken, Waiting, toast } from '../ui/bits.jsx';

// The one line to take along. This is how listening turns into living.
function Carry({ item }) {
  const { plan } = useSession();
  const line = item.body.live;
  if (!line) return null;
  const has = plan.gyan.some((x) => x.id === item.id);
  const add = () => whenIn(() => {
    changePlan((p) => (p.gyan.some((x) => x.id === item.id) ? p : { ...p, gyan: [...p.gyan, { id: item.id, name: line, from: item.title }] }));
    toast('You are carrying this line now', () => changePlan((p) => ({ ...p, gyan: p.gyan.filter((x) => x.id !== item.id) })));
  }, 'Sign in to carry this line');
  return (
    <section className="carry">
      <p>One line to carry today</p>
      <blockquote>{line}</blockquote>
      {has ? <Link className="btn" to="/gyan/abhyas">You carry this. Open Abhyas</Link> : <button className="btn main" onClick={add}>Carry this line</button>}
    </section>
  );
}

function Parts({ item }) {
  const { data } = useLibrary();
  const [past] = useState(heard);
  const parts = data?.items.filter((x) => x.series && x.series === item.series) || [];
  if (parts.length < 2) return null;
  return (
    <section className="parts">
      <h2>{item.series}</h2>
      <ol>
        {parts.map((x, i) => (
          <li key={x.id}>
            <Link to={`/gyan/browse/${x.id}`} aria-current={x.id === item.id ? 'page' : undefined}>
              <span>{i + 1}</span><b>{x.title}</b><small>{past[x.id]?.done ? 'Heard' : `${x.minutes} min`}</small>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Slides({ item, at }) {
  const { slides } = item.body;
  const now = slides.findLastIndex((s) => s.at <= at);
  const s = slides[Math.max(0, now)];
  // The next picture is fetched early, so it never appears half loaded.
  const next = slides[now + 1]?.file;
  useEffect(() => {
    if (next) new Image().src = next;
  }, [next]);
  return (
    <figure className="slide" key={s ? now : 'cover'}>
      {s?.file ? <img src={s.file} alt={s.caption || ''} style={{ '--sec': `${Math.min(40, Math.max(8, (slides[now + 1]?.at ?? s.at + 20) - s.at))}s` }} /> : <Cover item={item} />}
      {s?.caption && <figcaption>{s.caption}</figcaption>}
    </figure>
  );
}

const RATES = [1, 1.25, 1.5, 0.8];
function Listen({ item }) {
  const p = usePlayer();
  const mine = p.item?.id === item.id;
  const [kept] = useState(() => heard()[item.id]);
  const at = mine ? p.at : kept?.at || 0;
  const dur = (mine && p.dur) || item.body.sec;
  const playing = mine && p.playing;
  const go = (t) => {
    if (!mine) playItem(item);
    seek(t);
  };
  return (
    <div className="listen">
      <div className="stage-pic">
        {item.body.slides.length ? <Slides item={item} at={at} /> : <figure className={`slide${playing ? ' alive' : ''}`}><Cover item={item} /></figure>}
      </div>
      <div className="listen-side">
        {item.sa && <p className="sa" lang="sa">{item.sa}</p>}
        <h1>{item.title}</h1>
        {item.by && <p className="by">{item.by}</p>}
        <input
          className="seek" type="range" min="0" max={Math.max(1, Math.floor(dur))} value={Math.floor(at)} style={{ '--p': dur ? at / dur : 0 }}
          onChange={(e) => go(Number(e.target.value))} aria-label="Place in the audio" aria-valuetext={`${time(at)} of ${time(dur)}`}
        />
        <p className="times"><span>{time(at)}</span><span>{time(dur)}</span></p>
        <div className="controls">
          <button className="speed" onClick={() => setRate(RATES[(RATES.indexOf(p.rate) + 1) % RATES.length])} aria-label={`Speed ${p.rate}`}>{p.rate}×</button>
          <button onClick={() => mine && jump(-15)} disabled={!mine} aria-label="Back 15 seconds"><Icon name="back15" /></button>
          <button className="bigplay" onClick={() => (mine ? toggle() : playItem(item))} aria-label={playing ? 'Pause' : 'Play'}><Icon name={playing ? 'pause' : 'play'} /></button>
          <button onClick={() => mine && jump(15)} disabled={!mine} aria-label="Forward 15 seconds"><Icon name="fwd15" /></button>
          <span className="speed" />
        </div>
        {mine && p.problem && <p className="problem" role="alert">This audio could not be played. Check your internet and try again.</p>}
        {item.summary && <p className="sub">{item.summary}</p>}
      </div>
    </div>
  );
}

const PAPER = 'trikalay.page';
function readPage() {
  try {
    return { light: false, size: 1, ...JSON.parse(localStorage.getItem(PAPER)) };
  } catch {
    return { light: false, size: 1 };
  }
}
function Read({ item, along }) {
  const [page, setPage] = useState(readPage);
  const [here, setHere] = useState(0);
  const box = useRef(null);
  const { sections } = item.body;
  const change = (p) => {
    const next = { ...page, ...p };
    setPage(next);
    try {
      localStorage.setItem(PAPER, JSON.stringify(next));
    } catch {
      /* it lasts for this visit */
    }
  };
  useEffect(() => {
    const read = () => {
      const all = [...box.current.querySelectorAll('section')];
      setHere(Math.max(0, all.findLastIndex((s) => s.getBoundingClientRect().top < innerHeight * 0.4)));
    };
    read();
    addEventListener('scroll', read, { passive: true });
    return () => removeEventListener('scroll', read);
  }, [item.id]);
  return (
    <article className={`reader${page.light ? ' paper' : ''}`} style={{ '--read': page.size }}>
      <div className="reader-bar">
        <p>{sections.length > 1 ? `${here + 1} of ${sections.length}` : along ? 'Read along' : `${item.minutes} min read`}</p>
        <button onClick={() => change({ size: Math.max(0.85, page.size - 0.1) })} aria-label="Smaller text">A−</button>
        <button onClick={() => change({ size: Math.min(1.5, page.size + 0.1) })} aria-label="Larger text">A+</button>
        <button onClick={() => change({ light: !page.light })}><Icon name={page.light ? 'moon' : 'sun'} />{page.light ? 'Dark page' : 'Light page'}</button>
      </div>
      <div className="page" ref={box}>
        {!along && (
          <header>
            {item.sa && <p className="sa" lang="sa">{item.sa}</p>}
            <h1>{item.title}</h1>
            <p className="by">{[item.by, `${item.minutes} min read`].filter(Boolean).join(', ')}</p>
          </header>
        )}
        {sections.length > 3 && (
          <details className="contents">
            <summary>Chapters</summary>
            <ol>{sections.map((s, i) => <li key={i}><a href={`#ch-${i + 1}`}>{s.title || `Part ${i + 1}`}</a></li>)}</ol>
          </details>
        )}
        {sections.map((s, i) => (
          <section key={i} id={`ch-${i + 1}`}>
            {s.title && <h2>{s.title}</h2>}
            <Text>{s.text}</Text>
          </section>
        ))}
      </div>
    </article>
  );
}

function ReadWithAudio({ item }) {
  const p = usePlayer();
  const mine = p.item?.id === item.id;
  return (
    <button className="btn along" onClick={() => (mine ? toggle() : playItem(item))}>
      <Icon name={mine && p.playing ? 'pause' : 'play'} />{mine && p.playing ? 'Pause' : 'Listen while you read'}
    </button>
  );
}

export default function GyanItem({ id }) {
  const { data: item, error, retry } = useItem(id);
  const { data: library } = useLibrary();
  if (error?.status === 403) return <Locked error={error} library={library} />;
  if (error) return <Broken error={error} retry={retry} />;
  if (!item) return <Waiting />;
  return (
    <div className="item">
      <Back to="/gyan/browse">All of Gyan</Back>
      {item.type === 'audio' ? (
        <>
          <Listen item={item} />
          <div className="columns">
            {item.body.sections.length > 0 && <Read item={item} along />}
            <div className="beside"><Carry item={item} /><Parts item={item} /></div>
          </div>
        </>
      ) : (
        <>
          {item.body.audio && <ReadWithAudio item={item} />}
          <Read item={item} />
          <div className="after"><Carry item={item} /><Parts item={item} /></div>
        </>
      )}
    </div>
  );
}
