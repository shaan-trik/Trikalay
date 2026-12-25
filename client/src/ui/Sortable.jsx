import { useEffect, useRef, useState } from 'react';
import Icon from '../Icon.jsx';

// A list the person can put in order: drag the handle, or focus it and use the arrow keys.
// While dragging nothing changes place in the page. Rows only slide, and the new order is given at the end.
export default function Sortable({ items, onMove, locked, className, children }) {
  const list = useRef(null);
  const [drag, setDrag] = useState(null); // { i, to, dy, h }
  const live = useRef(null);
  useEffect(() => () => live.current?.stop(), []);

  const grab = (e, i) => {
    if (e.button) return;
    e.preventDefault();
    e.stopPropagation();
    const rows = [...list.current.children].map((el) => ({ top: el.offsetTop, h: el.offsetHeight }));
    const from = { y: e.clientY, scroll: window.scrollY };
    let last = e.clientY;
    let to = i;
    let frame = 0;
    const show = () => {
      const dy = last - from.y + window.scrollY - from.scroll;
      const mid = rows[i].top + rows[i].h / 2 + dy;
      to = rows.reduce((n, r, k) => (k !== i && mid > r.top + r.h / 2 ? n + 1 : n), 0);
      setDrag({ i, to, dy, h: rows[i].h });
    };
    const roll = () => {
      const step = last < 110 ? -9 : last > window.innerHeight - 110 ? 9 : 0;
      if (step) {
        window.scrollBy(0, step);
        show();
      }
      frame = requestAnimationFrame(roll);
    };
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      last = ev.clientY;
      show();
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', cancel);
      live.current = null;
    };
    const cancel = () => {
      stop();
      setDrag(null);
    };
    const drop = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      cancel();
      if (to !== i) onMove(i, to);
    };
    live.current = { stop };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', cancel);
    frame = requestAnimationFrame(roll);
  };
  const press = (e, i) => {
    const to = i + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0);
    if (to === i || to < 0 || to >= items.length) return;
    e.preventDefault();
    const { id } = e.currentTarget;
    onMove(i, to);
    setTimeout(() => document.getElementById(id)?.focus(), 30);
  };
  const slide = (i) => {
    if (!drag) return undefined;
    if (i === drag.i) return { transform: `translateY(${drag.dy}px)`, transition: 'none' };
    const by = i > drag.i && i <= drag.to ? -drag.h : i < drag.i && i >= drag.to ? drag.h : 0;
    return { transform: `translateY(${by}px)` };
  };
  return (
    <ol className={`${className || ''}${drag ? ' sorting' : ''}`} ref={list}>
      {items.map((x, i) => (
        <li key={x.id} style={slide(i)} className={drag?.i === i ? 'held' : ''}>
          {children(x, i, !locked && items.length > 1 && (
            <button type="button" className="grip" id={`grip-${x.id}`} aria-label={`Move ${x.label}. Drag it, or use the arrow keys.`} onPointerDown={(e) => grab(e, i)} onKeyDown={(e) => press(e, i)}><Icon name="drag" /></button>
          ))}
        </li>
      ))}
    </ol>
  );
}
export const moved = (list, from, to) => list.toSpliced(from, 1).toSpliced(to, 0, list[from]);
