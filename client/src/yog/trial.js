// What an admin is trying before it is posted: the practice as it stands in the editor. The editor finds it here again.
let kept = null;
export const keepTrial = (editing, trial) => (kept = { editing, trial });
export const trialOf = () => kept?.trial || null;
// The editor takes it back once.
export function editingOf(id) {
  const e = kept?.editing.id === id ? kept.editing : null;
  if (e) kept = null;
  return e;
}
