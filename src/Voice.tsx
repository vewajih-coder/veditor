import {open as choose} from '@tauri-apps/plugin-dialog';
import React, {useEffect, useRef, useState} from 'react';
import phrasesFile from '../shared/voice-phrases.json';
import {call, voiceOf, voices, type Part, type Voice} from './api';
import {useApp} from './App';
import {EngineOffer, JobProblem, UrduRule, useUrdu} from './Engines';
import {Bar, Button, Dialog, Field, Icon, Note, Segments} from './ui';

/** One voice at a time. Pressing the playing one stops it. */
export const usePlayer = () => {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState<string>();
  const {say} = useApp();
  const stop = () => {
    audio.current?.pause();
    audio.current = null;
    setPlaying(undefined);
  };
  useEffect(() => () => audio.current?.pause(), []);
  const play = (id: string, url?: string) => {
    const was = playing;
    stop();
    if (was === id || !url) return;
    const a = new Audio(url);
    audio.current = a;
    a.onended = () => audio.current === a && stop();
    setPlaying(id);
    a.play().catch(() => {
      if (audio.current !== a) return;
      stop();
      say('This sample could not be played.');
    });
  };
  return {playing, play, stop};
};

/** The microphone. `start` gives what was recorded and its seconds to `done` once `finish` was pressed. */
export const useRecorder = () => {
  const [recorder, setRecorder] = useState<MediaRecorder>();
  const [problem, setProblem] = useState('');
  const mic = useRef<MediaStream>(null);
  useEffect(() => () => mic.current?.getTracks().forEach((t) => t.stop()), []);
  const start = async (done: (sound: Blob, seconds: number) => void) => {
    setProblem('');
    try {
      // The plain sound of the voice: the cleaning a call app does makes a clone sound robotic.
      mic.current ??= await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}});
    } catch {
      setProblem('The microphone could not be used. Check that one is plugged in, and that Windows lets desktop apps use it: Settings, Privacy & security, Microphone.');
      return;
    }
    const r = new MediaRecorder(mic.current, {audioBitsPerSecond: 256000});
    const parts: Blob[] = [];
    const began = performance.now();
    r.ondataavailable = (e) => parts.push(e.data);
    r.onstop = () => {
      done(new Blob(parts, {type: r.mimeType}), (performance.now() - began) / 1000);
      setRecorder(undefined);
    };
    r.start();
    setRecorder(r);
  };
  return {recording: !!recorder, start, finish: () => recorder?.state === 'recording' && recorder.stop(), problem};
};

/** The way to a voice of his own, wherever a voice is chosen. */
export const CloneCard: React.FC<{start: (how: How) => void}> = ({start}) => (
  <div className="clone-card">
    <span className="clone-mark"><Icon name="cloneVoice" size={22} /></span>
    <div>
      <b>Clone your voice</b>
      <p className="hint">Read two or three lines in English or Urdu, 6 to 15 seconds in all, or use a recording you have. Your videos are then spoken in your voice. It stays on this PC.</p>
    </div>
    <div className="toolbar">
      <Button look="main" icon="mic" onClick={() => start('Read phrases')}>Record my voice</Button>
      <Button icon="folder" onClick={() => start('Use a recording')}>Use a recording</Button>
    </div>
  </div>
);

