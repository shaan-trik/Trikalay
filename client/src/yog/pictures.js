// Still pictures of the figures, for Browse and for choosing a practice. Each is there in large, and in small for a card on a simple phone.
import { pictureOf } from '../../../shared/ready.js';
import bhastrika from '../assets/ready/bhastrika.webp';
import bhastrikaSmall from '../assets/ready/bhastrika-small.webp';
import both from '../assets/ready/both.webp';
import bothSmall from '../assets/ready/both-small.webp';
import even from '../assets/ready/even.webp';
import evenSmall from '../assets/ready/even-small.webp';
import jyoti from '../assets/ready/jyoti.webp';
import jyotiSmall from '../assets/ready/jyoti-small.webp';
import kapalbhati from '../assets/ready/kapalbhati.webp';
import kapalbhatiSmall from '../assets/ready/kapalbhati-small.webp';
import naag from '../assets/ready/naag.webp';
import naagSmall from '../assets/ready/naag-small.webp';
import pranoday from '../assets/ready/pranoday.webp';
import pranodaySmall from '../assets/ready/pranoday-small.webp';
import sky from '../assets/ready/sky.webp';
import skySmall from '../assets/ready/sky-small.webp';
import sumiran from '../assets/ready/sumiran.webp';
import sumiranSmall from '../assets/ready/sumiran-small.webp';
import tide from '../assets/ready/tide.webp';
import tideSmall from '../assets/ready/tide-small.webp';
import turn from '../assets/ready/turn.webp';
import turnSmall from '../assets/ready/turn-small.webp';

const PICTURES = { bhastrika, both, even, jyoti, kapalbhati, naag, pranoday, sky, sumiran, tide, turn };
const SMALL = new Map([
  [bhastrika, bhastrikaSmall], [both, bothSmall], [even, evenSmall], [jyoti, jyotiSmall], [kapalbhati, kapalbhatiSmall],
  [naag, naagSmall], [pranoday, pranodaySmall], [sky, skySmall], [sumiran, sumiranSmall],
  [tide, tideSmall], [turn, turnSmall],
]);
// The small copy of a cover, if there is one.
export const smallOf = (cover) => SMALL.get(cover) || (cover?.endsWith('.webp#small') ? cover.replace('.webp#small', '-small.webp') : null);
// A cover that an admin has chosen comes first.
export const coverOf = (x) => x.cover || PICTURES[pictureOf(x)] || null;
