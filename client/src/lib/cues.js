// The short sounds inside a practice: a bowl to arrive, a heart before it begins, a step for each quarter of a hold,
// the stroke of a fast breath, and three strings that climb home when it is over. The same few everywhere, so a person
// always knows where they are with closed eyes. Our own, made in code and kept as files.
import arrive from '../assets/cues/arrive.mp3';
import begin from '../assets/cues/begin.mp3';
import clear from '../assets/cues/clear.mp3';
import hammer from '../assets/cues/hammer.mp3';
import heart from '../assets/cues/heart.mp3';
import home from '../assets/cues/home.mp3';
import land from '../assets/cues/land.mp3';
import pour from '../assets/cues/pour.mp3';
import settle from '../assets/cues/settle.mp3';
import spark from '../assets/cues/spark.mp3';
import step1 from '../assets/cues/step1.mp3';
import step2 from '../assets/cues/step2.mp3';
import step3 from '../assets/cues/step3.mp3';
import step4 from '../assets/cues/step4.mp3';
import stop from '../assets/cues/stop.mp3';
import throwOut from '../assets/cues/throw.mp3';
import turn from '../assets/cues/turn.mp3';
import { bring } from './beds.js';

const FILES = { arrive, begin, clear, hammer, heart, home, land, pour, settle, spark, step1, step2, step3, step4, stop, throw: throwOut, turn };
const here = new Map();
// Bring them all before the sitting begins. One that is late or missing leaves its place to a plain bell.
export const bringCues = (names = Object.keys(FILES)) => Promise.all(names.map((name) => [name, FILES[name]]).map(([name, link]) => bring(link).then((buffer) => here.set(name, buffer), () => {})));
export const cueOf = (name) => here.get(name);

// The stroke of each fast breath, and what closes its round.
export const STROKE = { bhastrika: 'hammer', kapalbhati: 'spark', naag: 'land', pranoday: 'throw', own: 'turn' };
export const CLOSE = { kapalbhati: 'clear', naag: null };
