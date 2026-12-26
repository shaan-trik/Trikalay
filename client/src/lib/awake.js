// Keeps the screen on while something runs: a sitting, or an audio that plays.
// Where the browser cannot do it, or refuses (an old phone, battery saving), a silent, unseen film does.
import silent from '../assets/awake.mp4';

const why = new Set();
let lock = null;
let asking = false;
let film = null;
let again = 0;

function roll() {
  if (!film) {
    film = document.createElement('video');
    film.src = silent;
    film.loop = true;
    film.playsInline = true;
    film.setAttribute('aria-hidden', 'true');
    // It must count as seen, or the phone does not stay awake for it.
    Object.assign(film.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', opacity: '0.001', zIndex: '-1', pointerEvents: 'none' });
  }
  if (!film.isConnected) document.body.append(film);
  if (film.paused) film.play().catch(() => {});
}
function cut() {
  film?.pause();
  film?.remove();
}
async function take() {
  if (!why.size || document.hidden || lock || asking) return;
  if (!navigator.wakeLock) return roll();
  asking = true;
  try {
    const l = await navigator.wakeLock.request('screen');
    if (why.size) {
      lock = l;
      // The phone may take it back at any time. Then it is asked for again.
      l.addEventListener('release', () => {
        if (lock === l) lock = null;
        take();
      });
      cut();
    } else l.release();
  } catch {
    if (why.size && !document.hidden) roll();
  }
  asking = false;
}
// Call it inside the tap that starts something, as a phone lets the film play only then.
export function stayAwake(who) {
  why.add(who);
  if (!again) {
    document.addEventListener('visibilitychange', take);
    again = setInterval(take, 15000);
  }
  take();
}
export function maySleep(who) {
  if (!why.delete(who) || why.size) return;
  document.removeEventListener('visibilitychange', take);
  clearInterval(again);
  again = 0;
  lock?.release().catch(() => {});
  lock = null;
  cut();
}
