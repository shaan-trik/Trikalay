import { Link, useLocation } from 'react-router';
import Icon from '../Icon.jsx';
import { closePlayer, jump, time, toggle, usePlayer } from '../lib/player.js';
import Cover from './Cover.jsx';

// Fixed to the edge above the tabs, full width. It is hidden on the page of the audio itself.
export default function PlayerBar() {
  const p = usePlayer();
  const { pathname } = useLocation();
  if (!p.item || pathname === `/gyan/browse/${p.item.id}`) return null;
  return (
    <aside className={`playerbar t-${p.item.area}`} aria-label="Playing now">
      <div className="track-line" style={{ '--p': p.dur ? p.at / p.dur : 0 }} />
      <Link to={`/${p.item.area}/browse/${p.item.id}`} className="now">
        <Cover item={p.item} />
        <span><b>{p.item.title}</b><small>{p.problem ? 'This audio could not be played' : `${time(p.at)} of ${time(p.dur)}`}</small></span>
      </Link>
      <button className="wide" onClick={() => jump(-15)} aria-label="Back 15 seconds"><Icon name="back15" /></button>
      <button onClick={toggle} aria-label={p.playing ? 'Pause' : 'Play'}><Icon name={p.playing ? 'pause' : 'play'} /></button>
      <button className="wide" onClick={() => jump(15)} aria-label="Forward 15 seconds"><Icon name="fwd15" /></button>
      <button onClick={closePlayer} aria-label="Close the player"><Icon name="close" /></button>
    </aside>
  );
}