/** Every voice with a button to hear it. `ask` adds a row for choosing none. */
export const VoiceList: React.FC<{value: string; set: (id: string) => void; ask?: string; /** Only cloned voices can read Urdu. */ urdu?: boolean}> = ({value, set, ask, urdu}) => {
  const {playing, play, stop} = usePlayer();
  const [cloning, setCloning] = useState<How>();
  const own = voices().filter((v) => v.own);
  const row = (v: Pick<Voice, 'id' | 'label' | 'about' | 'sample'>) => (
    <li key={v.id} className={value === v.id ? 'on' : ''}>
      {v.sample ? <button type="button" className="icon-btn" aria-label={`${playing === v.id ? 'Stop' : 'Play'} ${v.label}`} onClick={() => play(v.id, v.sample)}><Icon name={playing === v.id ? 'stop' : 'play'} /></button> : <span className="icon-gap" />}
      <button type="button" className="voice-pick" aria-pressed={value === v.id} onClick={() => set(v.id)}>
        <span><b>{v.label}</b><span className="hint">{v.about}</span></span>
        {value === v.id && <Icon name="check" size={16} />}
      </button>
    </li>
  );
  return (
    <div role="group" aria-label="Voice">
      <CloneCard start={(how) => (stop(), setCloning(how))} />
      {own.length > 0 && <><h3 className="voice-head">Your voices</h3><ul className="voice-list">{own.map(row)}</ul><h3 className="voice-head">Built in</h3></>}
      {urdu && <><UrduRule />{!own.length ? <Note>Only a cloned voice can read Urdu. Clone one above.</Note> : value && !voiceOf(value)?.own && <Note icon="warn">This built-in voice reads English only. Choose one of your own voices for Urdu.</Note>}<EngineOffer id="omnivoice" /></>}
      <ul className="voice-list">
        {ask && row({id: '', label: ask, about: 'You choose one in each brief.'})}
        {voices().filter((v) => !v.own).map(row)}
      </ul>
      <EngineOffer id="kokoro-cpu" />
      {value && !voiceOf(value) && <Note icon="warn">The voice this used is gone. Choose another one.</Note>}
      {cloning && <CloneDialog how={cloning} close={(id) => (setCloning(undefined), id && set(id))} />}
    </div>
  );
};

export type How = 'Read phrases' | 'Use a recording';
type Take = {language: string; text: string; blob: Blob; url: string; seconds: number};
const languages = phrasesFile.languages;
const ENOUGH = 6; // seconds
export const PLAYABLE = ['wav', 'mp3', 'm4a', 'flac', 'ogg', 'webm', 'mp4', 'mov', 'mkv'];

