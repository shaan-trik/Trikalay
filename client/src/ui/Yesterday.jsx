import { useToday } from '../lib/session.js';

// What the person wrote last night, shown before today begins.
export default function Yesterday({ path }) {
  const { before } = useToday();
  const n = before.notes?.[path];
  if (!n?.slip && !n?.better) return null;
  return (
    <aside className="yesterday">
      <p>From yesterday</p>
      {n.slip && <div><span>Watch for</span><b>{n.slip}</b></div>}
      {n.better && <div><span>Keep going</span><b>{n.better}</b></div>}
    </aside>
  );
}
