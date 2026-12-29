// Asks for a sound that is worked out in code, and leaves the page free meanwhile.
import { make } from './made.js';

let worker = null;
let broken = typeof Worker === 'undefined';
let last = 0;
const waiting = new Map();
const here = (id) => {
  const { job, go } = waiting.get(id);
  waiting.delete(id);
  go(make(job));
};
function start() {
  worker = new Worker(new URL('./maker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: { id, made } }) => {
    waiting.get(id)?.go(made);
    waiting.delete(id);
  };
  worker.onerror = () => { // an old browser: it is done here after all
    broken = true;
    [...waiting.keys()].forEach(here);
  };
}
export function making(what, ...args) {
  const job = { what, args };
  return new Promise((go) => {
    try {
      if (!broken && !worker) start();
    } catch {
      broken = true;
    }
    if (broken) return go(make(job));
    last += 1;
    waiting.set(last, { job, go });
    return worker.postMessage({ id: last, ...job });
  });
}
