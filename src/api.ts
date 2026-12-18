import {convertFileSrc, invoke} from '@tauri-apps/api/core';
import {useCallback, useEffect, useState} from 'react';
import modesFile from '../shared/modes.json';
import {useApp} from './App';
import type {HeadData} from './Head';
import type {Look, SavedLook} from '../engine/src/look';
import {themes, type Theme} from '../engine/src/theme';

export type Settings = {
  projectsDir: string;
  outputDir: string;
  fontsDir: string;
  mediaDir: string;
  modelsDir: string;
  voicesDir: string;
  engineDir: string;
  python: string;
  node: string;
  claude: string;
  defaultLook: string;
  defaultVoice: string;
  useGpu: boolean;
  /** null: on by itself once every model is here. */
  offline: boolean | null;
  lastProject: string;
  checkedOnce: boolean;
  sidebarCollapsed: boolean;
};

export type Found = {
  version: string;
  settings: Settings;
  home: string;
  suggestedProjects: string;
  fonts: string;
  models: string;
  voices: string | null;
  engine: string | null;
  python: string | null;
  node: string | null;
  claude: string | null;
  checks: string[];
  /** Optional engines that are installed. */
  engines: string[];
  /** Whether Offline mode is on now. */
  offline: boolean;
};

export type Check = {id: string; ok: boolean; detail: string; fix: string | null; fit: Fit | null};

export type Project = {
  name: string;
  mode: string;
  formats: string[];
  minutes: number | null;
  look: string;
  voice: string;
  captions: boolean;
  tracks: string[];
  stage: string;
  direction: string;
  /** The vertical version has its own length, chosen for one platform. */
  vertical?: {platform: string; minutes: number | null} | null;
  created: number;
  modified: number;
};

export type Entry = {path: string; project: Project; thumb: string | null; video: string | null};

export type Job = {
  id: number;
  kind: string;
  title: string;
  lane: 'gpu' | 'light';
  project: string | null;
  status: 'queued' | 'running' | 'done' | 'failed' | 'cancelled';
  progress: number;
  stage: string;
  result: string | null;
  error: string | null;
  /** The model it stopped for. */
  missing: string | null;
  created: number;
  started: number | null;
  finished: number | null;
};

export type HeadStep = 'add' | 'prepare' | 'transcript' | 'takes' | 'render';

export type Fit = {level: 'good' | 'slow' | 'no'; title: string; why: string};
/** One speech or voice engine: shared/engines.json plus what was found on this PC. */
export type Engine = {
  id: string;
  name: string;
  optional: boolean;
  untested?: boolean;
  sizeGb: number;
  need: {vram: number; ram: number; disk: number};
  does: string;
  when: string;
  licence: string;
  sources: {label: string; url: string}[];
  state: 'ready' | 'partly' | 'missing';
  detail: string;
  fit: Fit;
};
export type EngineReport = {pc: {gpu: string; vram: number; useGpu: boolean; ram: number; disk: number; windows: string}; engines: Engine[]};

/** A recording for a cloned voice, and what is said in it. Empty text is written down first. */
export type Part = {file: string; text: string};

/** Something Clean up may remove. */
export type Junk = {path: string; group: string; name: string; bytes: number; project: string | null};

export type Stage = {id: string; label: string; phase: number; gate?: boolean; about: string};
export type Mode = {id: string; label: string; about: string; stages: string[]; tracks: string[]};

/** Kinds of video are data: add one in shared/modes.json and every screen picks it up. */
export const modes = modesFile.modes as Mode[];
export const stages = modesFile.stages as Stage[];
export const tracks = modesFile.tracks as {id: string; label: string}[];
export const modeOf = (id: string) => modes.find((m) => m.id === id) ?? modes[0];
export const stageOf = (id: string) => stages.find((s) => s.id === id) ?? stages[0];

export type Voice = {id: string; label: string; about: string; sample?: string; own?: boolean};
type Profile = {id: string; name: string; seconds?: number; made?: number; sample: string | null};

