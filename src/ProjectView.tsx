import React, {useEffect, useRef, useState} from 'react';
import {call, fileUrl, formats, lookAbout, lookName, lookOf, looks, modeOf, stageOf, tracks, voices, toggled, type Entry, type Project} from './api';
import {useApp} from './App';
import {Head} from './Head';
import {Button, Field, Icon, Note, Panel, Pills, Row, Switch} from './ui';

/** `ask` is the text of the empty choice, such as "Ask me each time". */
type Choice = {value: string; set: (v: string) => void; ask?: string};
export const LookSelect: React.FC<Choice> = ({value, set, ask}) => {
  const c = lookOf(value).colors;
  return (
    <div className="look-select">
      <select value={value} title={lookAbout(value)} onChange={(e) => set(e.target.value)}>
        {ask && <option value="">{ask}</option>}
        {looks.map((l) => <option key={l.name} value={l.name} title={l.about}>{lookName(l.name)}</option>)}
      </select>
      {value && <span className="swatches" aria-hidden>
        {[c.background, c.primary, c.info, c.alt, c.text].map((x, i) => <i key={i} style={{background: x}} />)}
      </span>}
    </div>
  );
};

export const VoiceSelect: React.FC<Choice> = ({value, set, ask}) => (
  <select value={value} onChange={(e) => set(e.target.value)}>
    {(ask || !value) && <option value="">{ask ?? 'Choose a voice'}</option>}
    {value && !voices.some((v) => v.id === value) && <option value={value}>{value}</option>}
    {voices.map((v) => <option key={v.id} value={v.id}>{v.label}, {v.accent}</option>)}
  </select>
);

const Brief: React.FC<{p: Project; set: (change: Partial<Project>) => void}> = ({p, set}) => (
  <div className="form">
    <Field label="Name"><input value={p.name} maxLength={120} onChange={(e) => set({name: e.target.value})} /></Field>
    <Field label="Direction" hint="Tone, audience, anything Claude should know.">
      <textarea rows={4} value={p.direction} onChange={(e) => set({direction: e.target.value})} />
    </Field>
    <Pills label="Format" options={formats} on={p.formats} toggle={(id) => set({formats: toggled(p.formats, id)})} />
    {p.mode === 'topic' && (
      <Field label="Length in minutes">
        <input type="number" min={0.5} max={120} step={0.5} value={p.minutes ?? ''} onChange={(e) => set({minutes: e.target.value ? Number(e.target.value) : null})} />
      </Field>
    )}
    <Field label="Look" hint={lookAbout(p.look)}><LookSelect value={p.look} set={(look) => set({look})} /></Field>
    {p.mode !== 'footage' && <Field label="Voice"><VoiceSelect value={p.voice} set={(voice) => set({voice})} /></Field>}
    <Pills label="Tracks" options={tracks.filter((t) => modeOf(p.mode).tracks.includes(t.id))} on={p.tracks} toggle={(id) => set({tracks: toggled(p.tracks, id)})} />
    <Panel><Row label={<span className="subtitle-label"><Icon name="captions" size={16} />Subtitles</span>} help="Their font, colours, style and position come with the look editor in phase 3."><Switch label="Subtitles" on={p.captions} set={(captions) => set({captions})} /></Row></Panel>
  </div>
);

export const ProjectView: React.FC<{entry: Entry; setEntry: (e: Entry) => void; stage: string; leave: React.RefObject<() => Promise<boolean>>}> = ({entry, setEntry, stage, leave}) => {
  const {attempt, jobs} = useApp();
  const [p, setP] = useState(entry.project);
  const [state, setState] = useState<'saved' | 'unsaved' | 'problem'>('saved');
  const [problem, setProblem] = useState('');
  const draft = useRef<Project | null>(null);
  const saving = useRef<Promise<boolean>>(Promise.resolve(true));

  // Saves run one after the other, so an older one can never land on top of a newer one.
  const save = () => (saving.current = saving.current.then(async () => {
    const now = draft.current;
    if (!now) return true;
    try {
      const e = await call.save(entry.path, now);
      if (draft.current === now) {
        draft.current = null;
        setState('saved');
      }
      setEntry(e);
      return true;
    } catch (e) {
      setState('problem');
      setProblem(String(e));
      return false;
    }
  }));
  const set = (change: Partial<Project>) => {
    const next = {...p, ...change};
    draft.current = next;
    setP(next);
    setState('unsaved');
  };
  useEffect(() => {
    if (state !== 'unsaved') return;
    const t = setTimeout(() => void save(), 500);
    return () => clearTimeout(t);
  });
  useEffect(() => {
    leave.current = save;
    return () => {
      leave.current = async () => true;
    };
  });

  // A task for this project has finished: pick up the new video and thumbnail.
  const done = jobs.filter((j) => j.project === entry.path && j.finished).length;
  useEffect(() => {
    if (done) void attempt(() => call.open(entry.path)).then((e) => e && setEntry(e));
  }, [done]);

  const s = stageOf(stage);
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{s.label}</h1>
          <p className="soft">{p.name}{state === 'saved' ? '' : state === 'unsaved' ? ', saving' : ''}</p>
        </div>
        <Button icon="folder" onClick={() => void attempt(() => call.reveal(entry.path))}>Show folder</Button>
      </header>
      {state === 'problem' && <p className="problem" role="alert">Not saved. {problem}</p>}
      {stage === 'brief' ? (
        <Brief p={p} set={set} />
      ) : (
        <>
          <p className="about">{s.about}</p>
          {stage === 'cleanup' ? (
            <Head key={entry.path} project={entry.path} started={() => p.stage === 'brief' && set({stage: 'cleanup'})} />
          ) : stage === 'export' && entry.video ? (
            <>
              <video className="player" controls src={fileUrl(entry.video, done)} />
              <div className="actions left"><Button onClick={() => void attempt(() => call.reveal(entry.video!))}>Show the file</Button></div>
            </>
          ) : (
            <section className="notes"><Note>This step is built in phase {s.phase}.</Note></section>
          )}
        </>
      )}
    </div>
  );
};
