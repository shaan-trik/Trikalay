// One set of rules can be looked at in more than one way. The rules, and what was marked, stay the same.
export const ALL = { name: 'As a list', groups: null };
export const viewsOf = (body) => [...body.layouts, ...(body.layouts.length ? [ALL] : [])];

// Groups of parts holding rules. `only` keeps just the rules the person has chosen.
export function groupsOf(body, layout, only) {
  const by = new Map(body.rules.map((r) => [r.id, r]));
  const take = (ids) => ids.map((id) => by.get(id)).filter((r) => r && (!only || only.has(r.id)));
  if (!layout?.groups) return [{ name: '', about: '', parts: [{ name: '', ask: '', rules: take(body.rules.map((r) => r.id)) }] }];
  const used = new Set(layout.groups.flatMap((g) => g.parts.flatMap((p) => p.rules)));
  const rest = take(body.rules.map((r) => r.id).filter((id) => !used.has(id)));
  const groups = layout.groups
    .map((g) => ({ ...g, parts: g.parts.map((p) => ({ ...p, rules: take(p.rules) })).filter((p) => p.rules.length) }))
    .filter((g) => g.parts.length);
  return rest.length ? [...groups, { name: 'Others', about: '', parts: [{ name: '', ask: '', rules: rest }] }] : groups;
}
export const ruleId = (setId, r) => `${setId}:${r.id}`;
// The first three rules a person takes become their core. They can choose others later.
export const withCore = (have, fresh) => {
  let free = 3 - have.filter((r) => r.core).length;
  return [...have, ...fresh.map((r) => (free-- > 0 ? { ...r, core: true } : r))];
};
export const entryOf = (item, r) => ({ id: ruleId(item.id, r), name: r.name, text: r.text, ask: r.ask, set: item.id, setName: item.title });
