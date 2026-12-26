import { again, stopBringing, useBringing } from '../lib/bringing.js';

export const howFar = (x) => (x.at >= 1 ? 'Almost there' : `${Math.floor(x.at * 100)}%`);

// A small note at the edge of every page while a recording uploads.
export default function Bringing() {
  const list = useBringing();
  if (!list.length) return null;
  const x = list.find((y) => y.problem) || list[0];
  const more = list.length - 1;
  return (
    <div className={`bringing${x.problem ? ' stuck' : ''}`} style={{ '--p': x.at }}>
      <div>
        <b>{x.name}</b>
        <small role={x.problem ? 'alert' : undefined}>{x.problem || `Uploading, ${howFar(x)}${more ? `, and ${more} more` : ''}`}</small>
      </div>
      {x.problem && <button type="button" onClick={() => again(x.id)}>Try again</button>}
      <button type="button" onClick={() => stopBringing(x.id)} aria-label={`Stop uploading ${x.name}`}>{x.problem ? 'Leave it' : 'Stop'}</button>
    </div>
  );
}
