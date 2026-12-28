import { useState } from 'react';
import { Link } from 'react-router';
import Icon from '../Icon.jsx';
import { useLibrary } from '../lib/library.js';
import { heard, playItem, time } from '../lib/player.js';
import { get } from '../lib/session.js';
import Cover from '../ui/Cover.jsx';
import { ForPractice, LockedCard, SamayanFoot, forThem } from '../ui/Samayan.jsx';
import { Broken, Empty, Waiting, toast } from '../ui/bits.jsx';

const link = (x) => `/gyan/browse/${x.id}`;
export const lengthOf = (x) => (x.type === 'reading' ? `${x.minutes} min read` : `${x.minutes} min`);

// Parts of one series stand as one card, which opens the first part that is not finished.
export function groupSeries(items, past = {}) {
  const out = [];
  const seen = new Map();
  for (const x of items) {
    if (!x.series) out.push({ ...x, parts: null });
    else if (seen.has(x.series)) seen.get(x.series).parts.push(x);
    else {
      const card = { ...x, parts: [x] };
      seen.set(x.series, card);
      out.push(card);
    }
  }
  return out.map((c) => (c.parts?.length > 1 ? { ...c, open: c.parts.find((p) => !past[p.id]?.done) || c.parts[0] } : { ...c, parts: null, open: c }));
}

export function Card({ card }) {
  const { open, parts } = card;
  const book = card.type === 'reading' && !parts;
  return (
    <Link to={link(open)} className={`card${book ? ' book' : ''}`}>
      <span className="pic"><Cover item={card} tall={book} />{book && <em>{card.title}</em>}</span>
      <b>{parts ? card.series : card.title}</b>
      <small>{parts ? `Series, ${parts.length} parts` : lengthOf(card)}{forThem(card)}</small>
    </Link>
  );
}

function Shelf({ title, children }) {
  return (
    <section className="shelf">
      <h2>{title}</h2>
      <div className="row">{children}</div>
    </section>
  );
}

const start = async (x) => {
  try {
    playItem(await get(`/library/${x.id}`));
  } catch {
    toast('This audio could not be opened. Please try again.');
  }
};

export default function GyanBrowse() {
  const { data, error, retry } = useLibrary();
  const [only, setOnly] = useState('all');
  const [past] = useState(heard);
  if (error) return <Broken error={error} retry={retry} />;
  if (!data) return <Waiting />;
  const all = data.items.filter((x) => x.area === 'gyan');
  const shut = data.locked.filter((x) => x.area === 'gyan');
  if (!all.length && !shut.length) return <Empty title="The first audio is on its way">Talks, series and readings will appear here as they are added.</Empty>;

  // Audio comes first here, newest topic leading; a reading leads only while there is no audio.
  const lead = all.find((x) => x.type === 'audio') || all[0];
  const every = [...all, ...shut];
  const both = every.some((x) => x.type === 'audio') && every.some((x) => x.type === 'reading');
  const pick = (x) => only === 'all' || x.type === only;
  const shown = all.filter(pick);
  const topics = [...new Set(every.filter(pick).map((x) => x.topic || 'More to explore'))];
  const going = all.filter((x) => past[x.id]?.at > 20).sort((a, b) => past[b.id].when - past[a.id].when);

  return (
    <div className="browse">
      <ForPractice />
      {lead && <section className="lead">
        <Cover item={lead} />
        <div>
          {lead.sa && <p className="sa" lang="sa">{lead.sa}</p>}
          <h1>{lead.title}</h1>
          <p className="sub">{lead.summary}</p>
          <div className="act">
            {lead.type === 'audio'
              ? <button className="btn main" onClick={() => start(lead)}><Icon name="play" />Listen, {lead.minutes} min</button>
              : <Link className="btn main" to={link(lead)}>Read, {lead.minutes} min</Link>}
            {lead.type === 'audio' && <Link className="btn" to={link(lead)}>About this</Link>}
          </div>
        </div>
      </section>}

      {going.length > 0 && (
        <Shelf title="Continue">
          {going.map((x) => (
            <Link key={x.id} to={link(x)} className="card">
              <span className="pic"><Cover item={x} /><i className="bar-line" style={{ '--p': past[x.id].at / past[x.id].dur }} /></span>
              <b>{x.title}</b>
              <small>{time(past[x.id].dur - past[x.id].at)} left</small>
            </Link>
          ))}
        </Shelf>
      )}
      {both && (
        <div className="choice" role="group" aria-label="Show">
          {[['all', 'Everything'], ['audio', 'Listen'], ['reading', 'Read']].map(([id, name]) => (
            <button key={id} aria-pressed={only === id} onClick={() => setOnly(id)}>{name}</button>
          ))}
        </div>
      )}
      {topics.map((t) => (
        <Shelf key={t} title={t}>
          {[...groupSeries(shown.filter((x) => (x.topic || 'More to explore') === t), past), ...groupSeries(shut.filter((x) => pick(x) && (x.topic || 'More to explore') === t))]
            .toSorted((a, b) => a.at - b.at).map((c) => (shut.includes(c.open) || shut.includes(c.parts?.[0]) ? <LockedCard key={c.id} item={c} title={c.parts ? c.series : c.title} /> : <Card key={c.id} card={c} />))}
        </Shelf>
      ))}
      <SamayanFoot count={shut.length} />
    </div>
  );
}
