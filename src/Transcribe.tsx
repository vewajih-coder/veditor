import {open as choose} from '@tauri-apps/plugin-dialog';
import React, {memo, useEffect, useMemo, useRef, useState} from 'react';
import {retime, spokenLines} from '../engine/src/story/words';
import {ago, call, fileUrl, type Transcript} from './api';
import {useApp} from './App';
import {JobProblem, useUrdu} from './Engines';
import {clock} from './story';
import {Bar, Button, Confirm, Field, MasterDetail, Note, Segments} from './ui';

const MEDIA = ['mp4', 'mov', 'mkv', 'webm', 'm4v', 'avi', 'mts', 'mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg'];
const LANGUAGES = {Auto: '', English: 'en', Urdu: 'ur'} as const;
const UNSURE = 0.5;
type W = Transcript['words'][number];

export const TextLine = memo<{words: W[]; set: (words: W[]) => void; play?: (t: number) => void}>(({words, set, play}) => {
  const [text, setText] = useState<string>();
  const doubt = words.some((w) => (w.p ?? 1) < UNSURE);
  const keep = () => {
    const next = text?.trim();
    setText(undefined);
    // A word he typed himself is sure.
    if (next && next !== words.map((w) => w.word).join(' ')) set((retime(words, next) as W[]).map((w) => (words.includes(w) ? w : {word: w.word, start: w.start, end: w.end})));
  };
  return (
    <li>
      <button type="button" className="line-time" disabled={!play} aria-label={`Play from ${clock(words[0].start)}`} onClick={() => play?.(words[0].start)}>{clock(words[0].start)}</button>
      {text === undefined
        ? <button type="button" dir="auto" className="said" title="Click to correct it" onClick={() => setText(words.map((w) => w.word).join(' '))}>{words.map((w, i) => <React.Fragment key={i}>{i > 0 && ' '}{(w.p ?? 1) < UNSURE ? <mark title="Whisper was not sure of this word">{w.word}</mark> : w.word}</React.Fragment>)}</button>
        : <textarea autoFocus rows={1} dir="auto" aria-label="Correct this line" value={text} onChange={(e) => setText(e.target.value)} onBlur={keep} onKeyDown={(e) => (e.key === 'Enter' ? (e.preventDefault(), keep()) : e.key === 'Escape' && setText(undefined))} />}
      {doubt && text === undefined ? <Button look="quiet" icon="check" onClick={() => set(words.map(({word, start, end}) => ({word, start, end})))}>Right</Button> : <span />}
    </li>
  );
}, (a, b) => a.words === b.words && !a.play === !b.play);

const Detail: React.FC<{t: Transcript; changed: () => Promise<void>}> = ({t, changed}) => {
  const {attempt, say, openProject} = useApp();
  const [words, setWords] = useState(t.words);
  const [name, setName] = useState(t.name);
  const [shown, setShown] = useState('All');
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const player = useRef<HTMLVideoElement>(null);
  const now = useRef(words);
  now.current = words;
  const lines = useMemo(() => spokenLines(words), [words]);
  const unsure = lines.filter((l) => l.some((w) => (w.p ?? 1) < UNSURE));
  const edited = words !== t.words || name !== t.name;
  const setLine = (was: W[], next: W[]) => {
    const i = now.current.indexOf(was[0]);
    setWords([...now.current.slice(0, i), ...next, ...now.current.slice(i + was.length)]);
  };
  const save = async () => {
    if (!edited) return true;
    const ok = await attempt(() => call.saveTranscript(t.id, name, words).then(() => true));
    if (ok) await changed();
    return !!ok;
  };
  const play = t.mediaThere ? (at: number) => {
    const p = player.current;
    if (!p) return;
    p.currentTime = at;
    void p.play().catch(() => say('This file can not be played here. The transcript still works.'));
  } : undefined;
  const [needUrdu, urduDialog] = useUrdu();
  const animate = async (language: '' | 'Urdu') => {
    setBusy(true);
    if (await save()) {
      const e = await attempt(() => call.create({name: name.trim() || t.name, mode: 'script', formats: ['16:9'], look: '', voice: '', minutes: null, direction: '', vertical: null, language}));
      if (e) {
        await attempt(() => call.runStory(e.path, 'take', 'main', {transcript: t.id}));
        await openProject(e.path);
        say('A new project with these words and times. Choose its style, then go to the script.');
      }
    }
    setBusy(false);
  };
  return (
    <>
      <section className="block">
        <input className="section-name" aria-label="Name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        <p className="soft">{words.length} words, {clock(t.long)} long, {t.language === 'ur' ? 'Urdu' : t.language === 'en' ? 'English' : t.language}, {t.exact ? 'every word placed exactly by WhisperX' : 'word times from Whisper itself'}</p>
        <div className="toolbar">
          <Button look="main" icon="animate" disabled={busy || !name.trim()} onClick={() => (t.language === 'ur' ? needUrdu(() => void animate('Urdu'), {label: 'Go on without an Urdu voice', pick: () => void animate('Urdu')}) : void animate(''))}>Use for animations</Button>
          <Button disabled={!edited || !name.trim()} onClick={() => void save().then((ok) => ok && say('Saved, with new SRT, VTT and text files.'))}>Save changes</Button>
          <Button look="quiet" icon="folder" onClick={() => void attempt(() => call.reveal(t.folder))}>Show the files</Button>
          <Button look="quiet" icon="trash" onClick={() => setRemoving(true)}>Delete</Button>
        </div>
        <p className="hint">The folder has the words as JSON, SRT, VTT and text with time codes, and one SRT and VTT with a single word in each block.</p>
      </section>
      {urduDialog}
      {t.mediaThere ? <video ref={player} className={`player small ${/\.(mp3|wav|m4a|aac|flac|ogg|opus)$/i.test(t.media) ? 'sound' : ''}`} controls src={fileUrl(t.media, t.made)} /> : <Note>The recording is not where it was, so it can not be played here.</Note>}
      <section className="words">
        <header><h2>Every word</h2>{unsure.length > 0 && <Segments label="Lines" options={['All', `Not sure (${unsure.length})`]} on={shown === 'All' ? 'All' : `Not sure (${unsure.length})`} set={(s) => setShown(s === 'All' ? 'All' : 'unsure')} />}</header>
        {unsure.length > 0 && <p className="soft">Marked words are ones Whisper was not sure of. Click a line to correct it. The times stay.</p>}
        <ul className="lines">{(shown === 'unsure' && unsure.length ? unsure : lines).map((l) => <TextLine key={`${l[0].start}-${l.length}`} words={l} set={(next) => setLine(l, next)} play={play} />)}</ul>
      </section>
      {removing && <Confirm title={`Delete ${t.name}?`} text="The transcript and its files go to the Recycle Bin. The recording is not touched, and projects made from it keep their words." yes="Delete" onYes={() => void attempt(() => call.recycleTranscript(t.id)).then(changed)} close={() => setRemoving(false)} />}
    </>
  );
};

