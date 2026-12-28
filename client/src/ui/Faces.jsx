// The picture of a sequence: its own if an admin chose one, else those of its first parts side by side.
import { coverOf } from '../yog/pictures.js';
import Cover from './Cover.jsx';

export default function Faces({ item, most = 3 }) {
  if (item.cover) return <Cover item={item} />;
  // Two parts with the same picture show it once.
  const seen = new Set();
  const some = item.parts.map((p, i) => ({ id: `${item.id}${i}`, title: p.name, area: 'yog', cover: coverOf(p) }))
    .filter((p) => !p.cover || (!seen.has(p.cover) && seen.add(p.cover))).slice(0, most);
  return <span className="faces" aria-hidden="true">{some.map((p) => <span key={p.id}><Cover item={p} tall={some.length > 1} /></span>)}</span>;
}