/** Looks and voices he made, and the engines he added. Read by the functions below, filled by the app when they change. */
let library = {looks: [] as SavedLook[], voices: [] as Voice[], engines: [] as string[], fonts: ''};
export const loadLibrary = async () => {
  const [found, saved, clones] = await Promise.all([call.settings(), invoke<SavedLook[]>('list_looks'), invoke<Profile[]>('list_voices')]);
  library = {
    looks: saved,
    voices: clones.map((v) => ({id: v.id, label: v.name, about: 'Your cloned voice, English', own: true, sample: v.sample ? fileUrl(v.sample, v.made ?? 0) : undefined})),
    engines: found.engines,
    fonts: `${found.settings.projectsDir}\\_VEditor\\looks\\fonts\\`,
  };
  return found;
};

export const savedLook = (name: string) => library.looks.find((l) => l.id === name);
/** The look as it came with the app, also when he changed it. */
export const originalLook = (name: string): Theme | undefined => themes[name];
/** His own first, then the built-in ones with his changes. */
export const looks = (): Theme[] => [...library.looks.filter((l) => !themes[l.id]).map((l) => l.theme), ...Object.values(themes).map((t) => savedLook(t.name)?.theme ?? t)];
export const lookGroups = ['Your own looks', 'Built in', 'From your Premiere presets'] as const;
export const lookGroup = (name: string) => lookGroups[!themes[name] ? 0 : name.startsWith('ae-') ? 2 : 1];
/** Font files are kept as names. The window needs their address. */
export const withFontFiles = (t: Theme): Theme => (t.fontFiles?.length ? {...t, fontFiles: t.fontFiles.map((f) => ({...f, file: convertFileSrc(library.fonts + f.file)}))} : t);
const stills = import.meta.glob<string>('./assets/looks/*.jpg', {eager: true, query: '?url', import: 'default'});
/** A real rendered frame in this look (engine/look-stills.mjs). His own looks and changed ones have none and are drawn live. */
export const lookImage = (name: string): string | undefined => (savedLook(name) ? undefined : stills[`./assets/looks/${name}.jpg`]);
export const lookName = (name: string) => {
  if (!name) return 'No look yet';
  const own = savedLook(name)?.name;
  if (own) return own;
  const words = name.replace(/^ae-/, '').replaceAll('-', ' ');
  return words[0].toUpperCase() + words.slice(1);
};
/** How a look looks and moves, in plain words. */
export const lookAbout = (name: string) => {
  const own = savedLook(name);
  // The words of a built-in look name its own colours, which may no longer be true.
  if (own) return `${themes[name] ? 'With your changes' : 'Made by you'}. ${own.fonts.heading.family} titles, moving like ${lookName(own.base) === own.name ? 'the original' : lookName(own.base)}.`;
  return name ? lookOf(name).about ?? '' : '';
};
export const formats = [{id: '16:9', label: '16:9 landscape'}, {id: '9:16', label: '9:16 vertical'}];
export const toggled = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
export const lookOf = (name: string): Theme => savedLook(name)?.theme ?? themes[name] ?? Object.values(themes)[0];

const samples = import.meta.glob<string>('./assets/voices/*.mp3', {eager: true, query: '?url', import: 'default'});
const kokoro: Voice[] = [
  ['am_michael', 'Michael', 'American'], ['am_fenrir', 'Fenrir', 'American'], ['af_heart', 'Heart', 'American'],
  ['af_bella', 'Bella', 'American'], ['bm_george', 'George', 'British'], ['bf_emma', 'Emma', 'British'],
].map(([id, label, accent]) => ({id, label, about: `Kokoro, ${accent} English`, sample: samples[`./assets/voices/${id}.mp3`]}));
/** His clones first, then the built-in voices, then the same ones on the processor when that engine is installed. */
export const voices = (): Voice[] => [
  ...library.voices,
  ...kokoro,
  ...(library.engines.includes('kokoro-cpu') ? kokoro.map((v) => ({...v, id: `cpu-${v.id}`, label: `${v.label} (CPU)`, about: v.about.replace('Kokoro', 'Kokoro (CPU)')})) : []),
];
export const voiceOf = (id: string) => voices().find((v) => v.id === id);

