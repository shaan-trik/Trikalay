import { useEffect, useRef, useState } from 'react';
import { long } from '../../../shared/breath.js';
import { Dialog, Problem } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { hush, listen } from '../lib/beds.js';
import { addSound, dropSound, useSounds } from '../lib/sounds.js';

const mb = (n) => (n < 1048576 ? 'under 1 MB' : `${Math.round(n / 1048576)} MB`);

// The person's own recordings and music: choose one, or bring a new one.
export default function SoundPicker({ title, onPick, onClose }) {
  const { sounds, error } = useSounds();
  const [going, setGoing] = useState(null);
  const [problem, setProblem] = useState('');
  const [sure, setSure] = useState(null);
  const file = useRef(null);
  useEffect(() => hush, []);
  const take = async (f) => {
    if (!f) return;
    setProblem('');
    setGoing(0);
    try {
      onPick(await addSound(f, setGoing));
    } catch (e) {
      setProblem(e.message || 'The upload did not work. Please try again.');
      setGoing(null);
    }
    if (file.current) file.current.value = '';
  };
  const drop = async (f) => {
    if (sure !== f.id) return setSure(f.id);
    try {
      await dropSound(f);
    } catch {
      setProblem('It could not be deleted. Check your internet and try again.');
    }
    setSure(null);
  };
  return (
    <Dialog title={title} onClose={onClose}>
      <button type="button" className="btn main wide" disabled={going != null} onClick={() => file.current.click()}>
        {going == null ? 'Bring one from this device' : `Uploading, ${Math.round(going * 100)}%`}
      </button>
      <input ref={file} type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav" hidden onChange={(e) => take(e.target.files[0])} />
      {going != null && <progress value={going} aria-label="Upload" />}
      {(problem || error) && <Problem>{problem || 'Your audio could not be opened. Check your internet.'}</Problem>}
      {sounds?.files.length > 0 && (
        <>
          <h3>Already yours</h3>
          <ul className="soundlist">
            {sounds.files.map((f) => (
              <li key={f.id}>
                <button type="button" className="icon-btn" onClick={() => listen(null, f.link)} aria-label={`Listen to ${f.name}`}><Icon name="play" /></button>
                <button type="button" className="say" onClick={() => onPick(f)}><b>{f.name}</b><small>{long(f.sec)}</small></button>
                <button type="button" className={sure === f.id ? 'quiet red' : 'icon-btn'} onClick={() => drop(f)} aria-label={`Delete ${f.name}`}>{sure === f.id ? 'Delete for good?' : <Icon name="close" />}</button>
              </li>
            ))}
          </ul>
        </>
      )}
      {sounds && <p className="mut room">Only you can hear these. Used so far: {mb(sounds.used)} of {mb(sounds.room)}.</p>}
      <button type="button" className="quiet" onClick={onClose}>Cancel</button>
    </Dialog>
  );
}
