import { useRef, useState } from 'react';
import { KINDS } from '../../../shared/breath.js';
import { Problem } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { useLibrary } from '../lib/library.js';
import { time } from '../lib/player.js';
import { call, upload } from '../lib/session.js';
import { toast } from '../ui/bits.jsx';

const AREA = { audio: 'gyan', reading: 'gyan', practice: 'yog', conduct: 'charya' };
const NAME = { audio: 'audio', reading: 'reading', practice: 'practice', conduct: 'set of rules' };
const EMPTY = {
  audio: { audio: null, sec: 0, slides: [], sections: [], live: '' },
  reading: { audio: null, sections: [{ title: '', text: '' }], live: '' },
  practice: { kind: 'dhyan', how: [], care: '', sec: 600, audio: null },
  conduct: { rules: [{ id: '1', name: '', text: '', ask: '' }], layouts: [] },
};
// "1:05" and "65" are the same moment.
const toSec = (t) => t.split(':').reduce((a, x) => a * 60 + (Number(x) || 0), 0);

const lengthOfAudio = (file) => new Promise((done, fail) => {
  const a = new Audio();
  const url = URL.createObjectURL(file);
  a.preload = 'metadata';
  a.onloadedmetadata = () => {
    // Some recordings only tell their length after being asked for the very end.
    if (Number.isFinite(a.duration)) return end(a.duration);
    a.ondurationchange = () => Number.isFinite(a.duration) && end(a.duration);
    a.currentTime = 1e7;
  };
  const end = (s) => {
    URL.revokeObjectURL(url);
    done(Math.max(1, Math.round(s)));
  };
  a.onerror = () => {
    URL.revokeObjectURL(url);
    fail(new Error('This file could not be read as audio. Use MP3, M4A, OGG or WAV.'));
  };
  a.src = url;
});

function Upload({ label, accept, multiple, onFiles, children }) {
  const ref = useRef(null);
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');
  const take = async (files) => {
    if (!files.length) return;
    setError('');
    try {
      const out = [];
      for (const [i, file] of files.entries()) {
        const sec = accept.startsWith('audio') ? await lengthOfAudio(file) : 0;
        setDone([i / files.length, files.length]);
        const f = await upload(file, (p) => setDone([(i + p) / files.length, files.length]));
        out.push({ ...f, sec, name: file.name });
      }
      onFiles(out);
    } catch (e) {
      setError(e.message);
    }
    setDone(null);
    if (ref.current) ref.current.value = '';
  };
  return (
    <div
      className="upload" onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); if (!done) take([...e.dataTransfer.files].slice(0, multiple ? 200 : 1)); }}
    >
      {children}
      <button type="button" className="btn" disabled={!!done} onClick={() => ref.current.click()}>{done ? `Uploading, ${Math.round(done[0] * 100)}%` : label}</button>
      <input ref={ref} type="file" accept={accept} multiple={multiple} hidden onChange={(e) => take([...e.target.files])} />
      {done && <progress value={done[0]} aria-label="Upload" />}
      {error && <Problem>{error}</Problem>}
    </div>
  );
}

const Text = ({ label, area, value, onChange, ...rest }) => (
  <label className="field"><span>{label}</span>{area ? <textarea rows={area} value={value || ''} onChange={(e) => onChange(e.target.value)} {...rest} /> : <input value={value || ''} onChange={(e) => onChange(e.target.value)} {...rest} />}</label>
);

