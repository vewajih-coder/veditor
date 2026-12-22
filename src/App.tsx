import {listen} from '@tauri-apps/api/event';
import {getCurrentWindow} from '@tauri-apps/api/window';
import React, {createContext, lazy, Suspense, useCallback, useContext, useEffect, useRef, useState} from 'react';
import mark from './assets/veditor/logo.svg';
import wordmark from './assets/veditor/wordmark.svg';
import {call, loadLibrary, modeOf, stageOf, stagesFor, type AppMotion, type Entry, type Found, type Job, type Settings} from './api';
import {Welcome} from './Folders';
import {Home} from './Home';
import {ProviderCards} from './Providers';
import {Bar, Button, Confirm, Icon, type IconName} from './ui';

// Home opens first; every other page is loaded when it is first shown.
const Animations = lazy(() => import('./Animations').then((m) => ({default: m.Animations})));
const Looks = lazy(() => import('./Library').then((m) => ({default: m.Looks})));
const Media = lazy(() => import('./Library').then((m) => ({default: m.Media})));
const Voices = lazy(() => import('./Library').then((m) => ({default: m.Voices})));
const NewVideo = lazy(() => import('./NewVideo').then((m) => ({default: m.NewVideo})));
const Projects = lazy(() => import('./Projects').then((m) => ({default: m.Projects})));
const ProjectView = lazy(() => import('./ProjectView').then((m) => ({default: m.ProjectView})));
const Queue = lazy(() => import('./Queue').then((m) => ({default: m.Queue})));
const SettingsView = lazy(() => import('./SettingsView').then((m) => ({default: m.SettingsView})));
const Transcribe = lazy(() => import('./Transcribe').then((m) => ({default: m.Transcribe})));
const SystemCheck = lazy(() => import('./SystemCheck').then((m) => ({default: m.SystemCheck})));

const PAGES = {
  home: ['Home', 'homePanel'],
  projects: ['Projects', 'projectShelf'],
  transcribe: ['Transcribe', 'transcribe'],
  looks: ['Styles', 'stylesPanel'],
  animations: ['Animations', 'animate'],
  voices: ['Voices', 'voiceLibrary'],
  media: ['Media', 'mediaLibrary'],
  check: ['System check', 'systemCheck'],
  settings: ['Settings', 'preferences'],
} as const satisfies Record<string, readonly [string, IconName]>;
export type Page = keyof typeof PAGES;

type Ctx = {
  found: Found;
  change: (s: Partial<Settings>) => Promise<boolean>;
  setFound: (f: Found) => void;
  jobs: Job[];
  /** `pick` is the item to show first, such as a look or a project. */
  go: (p: Page, pick?: string) => void;
  pick?: string;
  newVideo: () => void;
  showTasks: () => void;
  openProject: (path: string) => Promise<void>;
  /** Run something that may fail, and say so on screen when it does. */
  attempt: <T>(work: () => Promise<T>) => Promise<T | undefined>;
  say: (text: string) => void;
  reloadJobs: () => Promise<void>;
  /** Read his looks, voices and engines again after one changed. */
  reloadLibrary: () => Promise<void>;
};
const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

const stageIcons = new Map<string, IconName>([
  ['brief', 'brief'], ['research', 'research'], ['script', 'script'], ['cleanup', 'talkingHead'],
  ['plan', 'timeline'], ['storyboard', 'storyboard'], ['animate', 'animate'], ['export', 'exportVideo'],
]);

const TitleBar: React.FC<{page: string}> = ({page}) => {
  const w = getCurrentWindow();
  return (
    <div className="titlebar" data-tauri-drag-region>
      <span data-tauri-drag-region>
        <img src={wordmark} alt="VEditor" draggable={false} />
        <i aria-hidden="true" />
        <em>{page}</em>
      </span>
      <div>
        <button type="button" aria-label="Minimise" onClick={() => void w.minimize()}><svg viewBox="0 0 10 10"><path d="M0 5h10" /></svg></button>
        <button type="button" aria-label="Maximise" onClick={() => void w.toggleMaximize()}><svg viewBox="0 0 10 10"><path d="M.5.5h9v9h-9z" /></svg></button>
        <button type="button" aria-label="Close" className="close" onClick={() => void w.close()}><svg viewBox="0 0 10 10"><path d="m0 0 10 10M10 0 0 10" /></svg></button>
      </div>
    </div>
  );
};

/** The app's own motion on <html data-motion>, which the CSS reads. "Follow Windows" listens for changes there. */
const useAppMotion = (chosen: AppMotion | undefined) => {
  useEffect(() => {
    const root = document.documentElement;
    if (!chosen) return void root.removeAttribute('data-motion');
    if (chosen !== 'system') return void root.setAttribute('data-motion', chosen);
    const os = window.matchMedia('(prefers-reduced-motion: reduce)');
    const follow = () => root.setAttribute('data-motion', os.matches ? 'reduced' : 'full');
    follow();
    os.addEventListener('change', follow);
    return () => os.removeEventListener('change', follow);
  }, [chosen]);
};

