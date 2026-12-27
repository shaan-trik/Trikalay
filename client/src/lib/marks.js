// What was chosen, and marking it for a day.
import { sitsOf } from '../../../shared/only.js';
import { toast } from '../ui/bits.jsx';
import { changeDay, getSession } from './session.js';

export const idsOf = (plan, path) => plan[path].map((x) => x.id);
const chosenNow = (key) => {
  const { plan, days } = getSession();
  return { gyan: idsOf(plan, 'gyan'), yog: sitsOf(plan, days[key]).map((x) => x.id), charya: idsOf(plan, 'charya') };
};
export function mark(key, path, id, level) {
  const chosen = chosenNow(key);
  changeDay(key, (d) => {
    const marks = { ...d[path] };
    if (level == null) delete marks[id];
    else marks[id] = level;
    return { ...d, chosen, [path]: marks };
  });
}
// What a day is measured by follows what it holds, once something is marked in it.
export function rechoose(key) {
  const chosen = chosenNow(key);
  if (getSession().days[key]?.chosen) changeDay(key, (d) => ({ ...d, chosen: { ...d.chosen, yog: chosen.yog } }));
}
export function markMany(key, path, ids, level) {
  const chosen = chosenNow(key);
  changeDay(key, (d) => ({ ...d, chosen, [path]: { ...d[path], ...Object.fromEntries(ids.map((id) => [id, level])) } }));
}
export const shiftToday = (key, id, patch) =>
  changeDay(key, (d) => {
    const mine = { ...d.live?.[id], ...patch };
    for (const k of Object.keys(mine)) if (mine[k] == null || mine[k] === false) delete mine[k];
    const live = { ...d.live, [id]: mine };
    if (!Object.keys(mine).length) delete live[id];
    return { ...d, live };
  });
// Several of today's changes at once, with one way back.
export function setToday(key, live, text) {
  const { live: was, yog } = getSession().days[key] || {};
  changeDay(key, (d) => ({ ...d, live }));
  if (text) toast(text, () => changeDay(key, (d) => ({ ...d, live: was, yog })));
}
// Any part of today at once, such as what was added only for it, with one way back.
export function setDay(key, patch, text) {
  const was = getSession().days[key] || {};
  const back = Object.fromEntries(Object.keys(patch).map((k) => [k, was[k]]));
  changeDay(key, (d) => ({ ...d, ...patch }));
  if (text) toast(text, () => changeDay(key, (d) => ({ ...d, ...back })));
}
export const newId = () => crypto.randomUUID().slice(0, 8);