export const Transcribe: React.FC = () => {
  const {attempt, jobs} = useApp();
  const [list, setList] = useState<Transcript[]>();
  const [on, setOn] = useState<string>();
  const [file, setFile] = useState('');
  const [language, setLanguage] = useState<keyof typeof LANGUAGES>('Auto');
  const [names, setNames] = useState('');
  const job = [...jobs].reverse().find((j) => j.kind === 'transcribe');
  const live = job && !job.finished;
  const refresh = async () => setList((await attempt(call.transcripts)) ?? []);
  const ended = jobs.filter((j) => j.kind.startsWith('transcribe') && j.finished).length;
  useEffect(() => void refresh(), [ended]);
  useEffect(() => {
    if (job?.status === 'done' && job.result) setOn(job.result.split(/[\\/]/).at(-2));
  }, [job?.status, job?.id]);
  const start = () => void attempt(() => call.transcribe(file, LANGUAGES[language], names)).then((j) => j && setFile(''));
  const t = on === 'new' ? undefined : list?.find((x) => x.id === on) ?? list?.[0];
  const form = (
    <section className="start">
      <h2>Make a word-by-word transcript</h2>
      <p>Point at a video or sound file. Whisper writes down every word on this PC, and WhisperX gives each one its exact time. Your file is only read.</p>
      <div className="toolbar">
        <Button icon="folder" onClick={() => void choose({title: 'A video or sound file', filters: [{name: 'Video and sound', extensions: MEDIA}]}).then((f) => f && setFile(f))}>{file ? 'Choose another' : 'Choose a file'}</Button>
        {file && <span>{file.split(/[\\/]/).pop()}</span>}
      </div>
      <div className="field"><span className="field-label">Language</span><div><Segments label="Language" options={Object.keys(LANGUAGES)} on={language} set={(l) => setLanguage(l as keyof typeof LANGUAGES)} /></div>{language === 'Urdu' && <span className="hint">WhisperX has no Urdu model on this PC, so Urdu keeps the word times Whisper gives. They are a little less exact.</span>}</div>
      <Field label="Names and special words" hint="Optional. Names and terms it would otherwise spell wrong, with commas between them."><input value={names} maxLength={400} onChange={(e) => setNames(e.target.value)} placeholder="Nastaleeq, Premiere, VEditor" /></Field>
      <Button look="main" disabled={!file || !!live} onClick={start}>Transcribe</Button>
    </section>
  );
  return (
    <div className="page full">
      <header className="page-head"><h1>Transcribe</h1>{!!list?.length && <Button icon="plus" onClick={() => setOn('new')}>New transcript</Button>}</header>
      {live && (
        <section className="head-task" role="status">
          <div><b>{job.title}</b><span className="hint">{job.stage || 'Waiting for its turn'}</span></div>
          <Button look="quiet" onClick={() => void attempt(() => call.cancel(job.id))}>Cancel</Button>
          <Bar value={job.progress} label={job.title} />
        </section>
      )}
      {job?.status === 'failed' && <JobProblem job={job} />}
      {list && (list.length ? (
        <MasterDetail label="Transcripts" items={list.map((x) => ({id: x.id, title: x.name, sub: `${clock(x.long)}, ${ago(x.made)}`, icon: 'captions'}))} on={t?.id} choose={setOn}>
          {t ? <Detail key={`${t.id}${t.words.length}`} t={t} changed={refresh} /> : form}
        </MasterDetail>
      ) : form)}
    </div>
  );
};
