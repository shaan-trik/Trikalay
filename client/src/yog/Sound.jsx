import { useEffect, useRef, useState } from 'react';
import { long } from '../../../shared/breath.js';
import { Dialog, Problem } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { hush, listen } from '../lib/beds.js';
import { dropSound, lengthOfAudio, useSounds } from '../lib/sounds.js';

const mb = (n) => (n < 1048576 ? 'under 1 MB' : `${Math.round(n / 1048576)} MB`);

// The person's own recordings and music: choose one, or bring a new one, which then uploads by itself.
export default function SoundPicker({ title, onPick, onBring, onClose }) {
  const { sounds, error } = useSounds();
  const [problem, setProblem] = useState('');
  const [sure, setSure] = useState(null);
  const file = useRef(null);
  useEffect(() => hush, []);
  const take = async (f) => {
    if (!f) return;
    setProblem('');
    if (sounds && sounds.used + f.size > sounds.room) return setProblem('There is no room for this one. Delete a recording you no longer use, then try again.');
    try {
      onBring(f, await lengthOfAudio(f));
    } catch (e) {
      setProblem(e.message);
      file.current.value = '';
    }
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
      <button type="button" className="btn main wide" onClick={() => file.current.click()}>Bring one from this device</button>
      <input ref={file} type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav" hidden onChange={(e) => take(e.target.files[0])} />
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
