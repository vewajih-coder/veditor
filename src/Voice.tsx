import {open as choose} from '@tauri-apps/plugin-dialog';
import React, {useEffect, useRef, useState} from 'react';
import phrasesFile from '../shared/voice-phrases.json';
import {call, voiceOf, voices, type Part, type Voice} from './api';
import {useApp} from './App';
import {EngineOffer, JobProblem} from './Engines';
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

/** Every voice with a button to hear it. `ask` adds a row for choosing none. */
export const VoiceList: React.FC<{value: string; set: (id: string) => void; ask?: string}> = ({value, set, ask}) => {
  const {playing, play, stop} = usePlayer();
  const [cloning, setCloning] = useState(false);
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
      <ul className="voice-list">
        {ask && row({id: '', label: ask, about: 'You choose one in each brief.'})}
        {voices().map(row)}
        <li className="add">
          <span className="icon-gap"><Icon name="mic" /></span>
          <button type="button" className="voice-pick" onClick={() => (stop(), setCloning(true))}>
            <span><b>Clone your voice</b><span className="hint">Read a few lines, and the computer reads the rest in your voice.</span></span>
            <Icon name="plus" size={16} />
          </button>
        </li>
      </ul>
      <EngineOffer id="kokoro-cpu" />
      {value && !voiceOf(value) && <Note icon="warn">The voice this used is gone. Choose another one.</Note>}
      {cloning && <CloneDialog close={(id) => (setCloning(false), id && set(id))} />}
    </div>
  );
};

type Take = {blob: Blob; url: string; seconds: number};
const languages = phrasesFile.languages;
const phrases = languages.find((l) => l.id === 'en')!.phrases;
const ENOUGH = 10; // seconds
const PLAYABLE = ['wav', 'mp3', 'm4a', 'flac', 'ogg', 'webm', 'mp4', 'mov', 'mkv'];

export const CloneDialog: React.FC<{close: (voice?: string) => void}> = ({close}) => {
  const {attempt, jobs, reloadLibrary} = useApp();
  const {playing, play, stop} = usePlayer();
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('English');
  const [how, setHow] = useState('Read phrases');
  const [mine, setMine] = useState(false);
  const [file, setFile] = useState('');
  const [takes, setTakes] = useState<Record<number, Take>>({});
  const [at, setAt] = useState(0);
  const [recorder, setRecorder] = useState<MediaRecorder>();
  const [problem, setProblem] = useState('');
  const [sending, setSending] = useState(false);
  const [jobId, setJobId] = useState<number>();
  const [engine, setEngine] = useState(true);
  const mic = useRef<MediaStream>(null);
  useEffect(() => () => mic.current?.getTracks().forEach((t) => t.stop()), []);

  const reading = how === 'Read phrases';
  const seconds = Object.values(takes).reduce((n, t) => n + t.seconds, 0);
  const take = takes[at];
  const job = jobs.find((j) => j.id === jobId);
  const working = sending || (!!jobId && !job?.finished);
  const made = job?.status === 'done' ? voiceOf(job.kind.replace(/^clone-/, '')) : undefined;

  const record = async () => {
    stop();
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
      const blob = new Blob(parts, {type: r.mimeType});
      setTakes((t) => ({...t, [at]: {blob, url: URL.createObjectURL(blob), seconds: (performance.now() - began) / 1000}}));
      setRecorder(undefined);
    };
    r.start();
    setRecorder(r);
  };
  const make = async () => {
    stop();
    setSending(true);
    const j = await attempt(async () => {
      const parts: Part[] = reading ? [] : [{file, text: ''}];
      if (reading) for (const [i, t] of Object.entries(takes)) parts.push({file: await call.keepRecording(await t.blob.arrayBuffer()), text: phrases[Number(i)].text});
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
  const ready = engine && name.trim() && mine && language === 'English' && (reading ? seconds >= ENOUGH : file);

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
      <div className="field"><span className="field-label">Language</span><div><Segments label="Language" options={languages.map((l) => l.label)} on={language} set={setLanguage} /></div></div>
      {language !== 'English' && <Note>The voice engine on this PC speaks English but not {language} yet. That comes once an engine passes a listening test.</Note>}
      {language === 'English' && (
        <>
          <div className="field"><span className="field-label">Recording</span><div><Segments label="How to record" options={['Read phrases', 'Use a recording']} on={how} set={(h) => !recorder && (stop(), setHow(h))} /></div></div>
          {reading ? (
            <div className="reader">
              <div className="reader-top">
                <span className="hint">{phrases[at].group}, {at + 1} of {phrases.length}</span>
                <span className="hint">{seconds < ENOUGH ? `${Math.floor(seconds)} of ${ENOUGH} seconds` : `${Math.floor(seconds)} seconds, enough to start`}</span>
              </div>
              <p className="read-this">{phrases[at].text}</p>
              <div className="toolbar">
                {recorder
                  ? <Button look="main" icon="stop" onClick={() => recorder.state === 'recording' && recorder.stop()}>Stop</Button>
                  : <Button look={take ? 'plain' : 'main'} icon="mic" onClick={() => void record()}>{take ? 'Record again' : 'Record'}</Button>}
                {take && !recorder && <Button icon={playing === String(at) ? 'stop' : 'play'} onClick={() => play(String(at), take.url)}>{playing === String(at) ? 'Stop' : 'Listen'}</Button>}
                {at < phrases.length - 1 && <Button look="quiet" disabled={!!recorder} onClick={() => (stop(), setAt(at + 1))}>Next phrase</Button>}
                <span className="dots">
                  {phrases.map((p, i) => <button key={p.text} type="button" disabled={!!recorder} aria-label={`Phrase ${i + 1}${takes[i] ? ', recorded' : ''}`} aria-current={i === at ? 'true' : undefined} className={`${takes[i] ? 'done' : ''} ${i === at ? 'on' : ''}`} onClick={() => (stop(), setAt(i))} />)}
                </span>
              </div>
              <ul className="tips">{phrasesFile.tips.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          ) : (
            <div className="reader">
              <p>{file ? file.split(/[\\/]/).pop() : 'A video or sound file of only you talking, 10 seconds or longer. Up to 20 seconds from its start are used, and your file is not changed.'}</p>
              <div><Button icon="folder" onClick={() => void choose({title: 'A recording of you talking', filters: [{name: 'Sound and video', extensions: PLAYABLE}]}).then((f) => f && setFile(f))}>{file ? 'Choose another' : 'Choose a recording'}</Button></div>
            </div>
          )}
          {problem && <Note icon="warn">{problem}</Note>}
          <label className="check-line"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />This is my own voice, or I have this person's permission to copy it.</label>
        </>
      )}
      <div className="actions">
        <Button look="quiet" onClick={() => close()}>Cancel</Button>
        <Button look="main" type="submit" disabled={!ready || !!recorder}>Make the voice</Button>
      </div>
    </form>
  );
  return <Dialog title="Clone your voice" close={() => close()} size="wide">{body}</Dialog>;
};
