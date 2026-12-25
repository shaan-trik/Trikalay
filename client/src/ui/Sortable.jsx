import { useEffect, useRef, useState } from 'react';
import Icon from '../Icon.jsx';

const HOLD = 320; // how long a finger rests before a row lifts

// Dragging a row of a list. While dragging nothing changes place in the page: rows only slide, and the new order is
// given at the end. A handle lifts at once. A whole row lifts after a short hold, or as soon as a mouse pulls it.
export function useDrag({ list, first = 0, onDrop }) {
  const [drag, setDrag] = useState(null); // { i, to, dy, h }
  const live = useRef(null);
  const swallow = useRef(false); // the tap that ends a drag must not open the row
  useEffect(() => () => live.current?.(), []);

  const lift = (e, i) => {
    const rows = [...list.current.children].map((el) => ({ top: el.offsetTop, h: el.offsetHeight }));
    const from = { y: e.clientY, scroll: window.scrollY };
    let last = e.clientY;
    let to = i;
    let frame = 0;
    const show = () => {
      const dy = last - from.y + window.scrollY - from.scroll;
      const mid = rows[i].top + rows[i].h / 2 + dy;
      to = Math.max(first, rows.reduce((n, r, k) => (k !== i && mid > r.top + r.h / 2 ? n + 1 : n), 0));
      setDrag({ i, to, dy, h: rows[i].h });
    };
    const roll = () => {
      const step = last < 110 ? -9 : last > window.innerHeight - 110 ? 9 : 0;
      if (step) {
        window.scrollBy({ top: step, behavior: 'instant' });
        show();
      }
      frame = requestAnimationFrame(roll);
    };
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      last = ev.clientY;
      show();
    };
    const still = (ev) => ev.cancelable && ev.preventDefault(); // the page stays put under the finger
    const stop = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('touchmove', still);
      live.current = null;
    };
    const cancel = () => {
      stop();
      setDrag(null);
    };
    const drop = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      cancel();
      swallow.current = true;
      setTimeout(() => (swallow.current = false), 50);
      if (to !== i) onDrop(i, to);
    };
    live.current = stop;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('touchmove', still, { passive: false });
    frame = requestAnimationFrame(roll);
    show();
  };
  const grab = (e, i) => {
    if (e.button) return;
    e.preventDefault();
    e.stopPropagation();
    lift(e, i);
  };
  const press = (e, i) => {
    if (e.button || live.current) return;
    const at = { clientY: e.clientY, pointerId: e.pointerId };
    const mouse = e.pointerType === 'mouse';
    const end = () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      live.current = null;
    };
    const go = () => {
      end();
      if (!mouse) navigator.vibrate?.(12);
      lift(at, i);
    };
    const move = (ev) => {
      if (ev.pointerId !== at.pointerId || Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 7) return;
      if (mouse) go();
      else end();
    };
    const timer = mouse ? 0 : setTimeout(go, HOLD);
    live.current = end;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };
  const slide = (i) => {
    if (!drag) return undefined;
    if (i === drag.i) return { transform: `translateY(${drag.dy}px)`, transition: 'none' };
    const by = i > drag.i && i <= drag.to ? -drag.h : i < drag.i && i >= drag.to ? drag.h : 0;
    return { transform: `translateY(${by}px)` };
  };
  const click = (e) => {
    if (!swallow.current) return;
    e.preventDefault();
    e.stopPropagation();
  };
  return { drag, grab, press, slide, click };
}

// A list the person can put in order: drag the handle, or focus it and use the arrow keys.
export default function Sortable({ items, onMove, locked, className, children }) {
  const list = useRef(null);
  const { drag, grab, slide } = useDrag({ list, onDrop: onMove });
  const press = (e, i) => {
    const to = i + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0);
    if (to === i || to < 0 || to >= items.length) return;
    e.preventDefault();
    const { id } = e.currentTarget;
    onMove(i, to);
    setTimeout(() => document.getElementById(id)?.focus(), 30);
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