export const CloneDialog: React.FC<{how?: How; close: (voice?: string) => void}> = ({how: first = 'Read phrases', close}) => {
  const {attempt, jobs, reloadLibrary} = useApp();
  const {playing, play, stop} = usePlayer();
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('English');
  const [how, setHow] = useState<string>(first);
  const [mine, setMine] = useState(false);
  const [file, setFile] = useState('');
  const [takes, setTakes] = useState<Record<string, Take>>({});
  const [at, setAt] = useState(0);
  const {recording, start, finish, problem} = useRecorder();
  const [sending, setSending] = useState(false);
  const [jobId, setJobId] = useState<number>();
  const [engine, setEngine] = useState(true);
  const [needUrdu, urduDialog] = useUrdu();

  const reading = how === 'Read phrases';
  const seconds = Object.values(takes).reduce((n, t) => n + t.seconds, 0);
  const {phrases, id: tongue} = languages.find((l) => l.label === language)!;
  const take = takes[`${tongue}${at}`];
  const job = jobs.find((j) => j.id === jobId);
  const working = sending || (!!jobId && !job?.finished);
  const made = job?.status === 'done' ? voiceOf(job.kind.replace(/^clone-/, '')) : undefined;

  const record = () => {
    stop();
    void start((blob, long) => setTakes((t) => ({...t, [`${tongue}${at}`]: {language, text: phrases[at].text, blob, url: URL.createObjectURL(blob), seconds: long}})));
  };
  const make = async () => {
    stop();
    setSending(true);
    const j = await attempt(async () => {
      const parts: Part[] = reading ? [] : [{file, text: '', language}];
      if (reading) for (const t of Object.values(takes)) parts.push({file: await call.keepRecording(await t.blob.arrayBuffer()), text: t.text, language: t.language});
      return call.cloneVoice(name, parts);
    });
    if (j) setJobId(j.id);
    setSending(false);
  };
  const again = async () => {
    if (made && !(await attempt(() => call.recycleVoice(made.id).then(() => true)))) return;
    setJobId(undefined);
    await reloadLibrary();
  };
  const ready = engine && name.trim() && mine && (reading ? seconds >= ENOUGH : file);

  const body = made ? (
    <>
      <p>{made.label} is ready. Have a listen.</p>
      {made.sample && <audio controls src={made.sample} />}
      <p className="hint">Not close enough? Record more lines, at the same distance from the microphone, in a quiet room.</p>
      <div className="actions">
        <Button look="quiet" onClick={() => void again()}>Try again</Button>
        <Button look="main" onClick={() => close(made.id)}>Use this voice</Button>
      </div>
    </>
  ) : working || job?.status === 'done' ? (
    <>
      <p role="status">{job?.stage || 'Getting ready'}</p>
      <Bar value={job?.progress ?? 0} label="Making your voice" />
      <p className="hint">This takes about a minute. You can close this window: the voice appears in the list when it is done.</p>
      <div className="actions"><Button look="quiet" onClick={() => close()}>Close</Button></div>
    </>
  ) : (
    <form onSubmit={(e) => (e.preventDefault(), void make())}>
      <EngineOffer id="qwen3" found={setEngine} />
      {job?.status === 'failed' && (job.missing && job.missing !== 'qwen3' ? <JobProblem job={job} /> : <Note icon="warn">{job.error}</Note>)}
      <Field label="Name"><input autoFocus value={name} maxLength={60} placeholder="My voice" onChange={(e) => setName(e.target.value)} /></Field>
      <div className="field"><span className="field-label">You speak</span><div><Segments label="Language" options={languages.map((l) => l.label)} on={language} set={(l) => {
        if (recording) return;
        const to = (next: string) => (stop(), setAt(0), setLanguage(next));
        if (l === 'Urdu') needUrdu(() => to('Urdu'), {label: 'Choose another language', pick: () => to('English')});
        else to(l);
      }} /></div></div>
      {language === 'Urdu' && <><UrduRule /><Note>Read a few English lines as well if the voice should also read English. Each language is copied best from itself.</Note></>}
      <>
          <div className="field"><span className="field-label">Recording</span><div><Segments label="How to record" options={['Read phrases', 'Use a recording']} on={how} set={(h) => !recording && (stop(), setHow(h))} /></div></div>
          {reading ? (
            <div className="reader">
              <div className="reader-top">
                <span className="hint">{phrases[at].group}, {at + 1} of {phrases.length}</span>
                <span className="hint">{seconds < ENOUGH ? `${Math.floor(seconds)} of ${ENOUGH} seconds` : `${Math.floor(seconds)} seconds, enough to start`}</span>
              </div>
              <p className="read-this" dir="auto" lang={tongue}>{phrases[at].text}</p>
              <div className="toolbar">
                {recording
                  ? <Button look="main" icon="stop" onClick={finish}>Stop</Button>
                  : <Button look={take ? 'plain' : 'main'} icon="mic" onClick={record}>{take ? 'Record again' : 'Record'}</Button>}
                {take && !recording && <Button icon={playing === String(at) ? 'stop' : 'play'} onClick={() => play(String(at), take.url)}>{playing === String(at) ? 'Stop' : 'Listen'}</Button>}
                {at < phrases.length - 1 && <Button look="quiet" disabled={recording} onClick={() => (stop(), setAt(at + 1))}>Next phrase</Button>}
                <span className="dots">
                  {phrases.map((p, i) => <button key={p.text} type="button" disabled={recording} aria-label={`Phrase ${i + 1}${takes[`${tongue}${i}`] ? ', recorded' : ''}`} aria-current={i === at ? 'true' : undefined} className={`${takes[`${tongue}${i}`] ? 'done' : ''} ${i === at ? 'on' : ''}`} onClick={() => (stop(), setAt(i))} />)}
                </span>
              </div>
              <ul className="tips">{phrasesFile.tips.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          ) : (
            <div className="reader">
              <p>{file ? file.split(/[\\/]/).pop() : 'A video or sound file of only you talking, 6 seconds or longer. Up to 20 seconds from its start are used, and your file is not changed.'}</p>
              <div><Button icon="folder" onClick={() => void choose({title: 'A recording of you talking', filters: [{name: 'Sound and video', extensions: PLAYABLE}]}).then((f) => f && setFile(f))}>{file ? 'Choose another' : 'Choose a recording'}</Button></div>
            </div>
          )}
          {problem && <Note icon="warn">{problem}</Note>}
          <label className="check-line"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />This is my own voice, or I have this person's permission to copy it.</label>
      </>
      <div className="actions">
        <Button look="quiet" onClick={() => close()}>Cancel</Button>
        <Button look="main" type="submit" disabled={!ready || recording}>Make the voice</Button>
      </div>
    </form>
  );
  return <Dialog title="Clone your voice" close={() => close()} size="wide">{body}{urduDialog}</Dialog>;
};
