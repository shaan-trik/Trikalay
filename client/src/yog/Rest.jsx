// The end of the day: one line for tomorrow, and what tomorrow opens with.
import { clock } from '../../../shared/day.js';
import { changeDay } from '../lib/session.js';
import { Note } from '../ui/bits.jsx';

export function Rest({ day, dayKey, tomorrow, kept = 0, sits = 0, open = [], onOpen }) {
  const keep = (better) => changeDay(dayKey, (d) => ({ ...d, notes: { ...d.notes, yog: { ...d.notes?.yog, better: better.trim() } } }));
  return (
    <div className="resting">
      {sits > 0 && kept < sits && open.length > 0 && <p className="mut">One sitting is a complete day. If you still want to sit, <button className="text" onClick={() => onOpen(open[0])}>{open[0].name}</button> is here.</p>}
      <Note rows={2} max={400} label="One line about today, for tomorrow’s you" hint="I sat before looking at the phone." value={day.notes?.yog?.better || ''} onSave={keep} />
      {tomorrow && <p className="mut">Tomorrow opens with {tomorrow.name}{tomorrow.start != null && tomorrow.timed !== false && ` at ${clock(tomorrow.start)}`}.</p>}
    </div>
  );
}
