import { PRAHARS, clock, lasting } from '../../../shared/day.js';
import Icon from '../Icon.jsx';

// What a closed prahar says about itself: its sadhanas by name, and everything else as a quiet count.
function Inside({ items, more }) {
  const sits = items.filter((x) => x.seq).map((x) => x.name);
  const rest = items.length - sits.length;
  const others = rest > 0 && `${rest} ${sits.length ? 'other ' : ''}${rest === 1 ? 'thing' : 'things'}`;
  return (
    <>
      {sits.length > 0 && <b>{sits.join(', ')}</b>}
      <small>{[sits.length && others ? `and ${others}` : others, more].filter(Boolean).join(', ') || (sits.length ? '' : 'Nothing here yet')}</small>
    </>
  );
}

// One prahar of the day. Closed, it holds its part of the day in two lines. A tap opens it in place.
export default function PraharHead({ i, from, to, items, open, onToggle, status, more, className = '', style, children, below }) {
  const p = PRAHARS[i];
  return (
    <li className={`prahar fold${open ? ' open' : ''} ${className}`} style={style}>
      <button type="button" className="prahar-name" aria-expanded={open} onClick={onToggle}>
        <time>{clock(from)}<small>{clock(to)}</small></time>
        <Icon name={p.id} />
        <span className="fold-words"><span><h2>{p.name}</h2>{status && <em>{status}</em>}</span>{!open && <Inside items={items} more={more} />}</span>
        <Icon name={open ? 'up' : 'down'} />
      </button>
      {children}
      {open && below && <div className="fold-below">{below}</div>}
    </li>
  );
}
// The start of a thing, and right under it when it ends.
export const Times = ({ x }) => <time>{clock(x.start)}<small>{clock(x.end)}</small></time>;

// Free time before the next thing, however short.
export const Free = ({ from, to }) => to > from && <li className="free">{lasting(to - from)} free</li>;
