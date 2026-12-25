// Turns a sequence into timed steps. Pure logic, used by the player, the maker and the tests.
export const KINDS = [
  { id: 'pranayam', name: 'Pranayam', about: 'Breath by count' },
  { id: 'dhyan', name: 'Dhyan', about: 'Meditation' },
  { id: 'visual', name: 'Visualisation', about: 'Inner seeing' },
  { id: 'yoga', name: 'Yoga', about: 'Asana and movement' },
  { id: 'ritual', name: 'Ritual', about: 'Offering and mantra' },
  { id: 'bhajan', name: 'Bhajan', about: 'Song and stotra' },
];
// The three grades of Gheranda Samhita 5.55, all in 1 : 4 : 2.
export const GRADES = [
  { id: 'adhama', name: 'Gentle', sa: 'Adhama', ratio: [12, 48, 24] },
  { id: 'madhyama', name: 'Middle', sa: 'Madhyama', ratio: [16, 64, 32] },
  { id: 'uttama', name: 'Full', sa: 'Uttama', ratio: [20, 80, 40] },
];
export const IDEAL = [1, 4, 2];
export const REST = 2; // seconds of rest after every exhale

export const ratioText = ([a, b, c]) => {
  const r = (n) => String(Math.round((n / a) * 10) / 10);
  return `1 : ${r(b)} : ${r(c)}`;
};

export function stepsOf(sequence, settle = 10) {
  const out = [];
  sequence.steps.forEach((st, i) => {
    const base = { step: i, name: st.name, kind: st.kind };
    if (settle > 0) out.push({ ...base, k: 'settle', sec: settle });
    if (st.breath) {
      const { ratio, rounds, matra = 1, alternate = true, sets = 1, rest = 30 } = st.breath;
      const total = rounds * sets;
      for (let n = 1; n <= total; n++) {
        const side = alternate ? (n % 2 ? 'left' : 'right') : 'both';
        const other = alternate ? (n % 2 ? 'right' : 'left') : 'both';
        const at = { ...base, n, of: total };
        out.push({ ...at, k: 'in', sec: ratio[0] * matra, side });
        if (ratio[1] > 0) out.push({ ...at, k: 'hold', sec: ratio[1] * matra });
        out.push({ ...at, k: 'out', sec: ratio[2] * matra, side: other });
        out.push({ ...at, k: 'pause', sec: REST });
        if (n % rounds === 0 && n < total && rest > 0) out.push({ ...base, k: 'rest', sec: rest });
      }
    } else out.push({ ...base, k: 'sit', sec: Math.max(1, Math.round(st.sec)), item: st.item, bed: st.bed });
  });
  return out;
}
export const seconds = (steps) => steps.reduce((a, s) => a + s.sec, 0);
// Whole minutes for the day plan. Under half a minute over does not cost another minute.
export const minutesOf = (sequence, settle) => Math.max(1, Math.ceil((seconds(stepsOf(sequence, settle)) - 30) / 60));
