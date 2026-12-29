// Still pictures of the figures, for Browse and for choosing a practice. They were drawn by the figures themselves. Those
// that have a small copy are drawn large and sharp, and the small one goes to a small place on a simple phone.
import { pictureOf } from '../../../shared/ready.js';
import bhastrika from '../assets/ready/bhastrika.webp';
import both from '../assets/ready/both.webp';
import jyoti from '../assets/ready/jyoti.webp';
import jyotiSmall from '../assets/ready/jyoti-small.webp';
import kapalbhati from '../assets/ready/kapalbhati.webp';
import kapalbhatiSmall from '../assets/ready/kapalbhati-small.webp';
import naag from '../assets/ready/naag.webp';
import naagSmall from '../assets/ready/naag-small.webp';
import pranoday from '../assets/ready/pranoday.webp';
import pranodaySmall from '../assets/ready/pranoday-small.webp';
import sky from '../assets/ready/sky.webp';
import sumiran from '../assets/ready/sumiran.webp';
import tide from '../assets/ready/tide.webp';
import tideSmall from '../assets/ready/tide-small.webp';
import turn from '../assets/ready/turn.webp';
import turnSmall from '../assets/ready/turn-small.webp';

const PICTURES = { bhastrika, both, jyoti, kapalbhati, naag, pranoday, sky, sumiran, tide, turn };
const SMALL = new Map([[jyoti, jyotiSmall], [kapalbhati, kapalbhatiSmall], [naag, naagSmall], [pranoday, pranodaySmall], [tide, tideSmall], [turn, turnSmall]]);
// The small copy of a picture, if it has one.
export const smallOf = (cover) => SMALL.get(cover) || null;
// A cover that an admin has chosen comes first.
export const coverOf = (x) => x.cover || PICTURES[pictureOf(x)] || null;
