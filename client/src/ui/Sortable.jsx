import { useEffect, useRef, useState } from 'react';

const HOLD = 320; // how long a finger rests before a row lifts

// Dragging a row of a list. While dragging nothing changes place in the page: rows only slide, and the new order is
// given at the end. With `units`, [first, last] rows, several rows move as one piece and places are counted in units.
// A handle lifts at once. A whole row lifts after a short hold, or as soon as a mouse pulls it.
export function useDrag({ list, first = 0, onDrop }) {
  const [drag, setDrag] = useState(null); // { i, to, dy, h, units }
  const live = useRef(null);
  const swallow = useRef(false); // the tap that ends a drag must not open the row
  useEffect(() => () => live.current?.(), []);
  const landed = useRef(onDrop); // the list may have changed since the row was lifted
  useEffect(() => {
    landed.current = onDrop;
  });

  const lift = (e, i, units) => {
    const measure = () => {
      const each = [...list.current.children].map((el) => ({ top: el.offsetTop, h: el.offsetHeight }));
      return units ? units.map(([a, b]) => ({ top: each[a].top, h: each[b].top + each[b].h - each[a].top })) : each;
    };
    let rows = measure();
    const own = list.current.children[i];
    const from = { y: e.clientY, scroll: window.scrollY };
    let last = e.clientY;
    let to = i;
    let frame = 0;
    const show = () => {
      const dy = last - from.y + window.scrollY - from.scroll;
      const mid = rows[i].top + rows[i].h / 2 + dy;
      to = Math.max(first, rows.reduce((n, r, k) => (k !== i && mid > r.top + r.h / 2 ? n + 1 : n), 0));
      setDrag({ i, to, dy, h: rows[i].h, units });
    };
    // Rows came or went meanwhile, such as a part of the day that opened under the finger: measure again, and hold on.
    const watch = new MutationObserver(() => {
      if (units || !own?.isConnected) return;
      const was = rows[i].top;
      i = [...list.current.children].indexOf(own);
      rows = measure();
      from.y += rows[i].top - was;
      show();
    });
    watch.observe(list.current, { childList: true });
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
      watch.disconnect();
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
      if (to !== i) landed.current(i, to, units);
    };
    live.current = stop;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('touchmove', still, { passive: false });
    frame = requestAnimationFrame(roll);
    show();
  };
  const grab = (e, i, units) => {
    if (e.button) return;
    e.preventDefault();
    e.stopPropagation();
    lift(e, i, units);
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
  const unit = (row) => (drag?.units ? drag.units.findIndex(([a, b]) => row >= a && row <= b) : row);
  const slide = (row) => {
    if (!drag) return undefined;
    const i = unit(row);
    if (i === drag.i) return { transform: `translateY(${drag.dy}px)`, transition: 'none' };
    const by = i > drag.i && i <= drag.to ? -drag.h : i < drag.i && i >= drag.to ? drag.h : 0;
    return { transform: `translateY(${by}px)` };
  };
  const click = (e) => {
    if (!swallow.current) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const held = (row) => !!drag && unit(row) === drag.i;
  return { drag, grab, press, slide, click, held };
}
