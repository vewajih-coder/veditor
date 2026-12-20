import {open as choose} from '@tauri-apps/plugin-dialog';
import React, {useEffect, useState} from 'react';
import waysFile from '../shared/ways.json';
import {call, fileUrl, voiceOf, type Way} from './api';
import {useApp} from './App';
import {useUrdu} from './Engines';
import {Bar, Button, Confirm, Dialog, Field, Icon, Note, Segments} from './ui';
import {PLAYABLE, usePlayer, useRecorder} from './Voice';

type Ready = Way & {about: string; read: {English: string; Urdu: string}};
const READY = waysFile.ways as Ready[];
/** The voice as it is, chosen on purpose for one line. */
const PLAIN: Way = {id: 'plain', label: 'As it is', speed: 1, pitch: 0, gap: 0.35, lively: 0.5};
export const sameWay = (a?: Way | null, b?: Way | null) => (!a || !b ? !a === !b : (['id', 'speed', 'pitch', 'gap', 'lively'] as const).every((k) => a[k] === b[k]));
const bare = ({id, label, speed, pitch, gap, lively}: Way): Way => ({id, label, speed, pitch, gap, lively});
const numbers = (w: Way, own: boolean) => [`${w.speed.toFixed(2)}x`, w.pitch ? `pitch ${w.pitch > 0 ? '+' : ''}${w.pitch}` : '', `${w.gap.toFixed(2)} s pause`, own ? `${Math.round(w.lively * 100)}% lively` : ''].filter(Boolean).join(', ');

const SLIDERS = [
  ['speed', 'Speed', 0.7, 1.4, 0.02, (v: number) => `${v.toFixed(2)}x`],
  ['pitch', 'Pitch', -5, 5, 0.5, (v: number) => (v ? `${v > 0 ? '+' : ''}${v}` : 'As it is')],
  ['gap', 'Pause between lines', 0.05, 1.2, 0.05, (v: number) => `${v.toFixed(2)} s`],
  ['lively', 'Liveliness', 0, 1, 0.05, (v: number) => `${Math.round(v * 100)}%`],
] as const;

/** Makes a way of his own, or changes one. It starts from the one that is chosen. */
const WayDialog: React.FC<{start: Way; mine: boolean; own: boolean; hear: (w: Way) => void; save: (w: Way) => void; remove: () => void; close: () => void}> = ({start, mine, own, hear, save, remove, close}) => {
  const [w, setW] = useState<Way>(mine ? start : {...start, label: ''});
  return (
    <Dialog title={mine ? 'Change this way of speaking' : 'Your own way of speaking'} close={close}>
      <form onSubmit={(e) => (e.preventDefault(), save({...w, id: mine ? w.id : `way-${Date.now().toString(36)}`, label: w.label.trim()}))}>
        <Field label="Name"><input autoFocus value={w.label} maxLength={40} placeholder="Slow and secret" onChange={(e) => setW({...w, label: e.target.value})} /></Field>
        <div className="two">
          {SLIDERS.filter(([k]) => k !== 'lively' || own).map(([k, label, min, max, step, shown]) => (
            <div key={k} className="slider"><label><span><b>{label}</b><output>{shown(w[k])}</output></span><input type="range" min={min} max={max} step={step} value={w[k]} onChange={(e) => setW({...w, [k]: Number(e.target.value)})} /></label></div>
          ))}
        </div>
        <p className="hint">{own ? 'Liveliness is how much a cloned voice varies. Low is level, high is expressive and a little less predictable.' : 'The built-in voices can change speed, pitch and pauses. Only a cloned voice can be made livelier.'}</p>
        <div className="actions">
          <Button icon="play" className="first" onClick={() => hear({...w, id: mine ? w.id : 'trying', label: w.label || 'Your own'})}>Hear it</Button>
          {mine && <Button look="quiet" icon="trash" onClick={remove}>Delete</Button>}
          <Button look="main" type="submit" disabled={!w.label.trim()}>Save</Button>
        </div>
      </form>
    </Dialog>
  );
};

