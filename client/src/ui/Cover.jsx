import { smallOf } from '../yog/pictures.js';

// A cover for anything without a picture: the figure of its area, drawn differently for every title.
const seed = (s) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
};
const n1 = (x) => x.toFixed(1);

function shapes(area, r) {
  const cx = 60 + r() * 200;
  const cy = 50 + r() * 100;
  const out = [];
  if (area === 'gyan') {
    const w = 150 + r() * 150;
    const lean = (r() - 0.5) * 40;
    for (let i = 0; i < 15; i++) {
      const h = 14 + i * (13 + r() * 0.5);
      out.push(<path key={i} d={`M${n1(cx - w)} ${n1(cy + lean)}Q${n1(cx)} ${n1(cy - h)} ${n1(cx + w)} ${n1(cy - lean)}Q${n1(cx)} ${n1(cy + h)} ${n1(cx - w)} ${n1(cy + lean)}z`} />);
    }
  } else if (area === 'yog') {
    const dx = (r() - 0.5) * 9;
    const dy = (r() - 0.5) * 9;
    const step = 9 + r() * 7;
    for (let i = 0; i < 17; i++) out.push(<circle key={i} cx={n1(cx + dx * i)} cy={n1(cy + dy * i)} r={n1(9 + i * step)} />);
  } else {
    const turn = 2 + r() * 7;
    const sides = 3;
    const start = r() * 120;
    for (let i = 0; i < 22; i++) {
      const R = 13 * 1.17 ** i;
      const pts = Array.from({ length: sides }, (_, j) => {
        const a = ((start + i * turn + (j * 360) / sides) * Math.PI) / 180;
        return `${n1(cx + R * Math.cos(a))},${n1(cy + R * Math.sin(a))}`;
      });
      out.push(<polygon key={i} points={pts.join(' ')} />);
    }
  }
  return { cx, cy, out };
}

// `wide`: how much of the screen it fills. Without it the cover is on a card.
export default function Cover({ item, tall, wide }) {
  const small = smallOf(item.cover);
  if (small) return <img className="cover" sizes={wide || '250px'} srcSet={`${small} 640w, ${item.cover} 1440w`} src={item.cover} alt="" loading="lazy" />;
  if (item.cover) return <img className="cover" src={item.cover} alt="" loading="lazy" />;
  const { cx, cy, out } = shapes(item.area, seed(item.id + item.title));
  const id = `g-${item.id}${tall ? 't' : ''}`;
  return (
    <svg className="cover" viewBox={tall ? '60 0 150 215' : '0 0 320 200'} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx={cx} cy={cy} r="170" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--accent)" stopOpacity=".6" />
          <stop offset=".3" stopColor="var(--glow)" stopOpacity=".85" />
          <stop offset="1" stopColor="var(--glow)" stopOpacity=".2" />
        </radialGradient>
      </defs>
      <rect width="320" height="220" fill="#0b0d11" />
      <rect width="320" height="220" fill={`url(#${id})`} />
      <g fill="none" stroke="#fff" strokeOpacity=".34" strokeWidth=".8">{out}</g>
    </svg>
  );
}