function Rows({ list, onChange, blank, add, children }) {
  return (
    <>
      <ol className="edit-rows">
        {list.map((x, i) => (
          <li key={i}>
            <div>{children(x, (p) => onChange(list.with(i, { ...x, ...p })), i)}</div>
            <div className="row-tools">
              {i > 0 && <button type="button" className="icon-btn" onClick={() => onChange(list.with(i, list[i - 1]).with(i - 1, x))} aria-label="Move up"><Icon name="up" /></button>}
              <button type="button" className="icon-btn" onClick={() => { onChange(list.toSpliced(i, 1)); toast('Removed', () => onChange(list)); }} aria-label="Remove"><Icon name="close" /></button>
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="btn add" onClick={() => onChange([...list, blank()])}><Icon name="plus" />{add}</button>
    </>
  );
}

export default function Editor({ item, type: asked, onSaved }) {
  const type = item?.type || (EMPTY[asked] ? asked : 'audio');
  const { data: library } = useLibrary();
  const [x, setX] = useState(() => item || { area: AREA[type], type, title: '', sa: '', summary: '', by: '', topic: '', series: '', order: 0, groups: [], cover: null, live: true, body: EMPTY[type], links: {} });
  const [links, setLinks] = useState(x.links || {});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (p) => setX((o) => ({ ...o, ...p }));
  const body = (p) => setX((o) => ({ ...o, body: { ...o.body, ...p } }));
  const b = x.body;
  const know = (files) => setLinks((l) => ({ ...l, ...Object.fromEntries(files.map((f) => [f.id, f.link])) }));
  const topics = [...new Set((library?.items || []).filter((y) => y.area === x.area).map((y) => y.topic).filter(Boolean))];
  const series = [...new Set((library?.items || []).filter((y) => y.area === x.area).map((y) => y.series).filter(Boolean))];

  const save = async (live) => {
    setBusy(true);
    setError('');
    const { links: _l, id, ...rest } = x;
    const send = { ...rest, live, body: type === 'conduct' ? { ...b, rules: b.rules.filter((r) => r.name.trim()) } : type === 'reading' || type === 'audio' ? { ...b, sections: b.sections.filter((s) => s.title.trim() || s.text.trim()) } : b };
    try {
      await call(id ? `/admin/items/${id}` : '/admin/items', id ? 'PUT' : 'POST', { body: send });
      toast(live ? `${x.title} is live` : 'Draft saved');
      onSaved();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  const importRules = async (file) => {
    try {
      const j = JSON.parse(await file.text());
      if (!Array.isArray(j.rules)) throw new Error();
      setX((o) => ({ ...o, title: j.title || o.title, sa: j.sa || o.sa, summary: j.summary || o.summary, topic: j.topic || o.topic, groups: j.groups || o.groups, body: { rules: j.rules.map((r) => ({ text: '', ask: '', ...r })), layouts: j.layouts || [] } }));
      toast(`${j.rules.length} rules read from the file`);
    } catch {
      setError('This file does not hold a set of rules.');
    }
  };

  return (
    <form className="editor" onSubmit={(e) => { e.preventDefault(); save(true); }}>
      <h1>{x.id ? `Edit ${x.title}` : `New ${NAME[type]}`}</h1>

      {type === 'conduct' && (
        <label className="btn file">Fill from a file<input type="file" accept=".json,application/json" onChange={(e) => e.target.files[0] && importRules(e.target.files[0])} /></label>
      )}
      {type !== 'conduct' && (
        <section>
          <h2>{type === 'audio' ? 'The audio' : 'Audio, if there is one'}</h2>
          <Upload label={b.audio ? 'Replace the audio' : 'Choose audio'} accept="audio/*,.m4a,.mp3,.ogg,.wav" onFiles={([f]) => { know([f]); body({ audio: f.id, sec: f.sec }); if (!x.title) set({ title: f.name.replace(/\.[^.]+$/, '').slice(0, 120) }); }}>
            {b.audio && <><audio controls preload="none" src={links[b.audio]} /><p className="mut">{time(b.sec)} long</p></>}
          </Upload>
          {b.audio && type !== 'audio' && <button type="button" className="quiet" onClick={() => body({ audio: null })}>Take the audio out</button>}
        </section>
      )}

      <section>
        <h2>About it</h2>
        <Text label="Title" value={x.title} onChange={(title) => set({ title })} maxLength={120} required />
        <Text label="Title in Devanagari" value={x.sa} onChange={(sa) => set({ sa })} maxLength={120} lang="sa" />
        <Text label="What will it give the person? One or two lines." area={2} value={x.summary} onChange={(summary) => set({ summary })} maxLength={400} />
        <div className="two-fields">
          <Text label="Speaker or writer" value={x.by} onChange={(by) => set({ by })} maxLength={120} />
          <Text label="Topic" value={x.topic} onChange={(topic) => set({ topic })} maxLength={60} list="topics" />
          {type === 'audio' && <Text label="Series, if it is part of one" value={x.series} onChange={(s) => set({ series: s })} maxLength={120} list="series" />}
          {(x.series || type !== 'audio') && <Text label={x.series ? 'Which part?' : 'Place in its topic'} type="number" min="0" max="9999" value={x.order} onChange={(order) => set({ order })} />}
        </div>
        <datalist id="topics">{topics.map((t) => <option key={t} value={t} />)}</datalist>
        <datalist id="series">{series.map((t) => <option key={t} value={t} />)}</datalist>
        <Upload label={x.cover ? 'Replace the cover' : 'Choose a cover picture'} accept="image/*" onFiles={([f]) => { know([f]); set({ cover: f.id }); }}>
          {x.cover ? <img src={links[x.cover]} alt="Cover" /> : <p className="mut">Without one, Trikalay draws a cover.</p>}
        </Upload>
        {x.cover && <button type="button" className="quiet" onClick={() => set({ cover: null })}>Take the cover out</button>}
      </section>

      {type === 'practice' && (
        <section>
          <h2>The practice</h2>
          <div className="choice wrap" role="group" aria-label="Kind">{KINDS.map((k) => <button key={k.id} type="button" aria-pressed={b.kind === k.id} onClick={() => body({ kind: k.id })}>{k.name}</button>)}</div>
          <label className="check"><input type="checkbox" checked={!!b.breath} onChange={(e) => body({ breath: e.target.checked ? { ratio: [4, 4, 8], rounds: 12, alternate: true } : undefined })} /><span>Led by a breath count</span></label>
          {b.breath ? (
            <div className="two-fields">
              {['Breathe in', 'Hold', 'Breathe out'].map((n, i) => <Text key={n} label={n} type="number" min={i === 1 ? 0 : 1} max="120" value={String(b.breath.ratio[i])} onChange={(v) => body({ breath: { ...b.breath, ratio: b.breath.ratio.with(i, v) } })} />)}
              <Text label="Rounds" type="number" min="1" max="200" value={String(b.breath.rounds)} onChange={(rounds) => body({ breath: { ...b.breath, rounds } })} />
              <label className="check"><input type="checkbox" checked={b.breath.alternate} onChange={(e) => body({ breath: { ...b.breath, alternate: e.target.checked } })} /><span>Alternate the nostrils</span></label>
            </div>
          ) : !b.audio && <Text label="Minutes" type="number" min="1" max="600" value={String(Math.round((b.sec || 0) / 60) || '')} onChange={(v) => body({ sec: Number(v) * 60 })} />}
          <Text label="How it is done, one step on each line" area={5} value={b.how.join('\n')} onChange={(v) => body({ how: v.split('\n') })} />
          <Text label="Take care: who should be careful, and when to stop" area={3} value={b.care} onChange={(care) => body({ care })} maxLength={600} />
        </section>
      )}

      {type === 'audio' && (
        <section>
          <h2>Slides that move with the audio</h2>
          <p className="mut">Choose all pictures at once. They are spread evenly, and you can then set when each one appears.</p>
          <Upload label="Add pictures" accept="image/*" multiple onFiles={(files) => {
            know(files);
            const all = [...b.slides, ...files.map((f) => ({ file: f.id, caption: '', at: 0 }))];
            body({ slides: b.slides.length ? [...b.slides, ...files.map((f, i) => ({ file: f.id, caption: '', at: Math.min(b.sec, (b.slides.at(-1).at || 0) + (i + 1) * 30) }))] : all.map((s, i) => ({ ...s, at: Math.round((i * (b.sec || all.length * 30)) / all.length) })) });
          }} />
          <ol className="slides-edit">
            {b.slides.map((s, i) => (
              <li key={s.file + i}>
                {s.file && <img src={links[s.file]} alt="" />}
                <label className="field"><span>Appears at</span><input key={s.at} defaultValue={time(s.at)} onBlur={(e) => body({ slides: b.slides.with(i, { ...s, at: toSec(e.target.value) }).toSorted((p, q) => p.at - q.at) })} /></label>
                <Text label="Words under it" value={s.caption} onChange={(caption) => body({ slides: b.slides.with(i, { ...s, caption }) })} maxLength={300} />
                <button type="button" className="icon-btn" onClick={() => body({ slides: b.slides.toSpliced(i, 1) })} aria-label="Remove this slide"><Icon name="close" /></button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {b.sections && (
        <section>
          <h2>{type === 'audio' ? 'Words to read along' : 'Chapters'}</h2>
          <p className="mut">Leave an empty line between paragraphs. Begin a line with &gt; for a verse.</p>
          <Rows list={b.sections} onChange={(sections) => body({ sections })} blank={() => ({ title: '', text: '' })} add="Add a chapter">
            {(s, edit) => <><Text label="Chapter title" value={s.title} onChange={(title) => edit({ title })} maxLength={160} /><Text label="Text" area={8} value={s.text} onChange={(text) => edit({ text })} maxLength={60000} /></>}
          </Rows>
          <Text label="One line to carry into the day" value={b.live} onChange={(live) => body({ live })} maxLength={200} />
        </section>
      )}

      {type === 'conduct' && (
        <section>
          <h2>Rules</h2>
          <Rows list={b.rules} onChange={(rules) => body({ rules })} blank={() => ({ id: crypto.randomUUID().slice(0, 8), name: '', text: '', ask: '' })} add="Add a rule">
            {(r, edit) => <><Text label="The rule" value={r.name} onChange={(name) => edit({ name })} maxLength={120} /><Text label="What it means" area={2} value={r.text} onChange={(text) => edit({ text })} maxLength={600} /><Text label="A question to ask yourself" value={r.ask} onChange={(ask) => edit({ ask })} maxLength={300} /></>}
          </Rows>
          {b.layouts.length > 0 && <p className="mut">Ways to see it: {b.layouts.map((l) => l.name).join(', ')}.</p>}
        </section>
      )}

      <section>
        <h2>Who can open it?</h2>
        <div className="toggles">
          <label className="check"><input type="radio" name="who" checked={!x.groups.length} onChange={() => set({ groups: [] })} /><span>Everyone</span></label>
          {library?.groups.map((g) => (
            <label key={g.id} className="check"><input type="checkbox" checked={x.groups.includes(g.id)} onChange={(e) => set({ groups: e.target.checked ? [...x.groups, g.id] : x.groups.filter((y) => y !== g.id) })} /><span>Only {g.name}</span></label>
          ))}
        </div>
      </section>

      {error && <Problem>{error}</Problem>}
      <div className="act save"><button className="btn main" disabled={busy}>{busy ? 'Saving…' : 'Publish'}</button><button type="button" className="btn" disabled={busy || !x.title.trim()} onClick={() => save(false)}>Save as draft</button></div>
    </form>
  );
}