/** A recording of him speaking this way. A cloned voice copies the manner of what it hears, so this does more than any slider. */
const RecordWay: React.FC<{voice: string; way: Way; has: string[]; close: () => void}> = ({voice, way, has, close}) => {
  const {attempt, jobs, reloadLibrary} = useApp();
  const {playing, play, stop} = usePlayer();
  const [language, setLanguage] = useState<'English' | 'Urdu'>('English');
  const [take, setTake] = useState<{blob: Blob; url: string}>();
  const [file, setFile] = useState('');
  const [needUrdu, urduDialog] = useUrdu();
  const {recording, start, finish, problem} = useRecorder();
  const read = READY.find((r) => r.id === way.id)?.read[language];
  const job = [...jobs].reverse().find((j) => j.kind === `way-${voice}-${way.id}`);
  const busy = !!job && !job.finished;
  const [sent, setSent] = useState<number>();
  const made = `${way.id}${language === 'Urdu' ? '-ur' : ''}`;
  const keep = async () => {
    stop();
    const j = await attempt(async () => call.recordWay(voice, way, {file: take ? await call.keepRecording(await take.blob.arrayBuffer()) : file, text: take && read ? read : '', language}));
    if (j) setSent(j.id);
  };
  const forget = async () => {
    if (await attempt(() => call.forgetWay(voice, made).then(() => true))) await reloadLibrary();
  };
  const to = (l: 'English' | 'Urdu') => (stop(), setTake(undefined), setFile(''), setLanguage(l));
  return (
    <Dialog title={`${way.label}, in your own voice`} close={close} size="wide">
      <p>Your voice copies how you speak in its recording. Say something this way once, and it uses that recording for {way.label.toLowerCase()}.</p>
      <div className="field"><span className="field-label">You speak</span><div><Segments label="Language" options={['English', 'Urdu']} on={language} set={(l) => !recording && (l === 'Urdu' ? needUrdu(() => to('Urdu')) : to('English'))} /></div></div>
      <div className="reader">
        <p className="read-this" dir="auto">{read ?? 'Say two or three sentences of your own in this way, 5 to 12 seconds in all. Your words are written down by themselves.'}</p>
        <div className="toolbar">
          {recording ? <Button look="main" icon="stop" onClick={finish}>Stop</Button> : <Button look={take ? 'plain' : 'main'} icon="mic" disabled={busy} onClick={() => (stop(), void start((blob) => (setFile(''), setTake({blob, url: URL.createObjectURL(blob)}))))}>{take ? 'Record again' : 'Record'}</Button>}
          {take && !recording && <Button icon={playing ? 'stop' : 'play'} onClick={() => play('take', take.url)}>{playing ? 'Stop' : 'Listen'}</Button>}
          <Button look="quiet" icon="folder" disabled={recording || busy} onClick={() => void choose({title: `You, speaking this way`, filters: [{name: 'Sound and video', extensions: PLAYABLE}]}).then((f) => f && (setTake(undefined), setFile(f)))}>{file ? file.split(/[\\/]/).pop() : 'Use a recording'}</Button>
        </div>
      </div>
      {problem && <Note icon="warn">{problem}</Note>}
      {busy && <span className="engine-load"><Bar value={job.progress} label="Keeping the recording" /><span className="hint">{job.stage || 'Waiting for its turn'}</span></span>}
      {job?.id === sent && job?.status === 'failed' && <Note icon="warn">{job.error}</Note>}
      {has.includes(made) && <Note icon="check">There is a recording for this in {language}. <button type="button" className="link" disabled={busy} onClick={() => void forget()}>Move it to the Recycle Bin</button></Note>}
      <div className="actions"><Button look="quiet" onClick={close}>Close</Button><Button look="main" disabled={busy || recording || (!take && !file)} onClick={() => void keep()}>Keep it</Button></div>
      {urduDialog}
    </Dialog>
  );
};

/** Every way of speaking, with a button to hear each in this voice. The same one in the Brief, on the Voices page and for a single line.
 *  Without `set` it is only for listening. `line` is for one line of a video, which otherwise speaks like the rest. */