export const call = {
  settings: () => invoke<Found>('get_settings'),
  saveSettings: (settings: Settings) => invoke<Found>('save_settings', {settings}),
  setProjectsDir: (path: string, moveExisting: boolean) => invoke<{found: Found; moved: number; left: string[]}>('set_projects_dir', {path, moveExisting}),
  check: (id: string) => invoke<Check>('run_check', {id}),
  fix: (id: string) => invoke<Job | null>('fix', {id}),
  projects: () => invoke<Entry[]>('list_projects'),
  create: (input: Pick<Project, 'name' | 'mode' | 'formats' | 'look' | 'voice' | 'minutes' | 'direction' | 'vertical'>) => invoke<Entry>('create_project', {input}),
  open: (path: string) => invoke<Entry>('open_project', {path}),
  save: (path: string, project: Project) => invoke<Entry>('save_project', {path, project}),
  recycle: (path: string) => invoke<void>('recycle_project', {path}),
  testVideo: () => invoke<Job>('make_test_video'),
  saveLook: (look: Look & {theme: Theme}) => invoke<string>('save_look', {look}),
  recycleLook: (id: string) => invoke<void>('recycle_look', {id}),
  addFont: (path: string) => invoke<string>('add_font', {path}),
  installedFonts: () => invoke<string[]>('installed_fonts'),
  renameVoice: (id: string, name: string) => invoke<void>('rename_voice', {id, name}),
  recycleVoice: (id: string) => invoke<void>('recycle_voice', {id}),
  keepRecording: (sound: ArrayBuffer) => invoke<string>('keep_recording', sound),
  cloneVoice: (name: string, parts: Part[]) => invoke<Job>('clone_voice', {name, parts}),
  engines: (only?: string[]) => invoke<EngineReport>('list_engines', {only}),
  installEngine: (id: string) => invoke<Job>('install_engine', {id}),
  removeEngine: (id: string) => invoke<void>('remove_engine', {id}),
  sample: () => invoke<Job>('make_sample_project'),
  junk: () => invoke<Junk[]>('list_junk'),
  clean: (paths: string[]) => invoke<{bytes: number; count: number; failed: string[]}>('clean_junk', {paths}),
  head: (path: string) => invoke<HeadData>('read_head', {path}),
  saveHead: (path: string, cut: unknown) => invoke<void>('save_head', {path, cut}),
  runHead: (path: string, step: HeadStep, file?: string) => invoke<Job>('run_head', {path, step, file}),
  jobs: () => invoke<Job[]>('list_jobs'),
  cancel: (id: number) => invoke<void>('cancel_job', {id}),
  clear: () => invoke<Job[]>('clear_jobs'),
  log: (id: number) => invoke<string>('job_log', {id}),
  reveal: (path: string) => invoke<void>('reveal', {path}),
  diagnostics: () => invoke<string>('diagnostics'),
  quit: () => invoke<void>('quit'),
};

/** A file on this PC as something the window can show. `stamp` makes a re-rendered file load again. */
export const fileUrl = (path: string, stamp: number) => `${convertFileSrc(path)}?v=${stamp}`;

export const ago = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (m < 60 * 24) return `${Math.round(m / 60)} h ago`;
  return new Date(ms).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'});
};

export const length = (minutes: number | null) => {
  if (!minutes) return 'Length not set';
  return minutes < 1 || minutes % 0.5 ? `${Math.round(minutes * 60)} sec` : `${minutes} min`;
};

/** The landscape length when there is one, else the vertical one. */
export const lengthOf = (p: Project) => length(p.formats.includes('16:9') ? p.minutes : p.vertical?.minutes ?? null);

/** Every project, newest first. Reads the folder again whenever a task ends. */
export const useProjects = (): [Entry[] | undefined, () => void] => {
  const {jobs, attempt, found} = useApp();
  const [list, setList] = useState<Entry[]>();
  const refresh = useCallback(() => void attempt(call.projects).then((l) => setList(l ?? [])), [attempt]);
  const ended = jobs.filter((j) => j.finished).length;
  useEffect(refresh, [refresh, ended, found.settings.projectsDir]);
  return [list, refresh];
};
