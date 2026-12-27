import { useState } from 'react';
import { Link } from 'react-router';
import { BLOCKS } from '../../../shared/breath.js';
import { takenOf } from '../../../shared/ready.js';
import Icon from '../Icon.jsx';
import { useLibrary } from '../lib/library.js';
import { useSession } from '../lib/session.js';
import { coverOf } from './pictures.js';
import { newFast, newPart, stepOf } from './sequences.js';

// Their own practice of each kind that also has ready-made ones.
const OWN = {
  pranayam: [
    { name: 'My own, calm', about: 'Any seconds, any nostril', make: () => newPart('pranayam') },
    { name: 'My own, fast', about: 'Any speed, any rounds', make: newFast },
  ],
  dhyan: [{ name: 'My own meditation', about: 'Silent, or with your own audio', make: () => newPart('dhyan') }],
  visual: [{ name: 'My own visualisation', about: 'Whatever you see within, silent or with your own audio', make: () => newPart('visual') }],
};
// Where ready-made ones are found. `into`: the group it goes into, `swap`: the part it takes the place of.
export const findIn = (seq, kind, { into, swap } = {}) => `/yog/browse?${new URLSearchParams({ for: seq, kind, ...(into && { into }), ...(swap && { swap }) })}`;

// What to add: first the kind, and then their own or one they have taken from Browse.
export default function Kinds({ seq, into, first, onAdd }) {
  const [kind, setKind] = useState(null);
  const { plan } = useSession();
  const { data } = useLibrary();
  if (!kind) {
    return (
      <ul className={`kinds${first ? ' first' : ''}`}>
        {BLOCKS.map((k) => <li key={k.id}><button type="button" onClick={() => (OWN[k.id] ? setKind(k) : onAdd(newPart(k.id)))}><Icon name={k.id} /><span><b>{k.name}</b><small>{k.about}</small></span></button></li>)}
      </ul>
    );
  }
  const have = takenOf(plan, (data?.items || []).filter((x) => x.area === 'yog' && x.kind === kind.id)).all;
  return (
    <div className="ofkind">
      <button type="button" className="back" onClick={() => setKind(null)}><Icon name="prev" />{kind.name}</button>
      <ul className={`kinds${first ? ' first' : ''}`}>
        {OWN[kind.id].map((o) => <li key={o.name}><button type="button" onClick={() => onAdd(o.make())}><Icon name={kind.id} /><span><b>{o.name}</b><small>{o.about}</small></span></button></li>)}
        {have.map((x) => (
          <li key={x.id}><button type="button" onClick={() => onAdd(stepOf(x))}>{coverOf(x) ? <img src={coverOf(x)} alt="" /> : <Icon name={kind.id} />}<span><b>{x.title}</b><small>{x.summary}</small></span></button></li>
        ))}
      </ul>
      <Link className="find" to={findIn(seq, kind.id, { into })}>{have.length ? 'Find more in Browse' : 'Find ready-made ones in Browse'}</Link>
    </div>
  );
}
