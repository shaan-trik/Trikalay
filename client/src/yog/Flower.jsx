import { useEffect, useRef } from 'react';
import { COLOURS, FLOWERS, flowerOf } from './figures/grains.js';

// The flower a song opens into, drawn as it will be seen in the sitting.
function Bloom({ flower, colour }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const g = el.getContext('2d');
    const size = el.clientWidth;
    const d = Math.min(3, devicePixelRatio || 1);
    el.width = size * d;
    el.height = size * d;
    g.setTransform(d, 0, 0, d, (size * d) / 2, (size * d) / 2);
    // Drawn large and made small, so that the grains stay as fine as in the sitting.
    g.scale(0.4, 0.4);
    flowerOf(g, size * 0.98, { t: 1, f: 1, flower, colour });
  }, [flower, colour]);
  return <canvas ref={ref} aria-hidden="true" />;
}

export const flowerWords = (st) => (st.flower ? `${FLOWERS[st.flower].name}, ${COLOURS[st.colour][0].toLowerCase()}` : 'Chosen for you');

export default function Flower({ st, set }) {
  return (
    <>
      <div className="flowers" role="group" aria-label="Flower">
        {Object.entries(FLOWERS).map(([id, f]) => (
          <button key={id} type="button" aria-pressed={st.flower === id} onClick={() => set({ flower: id, colour: f.colour })}>
            <Bloom flower={id} colour={st.flower === id ? st.colour : f.colour} />
            {f.name}
          </button>
        ))}
      </div>
      {st.flower && (
        <>
          <div className="hues" role="group" aria-label="Its colour">
            {Object.entries(COLOURS).map(([id, [name, c]]) => <button key={id} type="button" aria-label={name} title={name} aria-pressed={st.colour === id} style={{ '--hue': `rgb(${c})` }} onClick={() => set({ colour: id })} />)}
          </div>
          <button type="button" className="quiet" onClick={() => set({ flower: undefined, colour: undefined })}>Choose for me</button>
        </>
      )}
      <p className="mut">It opens as you sing, and takes its place in your garden.</p>
    </>
  );
}
