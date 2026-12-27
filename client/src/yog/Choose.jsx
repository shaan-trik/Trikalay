import { useState } from 'react';
import { long, practiceSec, withBlocks } from '../../../shared/breath.js';
import { isGroup } from '../../../shared/groups.js';
import Icon from '../Icon.jsx';
import { Pick } from '../ui/numbers.jsx';
import { blockName } from './sequences.js';

// For a day that does not hold the whole practice: begin from one part, or sit only some. It is opened by a quiet line,
// and it is never remembered, so that the whole practice always stays the usual way.
export default function Choose({ seq, all, chosen, onChoose, onClose }) {
  const [way, setWay] = useState(chosen.length < all.length ? 'some' : 'from');
  const go = (id) => {
    if (id === 'all') return onClose();
    setWay(id);
    return onChoose(id === 'some' ? [] : all);
  };
  const tap = (id) => onChoose(way === 'from' ? all.slice(all.indexOf(id)) : all.filter((x) => (x === id ? !chosen.includes(id) : chosen.includes(x))));
  return (
    <div className="choose">
      <Pick label="Only for this time" value={way} options={[{ id: 'from', name: 'Begin from' }, { id: 'some', name: 'Only some' }, { id: 'all', name: 'All of it' }]} onPick={go} />
      <p className="mut">{way === 'from' ? 'Tap where you want to begin.' : 'Tick what you want to sit.'}</p>
      <ul className="picklist ticks">
        {withBlocks(seq).blocks.flatMap((b) => [
          isGroup(b) && b.steps.length > 0 && <li key={b.id} className="ingroup">{blockName(b)}</li>,
          ...b.steps.map((x) => {
            const on = chosen.includes(x.id);
            const first = way === 'from' && chosen[0] === x.id;
            return (
              <li key={x.id}>
                <button type="button" className={on ? '' : 'leftout'} aria-pressed={way === 'from' ? first : on} onClick={() => tap(x.id)}>
                  <i className="tickmark"><Icon name={way === 'from' ? 'play' : 'check'} /></i>
                  <b>{x.name || 'Unnamed'}</b><small>{long(practiceSec(x))}</small>
                </button>
              </li>
            );
          }),
        ])}
      </ul>
    </div>
  );
}
