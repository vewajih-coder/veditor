import {convertFileSrc, invoke} from '@tauri-apps/api/core';
import {useCallback, useEffect, useState} from 'react';
import modesFile from '../shared/modes.json';
import {useApp} from './App';
import type {HeadData} from './Head';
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
};

export type Check = {id: string; ok: boolean; detail: string; fix: string | null};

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
  created: number;
  started: number | null;
  finished: number | null;
};

export type HeadStep = 'add' | 'prepare' | 'transcript' | 'takes' | 'render';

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

export const looks: Theme[] = Object.values(themes);
const stills = import.meta.glob<string>('./assets/looks/*.jpg', {eager: true, query: '?url', import: 'default'});
/** A real rendered frame in this look (engine/look-stills.mjs). */
export const lookImage = (name: string) => stills[`./assets/looks/${lookOf(name).name}.jpg`];
export const lookName = (name: string) => {
  const words = name.replace(/^ae-/, '').replaceAll('-', ' ');
  return words[0].toUpperCase() + words.slice(1);
};
/** How a look looks and moves, in plain words. */
export const lookAbout = (name: string) => (name ? lookOf(name).about ?? '' : '');
export const formats = [{id: '16:9', label: '16:9 landscape'}, {id: '9:16', label: '9:16 vertical'}];
export const toggled = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
export const lookOf = (name: string): Theme => themes[name] ?? looks[0];

export const voices = [
  {id: 'am_michael', label: 'Michael', accent: 'American English'},
  {id: 'am_fenrir', label: 'Fenrir', accent: 'American English'},
  {id: 'af_heart', label: 'Heart', accent: 'American English'},
  {id: 'af_bella', label: 'Bella', accent: 'American English'},
  {id: 'bm_george', label: 'George', accent: 'British English'},
  {id: 'bf_emma', label: 'Emma', accent: 'British English'},
];

export const call = {
  settings: () => invoke<Found>('get_settings'),
  saveSettings: (settings: Settings) => invoke<Found>('save_settings', {settings}),
  setProjectsDir: (path: string, moveExisting: boolean) => invoke<{found: Found; moved: number; left: string[]}>('set_projects_dir', {path, moveExisting}),
  check: (id: string) => invoke<Check>('run_check', {id}),
  fix: (id: string) => invoke<Job | null>('fix', {id}),
  projects: () => invoke<Entry[]>('list_projects'),
  create: (input: Pick<Project, 'name' | 'mode' | 'formats' | 'look' | 'voice' | 'minutes'>) => invoke<Entry>('create_project', {input}),
  open: (path: string) => invoke<Entry>('open_project', {path}),
  save: (path: string, project: Project) => invoke<Entry>('save_project', {path, project}),
  recycle: (path: string) => invoke<void>('recycle_project', {path}),
  testVideo: () => invoke<Job>('make_test_video'),
  voiceSample: (voice: string) => invoke<Job>('make_voice_sample', {voice}),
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
  return minutes < 1 ? `${Math.round(minutes * 60)} sec` : `${minutes} min`;
};

/** Every project, newest first. Reads the folder again whenever a task ends. */
export const useProjects = (): [Entry[] | undefined, () => void] => {
  const {jobs, attempt, found} = useApp();
  const [list, setList] = useState<Entry[]>();
  const refresh = useCallback(() => void attempt(call.projects).then((l) => setList(l ?? [])), [attempt]);
  const ended = jobs.filter((j) => j.finished).length;
  useEffect(refresh, [refresh, ended, found.settings.projectsDir]);
  return [list, refresh];
};
