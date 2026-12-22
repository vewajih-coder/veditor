import {open as choose} from '@tauri-apps/plugin-dialog';
import React, {useState} from 'react';
import {call, type Project} from './api';
import {useApp} from './App';
import {guess, researchNow, sourceKind, type StartKind} from './start';
import {Button, Segments} from './ui';

const AS: [StartKind, string][] = [['idea', 'Idea'], ['script', 'Script'], ['video', 'Video']];
const MODE: Record<StartKind, string> = {idea: 'topic', script: 'script', video: 'footage'};

/** One box for anything: an idea, a script or transcript, a video, links and files. It says how it read them, he can correct it, and Start makes the project. */
export const StartBox: React.FC = () => {
  const {found, openProject, attempt, newVideo} = useApp();
  const [text, setText] = useState('');
  const [files, setFiles] = useState<string[]>([]);
  const [as, setAs] = useState<StartKind>();
  const [busy, setBusy] = useState(false);
  const g = guess(text, files, as);
  const empty = !text.trim() && !files.length;
  const kept = g.links.length + g.files.length;
  const add = () => void choose({title: 'Files for this video', multiple: true}).then((l) => l && setFiles((f) => [...new Set([...f, ...(Array.isArray(l) ? l : [l])])]));
  const start = async () => {
    setBusy(true);
    const {defaultLook: look, defaultVoice: voice} = found.settings;
    const urdu = /[\u0600-\u06FF]/.test(text);
    const e = await attempt(() => call.create({
      name: g.name, mode: MODE[g.kind], direction: g.kind === 'idea' ? g.text : '', look, voice, formats: ['16:9'], minutes: null, vertical: null,
      language: urdu ? 'Urdu' : '',
    }));
    if (e) {
      // Whatever it is, links and files he gave stay with the project as sources.
      const sources = [...g.links.map((at) => ({kind: 'link' as const, at})), ...g.files.map((at) => ({kind: sourceKind(at), at}))];
      const more: Partial<Project> = {
        ...(sources.length ? {sources} : {}),
        ...(g.kind === 'idea' && g.story ? {kind: 'story'} : {}),
        // An idea that is not a story is researched first, at once; a story needs no research.
        ...(g.kind === 'idea' && !g.story ? {stage: 'research'} : {}),
        ...(g.kind === 'script' ? {start: g.main ? {file: g.main} : {text: g.text}} : {}),
      };
      if (Object.keys(more).length) await attempt(() => call.save(e.path, {...e.project, ...more}));
      if (g.kind === 'idea' && !g.story) researchNow.add(e.path);
      if (g.kind === 'video' && g.main) await attempt(() => call.runHead(e.path, 'add', g.main));
      await openProject(e.path);
    }
    setBusy(false);
  };
  return (
    <div className="start-box">
      <textarea rows={4} dir="auto" aria-label="What is the video about" placeholder={'An idea, a script or transcript, or links you like.\nThe B-roll is made for it, timed to the words.'} value={text} onChange={(e) => setText(e.target.value)} />
      {files.length > 0 && <ul className="start-files">{files.map((f) => <li key={f}>{f.split(/[\\/]/).pop()}<button type="button" className="link" onClick={() => setFiles(files.filter((x) => x !== f))}>Remove</button></li>)}</ul>}
      {!empty && (
        <div className="start-read">
          <Segments label="Read as" options={AS.map(([, l]) => l)} on={AS.find(([k]) => k === g.kind)![1]} set={(l) => setAs(AS.find(([, x]) => x === l)![0])} />
          <span className="hint">{g.why}{kept ? ` ${kept === 1 ? 'One link or file is' : `${kept} links and files are`} kept as sources.` : ''}</span>
        </div>
      )}
      <div className="toolbar">
        <Button look="main" className="big" disabled={busy || empty} onClick={() => void start()}>Start</Button>
        <Button look="quiet" icon="folder" disabled={busy} onClick={add}>Add files</Button>
        <button type="button" className="link" onClick={newVideo}>Set it up yourself</button>
      </div>
    </div>
  );
};
