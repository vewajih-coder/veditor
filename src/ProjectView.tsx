import React, {useEffect, useRef, useState} from 'react';
import {call, fileUrl, formats, lookAbout, lookName, modeOf, stageOf, toggled, tracks, type Entry, type Project} from './api';
import {useApp} from './App';
import {Head} from './Head';
import {Lengths} from './Lengths';
import {LookCards} from './Looks';
import {Button, Field, Icon, Note, Panel, Pills, Row, Switch} from './ui';
import {VoiceList} from './Voice';

const Brief: React.FC<{p: Project; set: (change: Partial<Project>) => void}> = ({p, set}) => (
  <div className="brief">
    <div className="form">
      <Field label="Name"><input value={p.name} maxLength={120} onChange={(e) => set({name: e.target.value})} /></Field>
      <Field label="Direction" hint="Tone, audience, anything Claude should know.">
        <textarea rows={4} value={p.direction} onChange={(e) => set({direction: e.target.value})} />
      </Field>
      <Pills label="Format" options={formats} on={p.formats} toggle={(id) => set({formats: toggled(p.formats, id)})} />
      {p.mode === 'topic' && <Lengths p={p} set={set} />}
    </div>
    <section className="brief-part">
      <h2>Look</h2>
      <p className="soft">{p.look ? lookAbout(p.look) || lookName(p.look) : 'Choose how this video looks. Point at one to see it move.'}</p>
      <LookCards value={p.look} set={(look) => set({look})} />
    </section>
    {p.mode !== 'footage' && (
      <section className="brief-part">
        <h2>Voice</h2>
        <p className="soft">{p.voice ? 'Reads the script of this video.' : 'Choose who reads the script. Press play to hear each one.'}</p>
        <VoiceList value={p.voice} set={(voice) => set({voice})} />
      </section>
    )}
    <div className="form">
      <Pills label="Tracks" options={tracks.filter((t) => modeOf(p.mode).tracks.includes(t.id))} on={p.tracks} toggle={(id) => set({tracks: toggled(p.tracks, id)})} />
      <Panel><Row label={<span className="subtitle-label"><Icon name="captions" size={16} />Subtitles</span>} help="Their font, colours, style and position come in phase 3."><Switch label="Subtitles" on={p.captions} set={(captions) => set({captions})} /></Row></Panel>
    </div>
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
            <section className="notes">
              <Note>This step is built in phase {s.phase}.</Note>
              {stage === 'animate' && (
                <>
                  <Note icon="warn">Fast flashing can cause seizures in people with photosensitive epilepsy. Claude is told to stay under three flashes a second. Watch the whole video once for flashing before you publish it.</Note>
                  <Note icon="warn">Check every number, quote, name and logo against its source. A claim on screen is yours once the video is out.</Note>
                </>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};
