// Where an unfinished sitting stopped, kept on this device, so a call or a closed page does not lose it.
const PLACE = 'trikalay.sitting';
const KEPT = 12 * 3600_000;

export function savedSitting(key, id) {
  try {
    const p = JSON.parse(localStorage.getItem(PLACE));
    return p?.key === key && p.id === id && Date.now() - p.when < KEPT ? p : null;
  } catch {
    return null;
  }
}
export function saveSitting(place) {
  try {
    if (place) localStorage.setItem(PLACE, JSON.stringify({ ...place, when: Date.now() }));
    else localStorage.removeItem(PLACE);
  } catch {
    /* storage is blocked: the sitting itself is not touched */
  }
}
