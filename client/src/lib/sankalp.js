// What a person does with their sankalp. Each step can be taken back.
import { beginNow, drop, end, join, redate, take } from '../../../shared/sankalp.js';
import { toast } from '../ui/bits.jsx';
import { newId } from './marks.js';
import { changePlan, getSession } from './session.js';

function change(fn, text) {
  const was = getSession().plan.sankalps || [];
  changePlan(fn);
  if (text) toast(text, () => changePlan((p) => ({ ...p, sankalps: was })));
}
export const takeIt = (next, key) => change((p) => take(p, getSession().days, { id: newId(), ...next }, key), next.at != null ? 'Your sankalp has begun' : 'Your sankalp is set');
export const beginToday = ({ v, key, min }) => change((p) => beginNow(p, v.id, key, min), 'Your sankalp has begun');
export const bringIn = (v, path, key, text) => change((p) => join(p, getSession().days, v.id, path, key), text);
export const changeDates = (v, dates) => change((p) => redate(p, v.id, dates), 'Your sankalp is changed');
export const endIt = (v, key) => change((p) => end(p, getSession().days, v.id, key), 'Your sankalp has ended. The days you lived stay with you.');
export const dropIt = (v, text) => change((p) => drop(p, v.id), text);

// What was chosen so far, while the person goes to choose their Gyan, Yog or Charya and comes back.
const DRAFT = 'trikalay.sankalp';
export const draft = {
  get() {
    try {
      return JSON.parse(sessionStorage.getItem(DRAFT));
    } catch {
      return null;
    }
  },
  set(x) {
    try {
      if (x) sessionStorage.setItem(DRAFT, JSON.stringify(x));
      else sessionStorage.removeItem(DRAFT);
    } catch {
      /* storage is blocked: the choices are simply made again */
    }
  },
};