export const App: React.FC = () => {
  const [found, setFound] = useState<Found>();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [page, setPage] = useState<Page>('home');
  const [pick, setPick] = useState<string>();
  const [entry, setEntry] = useState<Entry>();
  const [stage, setStage] = useState('brief');
  const [unfolded, setUnfolded] = useState(true);
  const [toast, setToast] = useState<{text: string; bad: boolean}>();
  const [open, setOpen] = useState<'new' | 'tasks' | 'quit'>();
  const [connecting, setConnecting] = useState(false);
  // Typed changes to the open project are saved before anything else is shown.
  const leave = useRef<() => Promise<boolean>>(async () => true);

  useAppMotion(found ? found.settings.appMotion || 'system' : undefined);

  const say = useCallback((text: string) => setToast({text, bad: false}), []);
  const attempt = useCallback(async <T,>(work: () => Promise<T>) => {
    try {
      return await work();
    } catch (e) {
      setToast({text: String(e), bad: true});
      return undefined;
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(undefined), toast.bad ? 9000 : 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const merge = (j: Job) => {
      if (j.finished && j.notice) setToast({text: j.notice, bad: false});
      setJobs((all) => (all.some((x) => x.id === j.id) ? all.map((x) => (x.id === j.id ? j : x)) : [...all, j]));
    };
    const stops = [listen<Job>('job', (e) => merge(e.payload)), listen('ask-quit', () => setOpen('quit'))];
    void attempt(async () => {
      const first = await call.settings();
      const f = first.settings.projectsDir ? await loadLibrary() : first;
      setFound(f);
      setConnecting(!f.settings.projectsDir);
      setJobs(await call.jobs());
      if (!f.settings.checkedOnce) setPage('check');
    });
    return () => stops.forEach((s) => void s.then((off) => off()));
  }, [attempt]);

  // Setting what was found draws every screen again, with the new library behind it.
  const reloadLibrary = useCallback(async () => void (await attempt(async () => setFound(await loadLibrary()))), [attempt]);
  const added = jobs.filter((j) => /^(clone-|say-|voice-|way-|engine-|fetch-model)/.test(j.kind) && j.finished).length;
  useEffect(() => void (added && reloadLibrary()), [added, reloadLibrary]);
  const folder = found?.settings.projectsDir;
  useEffect(() => void (folder && reloadLibrary()), [folder, reloadLibrary]);

  const reloadJobs = async () => void (await attempt(async () => setJobs(await call.jobs())));
  const go = async (p: Page, item?: string) => {
    if (!(await leave.current())) return;
    setEntry(undefined);
    setPick(item);
    setPage(p);
  };
  const openProject = async (path: string) => {
    if (!(await leave.current())) return;
    const e = await attempt(() => call.open(path));
    if (!e) return;
    setEntry(e);
    setPage('projects');
    setUnfolded(true);
    setStage(e.project.stage);
  };
  const change = async (s: Partial<Settings>) => {
    const f = await attempt(() => call.saveSettings({...found!.settings, ...s}));
    if (f) setFound(f);
    return !!f;
  };

  if (!found) return <><TitleBar page="Starting" /><div className="starting">{toast?.text}</div></>;

  if (!found.settings.projectsDir) {
    return (
      <AppCtx.Provider value={{found, change, setFound, jobs, go: (p, i) => void go(p, i), newVideo: () => {}, showTasks: () => {}, openProject, attempt, say, reloadJobs, reloadLibrary}}>
        <TitleBar page="Welcome" />
        <Welcome problem={toast?.bad ? toast.text : undefined} />
      </AppCtx.Provider>
    );
  }

  if (connecting) {
    return (
      <AppCtx.Provider value={{found, change, setFound, jobs, go: () => {}, newVideo: () => {}, showTasks: () => {}, openProject, attempt, say, reloadJobs, reloadLibrary}}>
        <TitleBar page="Welcome" />
        <main className="welcome">
          <img src={mark} alt="" />
          <h1>Connect your AI</h1>
          <p className="soft">It does the research, the scripts and the storyboards. Use Claude Code, ChatGPT or both, with the login you already have. No API key is needed.</p>
          {toast && <p className={toast.bad ? 'problem' : 'soft'} role="status">{toast.text}</p>}
          <ProviderCards />
          <div className="actions left"><Button look="main" className="big" onClick={() => setConnecting(false)}>Continue</Button></div>
          <p className="hint">You can do this later in Settings. Voices, transcripts and cutting work without it.</p>
        </main>
      </AppCtx.Provider>
    );
  }

  const running = jobs.find((j) => j.status === 'running');
  const waiting = jobs.filter((j) => j.status === 'queued').length;
  const small = found.settings.sidebarCollapsed;
  const mode = entry && modeOf(entry.project.mode);
  const steps = entry ? stagesFor(entry.project) : [];
  const reached = entry && mode ? steps.indexOf(entry.project.stage) : -1;

  const nav = (p: Page) => {
    const [label, icon] = PAGES[p];
    const on = page === p && !entry;
    return (
      <button type="button" className={`nav ${on ? 'on' : ''}`} title={small ? label : undefined} aria-label={label} aria-current={on ? 'page' : undefined} onClick={() => void go(p)}>
        <Icon name={icon} /><span className="nav-label">{label}</span>
      </button>
    );
  };
  return (
    <AppCtx.Provider value={{found, change, setFound, jobs, go: (p, i) => void go(p, i), pick, newVideo: () => setOpen('new'), showTasks: () => setOpen('tasks'), openProject, attempt, say, reloadJobs, reloadLibrary}}>
      <TitleBar page={entry ? entry.project.name : PAGES[page][0]} />
      <div className={`shell ${small ? 'small' : ''}`}>
        <aside>
          <div className="brand">
            {small ? <img src={mark} alt="VEditor" /> : (
              <span className="nav-label">
                <img src={wordmark} alt="VEditor" />
                <span className="hint">v{found.version}</span>
              </span>
            )}
            <button type="button" className="icon-btn" aria-label={small ? 'Widen the sidebar' : 'Shrink the sidebar'} aria-expanded={!small} onClick={() => void change({sidebarCollapsed: !small})}><Icon name="menu" /></button>
          </div>
          <nav aria-label="App">
            <h3>Create</h3>
            {nav('home')}
            <button type="button" className="nav" title={small ? 'New video' : undefined} aria-label="New video" onClick={() => setOpen('new')}><Icon name="newVideo" /><span className="nav-label">New video</span></button>
            <div className="nav-fold">
              {nav('projects')}
              {entry && !small && <button type="button" className={`icon-btn fold ${unfolded ? 'open' : ''}`} aria-label="Stages of the open project" aria-expanded={unfolded} onClick={() => setUnfolded(!unfolded)}><Icon name="down" size={16} /></button>}
            </div>
            {entry && mode && unfolded && !small && (
              <ol className="rail" aria-label={`Stages of ${entry.project.name}`}>
                {steps.map((id, i) => {
                  const icon = stageIcons.get(id);
                  return (
                    <li key={id} className={i < reached ? 'past' : i === reached ? 'now' : ''}>
                      <button type="button" className={`nav ${stage === id ? 'on' : ''}`} aria-current={stage === id ? 'step' : undefined} onClick={() => setStage(id)}>
                        {icon && <Icon name={icon} size={16} />}{stageOf(id).label}
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
            {nav('transcribe')}
            <h3>Library</h3>
            {nav('looks')}
            {nav('animations')}
            {nav('voices')}
            {nav('media')}
            <h3 className="more">More</h3>
            {nav('check')}
            {nav('settings')}
          </nav>
          <button type="button" className={`tasks ${running ? 'busy' : ''}`} title={small ? 'Tasks' : undefined} aria-label="Tasks" onClick={() => setOpen('tasks')}>
            <Icon name="taskQueue" />
            <span className="nav-label">
              <span>{running ? running.title : 'Tasks'}</span>
              <span className="hint">{running ? `${Math.round(running.progress * 100)}%${waiting ? `, ${waiting} waiting` : ''}` : 'Nothing running'}</span>
            </span>
            {running && <Bar value={running.progress} label={running.title} />}
          </button>
          <div className="utility">
            <button type="button" className="icon-btn" title="Show the projects folder" aria-label="Show the projects folder" onClick={() => void attempt(() => call.reveal(found.settings.projectsDir))}><Icon name="folder" /></button>
            <button type="button" className="icon-btn" title="Show logs and app data" aria-label="Show logs and app data" onClick={() => void attempt(() => call.reveal(found.home))}><Icon name="list" /></button>
            <button type="button" className="icon-btn end" title="Quit" aria-label="Quit" onClick={() => (running || waiting ? setOpen('quit') : void leave.current().then((ok) => { if (ok) void call.quit(); }))}><Icon name="power" /></button>
          </div>
        </aside>
        <main key={entry?.path ?? page}>
          <Suspense fallback={null}>
          {entry ? <ProjectView entry={entry} setEntry={setEntry} stage={stage} go={setStage} leave={leave} />
            : page === 'home' ? <Home />
            : page === 'projects' ? <Projects />
            : page === 'transcribe' ? <Transcribe />
            : page === 'looks' ? <Looks />
            : page === 'animations' ? <Animations />
            : page === 'voices' ? <Voices />
            : page === 'media' ? <Media />
            : page === 'check' ? <SystemCheck />
            : <SettingsView />}
          </Suspense>
        </main>
      </div>
      <Suspense fallback={null}>
        {open === 'new' && <NewVideo close={() => setOpen(undefined)} />}
        {open === 'tasks' && <Queue setJobs={setJobs} close={() => setOpen(undefined)} />}
      </Suspense>
      {open === 'quit' && <Confirm title="Quit while it is working?" text="The running task stops and anything waiting is dropped. Finished files stay." yes="Stop and quit" no="Keep working" onYes={() => void call.quit()} close={() => setOpen(undefined)} />}
      <div className="toasts" role="status">
        {toast && (
          <div className={`toast ${toast.bad ? 'bad' : ''}`}>
            <span>{toast.text}</span>
            <Button look="quiet" onClick={() => setToast(undefined)}>Close</Button>
          </div>
        )}
      </div>
    </AppCtx.Provider>
  );
};
