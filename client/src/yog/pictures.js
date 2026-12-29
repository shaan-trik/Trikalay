// Still pictures of the figures, for Browse and for choosing a practice. They were drawn by the figures themselves.
import { pictureOf } from '../../../shared/ready.js';
import bhastrika from '../assets/ready/bhastrika.webp';
import both from '../assets/ready/both.webp';
import jyoti from '../assets/ready/jyoti.webp';
import kapalbhati from '../assets/ready/kapalbhati.webp';
import naag from '../assets/ready/naag.webp';
import pranoday from '../assets/ready/pranoday.webp';
import sky from '../assets/ready/sky.webp';
import sumiran from '../assets/ready/sumiran.webp';
import tide from '../assets/ready/tide.webp';
import turn from '../assets/ready/turn.webp';

const PICTURES = { bhastrika, both, jyoti, kapalbhati, naag, pranoday, sky, sumiran, tide, turn };
// A cover that an admin has chosen comes first.
export const coverOf = (x) => x.cover || PICTURES[pictureOf(x)] || null;