export const WayPick: React.FC<{voice: string; value?: Way | null; set?: (w?: Way) => void; line?: boolean; urdu?: boolean; record?: boolean}> = ({voice, value, set, line, urdu, record}) => {
  const {attempt, found, change, jobs, say} = useApp();
  const {playing, play, stop} = usePlayer();
  const [editing, setEditing] = useState<{way: Way; mine: boolean}>();
  const [recording, setRecording] = useState<Way>();
  const [waiting, setWaiting] = useState<{job: number; id: string}>();
  const [removing, setRemoving] = useState<Way>();
  const v = voiceOf(voice), own = !!v?.own, has = v?.ways ?? [];
  const mine = found.settings.ways ?? [];
  const job = jobs.find((j) => j.id === waiting?.job);
  useEffect(() => {
    if (!waiting || !job?.finished) return;
    setWaiting(undefined);
    if (job.status === 'done' && job.result) play(waiting.id, fileUrl(job.result, job.finished));
    else if (job.status === 'failed') say(job.error ?? 'It could not be said.');
  }, [job?.finished]);
  const hear = async (w: Way | null, id: string) => {
    if (playing === id) return stop();
    const got = await attempt(() => call.hearWay(voice, w && bare(w), !!urdu && own));
    if (got?.file) play(id, fileUrl(got.file, 0));
    else if (got?.job) setWaiting({job: got.job.id, id});
  };
  const pick = (w?: Way) => set?.(w && bare(w));
  const row = (id: string, label: string, about: string, w: Way | undefined, kept?: boolean) => {
    const on = set && (w ? sameWay(value, w) : !value);
    const busy = waiting?.id === id;
    return (
      <li key={id} className={on ? 'on' : ''}>
        <button type="button" className="icon-btn" disabled={!voice || (!!waiting && !busy)} aria-busy={busy} aria-label={`${playing === id ? 'Stop' : 'Hear'} ${label}`} title={busy ? job?.stage || 'Getting ready' : undefined} onClick={() => void hear(w ?? null, id)}><Icon name={busy ? 'refresh' : playing === id ? 'stop' : 'play'} /></button>
        {set
          ? <button type="button" className="voice-pick" aria-pressed={!!on} onClick={() => pick(w)}><span><b>{label}</b><span className="hint">{about}</span></span>{on && <Icon name="check" size={16} />}</button>
          : <span className="voice-pick"><span><b>{label}</b><span className="hint">{about}</span></span></span>}
        {record && own && w && <button type="button" className={`icon-btn ${has.some((h) => h === w.id || h === `${w.id}-ur`) ? 'has' : ''}`} aria-label={`Record ${label} yourself`} title={has.some((h) => h === w.id || h === `${w.id}-ur`) ? 'Uses your own recording' : 'Record it yourself'} onClick={() => (stop(), setRecording(w))}><Icon name="mic" size={16} /></button>}
        {kept && w && <button type="button" className="icon-btn" aria-label={`Change ${label}`} title="Change it" onClick={() => setEditing({way: w, mine: true})}><Icon name="pencil" size={16} /></button>}
      </li>
    );
  };
  // One that was changed or deleted since is still what this video uses.
  const gone = value && value.id !== 'plain' && ![...READY, ...mine].some((w) => sameWay(w, value)) ? value : undefined;
  return (
    <div role="group" aria-label="Way of speaking">
      <ul className="voice-list ways">
        {row('none', line ? 'Like the rest of the video' : 'As it is', line ? 'The way chosen for the whole voice' : 'The voice without changes', undefined)}
        {line && row('plain', 'As it is', 'The voice without changes', PLAIN)}
        {READY.map((w) => row(w.id, w.label, w.about, w))}
        {mine.map((w) => row(w.id, w.label, numbers(w, own), w, true))}
        {gone && row('gone', `${gone.label}, as it was`, numbers(gone, own), gone)}
      </ul>
      <div className="toolbar ways-end">
        <Button look="quiet" icon="plus" onClick={() => (stop(), setEditing({way: value ?? PLAIN, mine: false}))}>Make your own</Button>
        {waiting && <span className="hint" role="status">{job?.stage || 'Getting ready'}. The first time takes a moment, then it is kept.</span>}
      </div>
      {editing && (
        <WayDialog start={editing.way} mine={editing.mine} own={own} hear={(w) => void hear(w, w.id)} close={() => setEditing(undefined)} remove={() => (setRemoving(editing.way), setEditing(undefined))}
          save={(w) => void change({ways: editing.mine ? mine.map((x) => (x.id === w.id ? bare(w) : x)) : [...mine, bare(w)]}).then((ok) => { if (ok) { setEditing(undefined); pick(w); } })} />
      )}
      {recording && <RecordWay voice={voice} way={recording} has={has} close={() => setRecording(undefined)} />}
      {removing && <Confirm title={`Delete ${removing.label}?`} text="Videos that use it keep it as it was." yes="Delete" onYes={() => void change({ways: mine.filter((x) => x.id !== removing.id)})} close={() => setRemoving(undefined)} />}
    </div>
  );
};
