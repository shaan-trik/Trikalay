// Groups inside a practice. Pure logic, used by the practice maker and the tests.
// A practice holds blocks. A block with `group` was made by the person as a group and stays one even with one part or none.
// Any other block is a single part standing by itself, or a group from before groups could be made by hand.
import { blockOf } from './breath.js';

export const isGroup = (b) => !!b.group || b.steps.length > 1;
// A part that leaves a group keeps the quiet it had there.
const single = (id, st, ready) => ({ id, kind: blockOf(st.kind).id, steps: [st], ...(ready != null && { ready }) });
const inside = (b, steps) => ({ ...b, group: true, steps });

export const makeGroup = (id, name, steps = []) => ({ id, name, group: true, steps });
export const homeOf = (blocks, sid) => blocks.find((b) => b.steps.some((s) => s.id === sid));

// Lift these parts out, in the order they stand. Groups they came from stay; `tidy` lets go of one that this emptied.
function lift(blocks, ids, tidy) {
  const taken = blocks.flatMap((b) => b.steps.filter((s) => ids.includes(s.id)));
  const left = blocks.flatMap((b) => {
    const steps = b.steps.filter((s) => !ids.includes(s.id));
    if (steps.length === b.steps.length) return [b];
    return isGroup(b) && (steps.length || !tidy) ? [inside(b, steps)] : [];
  });
  return { taken, left };
}

// These parts become a new group, standing where the first of them stood.
export function groupParts(blocks, ids, id, name) {
  const first = blocks.findIndex((b) => b.steps.some((s) => ids.includes(s.id)));
  if (first < 0) return blocks;
  const { taken, left } = lift(blocks, ids, true);
  const before = blocks.slice(0, first + 1).filter((b) => left.some((x) => x.id === b.id)).length;
  return left.toSpliced(before, 0, makeGroup(id, name, taken));
}
export function moveInto(blocks, ids, gid) {
  const from = ids.filter((id) => homeOf(blocks, id)?.id !== gid);
  const { taken, left } = lift(blocks, from, true);
  return left.map((b) => (b.id === gid ? inside(b, [...b.steps, ...taken]) : b));
}
export const addInto = (blocks, gid, st, after) =>
  blocks.map((b) => (b.id === gid ? inside(b, b.steps.toSpliced(after == null ? b.steps.length : b.steps.findIndex((s) => s.id === after) + 1, 0, st)) : b));
// Out of its group, to stand right after it.
export function takeOut(blocks, sid, id) {
  const home = homeOf(blocks, sid);
  const { taken, left } = lift(blocks, [sid]);
  return left.toSpliced(left.findIndex((b) => b.id === home.id) + 1, 0, single(id, taken[0], home.gap));
}
export const ungroup = (blocks, gid, newId) => blocks.flatMap((b) => (b.id !== gid ? [b] : b.steps.map((s, i) => single(newId(), s, i ? b.gap : b.ready))));
export const removePart = (blocks, sid) => lift(blocks, [sid]).left;

// The practice as the list shows it, one row for each line: a group opens with `head` and closes with `end`.
export const rowsOf = (blocks) =>
  blocks.flatMap((b) =>
    isGroup(b)
      ? [{ id: b.id, head: b }, ...b.steps.map((st) => ({ id: st.id, st, home: b })), { id: `${b.id}-end`, end: b }]
      : [{ id: b.steps[0].id, st: b.steps[0], block: b }]);
// A group moves as one piece, so while it is dragged the list counts in blocks: [first row, last row] of each.
export function unitsOf(blocks) {
  let at = 0;
  return blocks.map((b) => {
    const n = isGroup(b) ? b.steps.length + 2 : 1;
    at += n;
    return [at - n, at - 1];
  });
}
// Which group a row dropped at `to` would land in, or null for a place of its own.
export function groupAt(rows, from, to) {
  const near = rows.toSpliced(from, 1).slice(0, to).findLast((r) => r.head || r.end);
  return near?.head || null;
}
// A part was dragged from one row to another: the new order of everything, read back from the rows.
export function dropPart(blocks, from, to, id) {
  const rows = rowsOf(blocks);
  const x = rows[from];
  const into = groupAt(rows, from, to);
  const gone = x.home && into?.id !== x.home.id;
  const alone = x.home ? single(id, x.st, x.home.gap) : x.block;
  const out = [];
  let open = null;
  for (const r of rows.toSpliced(from, 1).toSpliced(to, 0, x)) {
    if (r.head) out.push((open = { b: r.head, steps: [] }));
    else if (r.end) open = null;
    else if (open) open.steps.push(r.st);
    else out.push({ b: r === x ? alone : r.block });
  }
  return out.map(({ b, steps }) => (!steps ? b : gone || into?.id === b.id ? inside(b, steps) : { ...b, steps }));
}
export const moveBlock = (blocks, from, to) => blocks.toSpliced(from, 1).toSpliced(to, 0, blocks[from]);

// The kind a group is shown as: that of its parts when they are all alike.
export function kindOf(b) {
  const kinds = new Set(b.steps.map((s) => blockOf(s.kind).id));
  return kinds.size === 1 ? [...kinds][0] : 'group';
}
