import {open as pick} from '@tauri-apps/plugin-dialog';
import React, {useState} from 'react';
import mark from './assets/veditor/logo.svg';
import {call, type Settings} from './api';
import {useApp} from './App';
import {LibraryRows} from './MediaLibrary';
import {Button, Dialog, Panel, Row} from './ui';

const chooseFolder = (title: string, defaultPath?: string) => pick({title, directory: true, defaultPath: defaultPath || undefined});

/** The first start: nothing else works until there is a projects folder. */
export const Welcome: React.FC<{problem?: string}> = ({problem}) => {
  const {found, setFound, attempt} = useApp();
  const [busy, setBusy] = useState(false);
  const use = async (path: string | null) => {
    if (!path) return;
    setBusy(true);
    const r = await attempt(() => call.setProjectsDir(path, false));
    setBusy(false);
    if (r) setFound(r.found);
  };
  return (
    <main className="welcome">
      <img src={mark} alt="" />
      <h1>Choose your projects folder</h1>
      <p className="soft">VEditor works inside this one folder. Every new video gets its own folder in it, with the research, script, images, sound and finished files. You can change it later in Settings.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <p className="path-text">{found.suggestedProjects}</p>
      {/\\OneDrive/i.test(found.suggestedProjects) && <p className="hint">Your Documents folder is in OneDrive, so videos kept there are uploaded and use your OneDrive space. Browse to a folder outside it to avoid that.</p>}
      <div className="actions left">
        <Button look="main" className="big" disabled={busy} onClick={() => void use(found.suggestedProjects)}>Use this folder</Button>
        <Button className="big" disabled={busy} onClick={() => void chooseFolder('Projects folder').then(use)}>Browse</Button>
      </div>
    </main>
  );
};

/** Settings, Folders. */
export const FolderRows: React.FC = () => {
  const {found, change, setFound, attempt, say} = useApp();
  const [next, setNext] = useState<string>();
  const [busy, setBusy] = useState(false);
  const s = found.settings;

  const start = async () => {
    const path = await chooseFolder('Projects folder', s.projectsDir);
    if (!path || path === s.projectsDir) return;
    const any = await attempt(call.projects);
    if (any?.length) setNext(path);
    else if (any) await use(path, false);
  };
  const use = async (path: string, move: boolean) => {
    setBusy(true);
    const r = await attempt(() => call.setProjectsDir(path, move));
    setBusy(false);
    setNext(undefined);
    if (!r) return;
    setFound(r.found);
    const n = `${r.moved} project${r.moved === 1 ? '' : 's'} moved.`;
    say(r.left.length ? `${n} ${r.left.length} could not be moved, probably open in another program. They still open from the old folder.` : move ? n : 'New videos go into the new folder.');
  };
  const row = (label: string, key: keyof Pick<Settings, 'outputDir' | 'fontsDir' | 'mediaDir' | 'modelsDir' | 'voicesDir' | 'musicDir' | 'soundsDir'>, auto: string, help: string) => (
    <Row label={label} help={<><span className="path-text">{s[key] || auto}</span><br />{help}</>}>
      {s[key] && <Button look="quiet" onClick={() => void change({[key]: ''})}>Use default</Button>}
      <Button aria-label={`Change ${label}`} onClick={() => void chooseFolder(label, s[key]).then((v) => { if (v) void change({[key]: v}); })}>Change</Button>
    </Row>
  );
  return (
    <>
      <Panel title="Folders" about="VEditor works inside your projects folder and makes everything there.">
        <Row label="Projects folder" help={<span className="path-text">{s.projectsDir}</span>}>
          <Button look="quiet" onClick={() => void attempt(() => call.reveal(s.projectsDir))}>Show</Button>
          <Button aria-label="Change Projects folder" disabled={busy} onClick={() => void start()}>Change</Button>
        </Row>
        {row('Exports folder', 'outputDir', 'Inside each project, in its renders folder', 'Where finished videos go. Each project gets a folder of its own there.')}
      </Panel>
      <Panel title="Where to choose from" about="VEditor only reads these.">
        {row('Fonts folder', 'fontsDir', found.fonts, 'Opens first when you choose fonts for a look.')}
        {row('Inspiration and media', 'mediaDir', 'Not chosen', 'Opens first when you add pictures, videos and examples.')}
        {row('Music folder', 'musicDir', 'Not chosen', 'Its files are listed when you choose music for a video.')}
        {row('Sound effects folder', 'soundsDir', 'Not chosen', 'Suggested sounds are taken from here when the name says what they are, such as whoosh, click or hit. VEditor has its own for the rest.')}
      </Panel>
      <LibraryRows />
      <Panel title="Reference folders" about="Your own notes, rules, SOPs and pictures. The ones that fit go with the plan, each new animation, the script and the social posts. They are only read, and stay on this PC except what is sent to the AI with that task.">
        {(s.referenceDirs ?? []).map((d) => (
          <Row key={d} label={d.split(/[\\/]/).pop() || d} help={<span className="path-text">{d}</span>}>
            <Button look="quiet" onClick={() => void change({referenceDirs: (s.referenceDirs ?? []).filter((x) => x !== d)})}>Remove</Button>
          </Row>
        ))}
        <div><Button icon="folder" onClick={() => void chooseFolder('A reference folder', s.mediaDir).then((v) => { if (v && !(s.referenceDirs ?? []).includes(v)) void change({referenceDirs: [...(s.referenceDirs ?? []), v]}); })}>Add a reference folder</Button></div>
      </Panel>
      <Panel title="Voices and models">
        {row('Voices folder', 'voicesDir', found.voices ?? '', 'Your cloned voices.')}
        {row('Models folder', 'modelsDir', found.models, 'The speech and voice models. A new folder starts empty, so they download again.')}
      </Panel>
      {next && (
        <Dialog title="Move your projects too?" close={() => !busy && setNext(undefined)}>
          <p className="path-text">New folder: {next}</p>
          <p className="soft">If you leave them, they stay in {s.projectsDir}, off the Projects page. Open a folder on that page brings one back.</p>
          <div className="actions">
            <Button look="quiet" disabled={busy} onClick={() => setNext(undefined)}>Cancel</Button>
            <Button disabled={busy} onClick={() => void use(next, false)}>Leave them</Button>
            <Button look="main" disabled={busy} onClick={() => void use(next, true)}>{busy ? 'Moving' : 'Move them'}</Button>
          </div>
        </Dialog>
      )}
    </>
  );
};
