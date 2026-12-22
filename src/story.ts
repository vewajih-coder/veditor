// What the Research, Script and Storyboard pages share: the files behind them, saved while he types, and the steps that make them.
import {useCallback, useEffect, useRef, useState} from 'react';
import {call, videoKind, type Job, type Media, type Project, type ProviderId, type Way} from './api';
import {useApp} from './App';
import type {Effect, Music} from '../engine/src/story/sound';
import type {PreviewNote} from '../engine/src/project-file';
import type {NameTitle} from '../engine/src/story/types';

export type Word = {word: string; start: number; end: number};
export type Fact = {id: string; claim: string; number: string; kind: 'measured' | 'claimed'; source: string; publisher: string; url: string; date: string; note: string; his: boolean; use: boolean};
export type ResearchData = {
  made: number; summary: string; facts: Fact[]; hooks: string[]; hook: number | null; metaphor: string; useMetaphor: boolean;
  outline: {name: string; seconds: number; points: string[]; facts: string[]}[]; gaps: string[];
  read?: {at: string; ok: boolean; why?: string}[]; dug?: {asked: string; found: number}; approved: number | null;
};
/** A line of a transcript with time codes also has its own times. */
export type Line = {id: string; text: string; facts: string[]; start?: number; end?: number; words?: Word[]; /** Who says it, when it is not the narrator. */ speaker?: string};
export type Section = {id: string; name: string; lines: Line[]; before?: Line[]};
export type ScriptData = {made: number; title: string; sections: Section[]; locked: number | null; from?: MadeFrom; cast?: {name: string; look: string; voice: string}[]; /** Other first lines to open with. */ hooks?: string[]; /** What the read-over changed. */ notes?: string[]; timed?: {kind: 'words' | 'blocks'; words: number; end: number; frames: boolean; media: string}};
export type Checked = {id: string; text: string; verdict: 'ok' | 'wrong' | 'unsure'; why: string; better: string; source: string; publisher: string; url: string; date: string};
export type Scene = {
  id: string; lines: string[]; text: string; start: number; end: number; type: string; track: string; props: Record<string, any>; idea: string;
  state: 'open' | 'approved'; note: string; warn: string; asked?: string; before?: Pick<Scene, 'type' | 'props' | 'idea' | 'track'>; stills?: Record<string, string>;
};
export type Board = {made: number; scenes: Scene[]; /** The plan's titles, lists and pictures, on their own tracks over the scenes. */ layers?: Scene[]; approved: number | null; from?: MadeFrom; drawn?: {look: string; palette?: string | null; captions: boolean; subtitles?: unknown; formats: string[]}};
/** The Animation plan, written by studio/plan.py. */
export type MomentKind = 'act' | 'style' | 'borrowed' | 'new';
export type Need = {do: 'build' | 'research' | 'download'; what: string; size: string};
export type Moment = {id: string; first: number; last: number; start: number; end: number; line: string; what: string; kind: MomentKind; uses: string | null; reason: string; reuse: string[]; needs: Need[]; skills: string[]; animation?: string; failed?: string};
export type TrackId = 'intro' | 'story' | 'lists' | 'titles' | 'images' | 'captions' | 'sfx';
export type PlanTrack = {label: string; layer: 'alpha' | 'full'; items: Moment[]; approved: number | null; on: boolean};
export type Plan = {
  made: number; approved: number | null; understood: string[]; corrections: string[]; /** How many of his past notes on this kind of video it used. */ learned?: {kind: string; count: number}; missing: {what: string; why: string; fix: string}[];
  tracks: Partial<Record<TrackId, PlanTrack>>; summary: {moments: number; new: number; build: number; research: number; downloads: {what: string; size: string}[]};
  minutes: number | null; from?: MadeFrom; autoApprove: boolean; before?: Plan['tracks'];
};
/** What a step was made from, as made_from() in studio/story.py writes it. */
export type MadeFrom = {kind: string; direction?: string; scriptDirection?: string; animDirection?: string};
const said = (x?: string) => (x ?? '').split(/\s+/).filter(Boolean).join(' ');
const named = {kind: 'the kind of video', direction: 'the direction', scriptDirection: 'the script direction', animDirection: 'the animation direction'} as const;
/** What changed in the project since a step was made from it, in words. Empty: it is up to date. Old files without `from` are left alone. */
export const changedSince = (from: MadeFrom | undefined, p: Project, keys: ('direction' | 'scriptDirection' | 'animDirection')[]): string[] =>
  !from ? [] : [...(from.kind !== videoKind(p) ? ['kind' as const] : []), ...keys.filter((k) => said(from[k]) !== said(p[k]))].map((k) => named[k]);
/** What was taken from his media library for a picture, and why. Written by studio/suggest.py. */
export type LibraryPick = {path: string; name: string; about: string; reason: string};
export type Suggestion = {size?: [number, number]; url: string; title: string; kind: 'image' | 'video'; thumb: string; site: string; licence: string};
export type CutName = 'main' | 'vertical';
/** The moving tracks, made by studio/film.py. */
export type FilmLine = {id: string; text: string; start: number; end: number; new?: boolean; take?: string; seconds?: number; trim?: [number, number]; shown?: string; say?: Say};
/** How one line is said, on top of the settings of the whole voice. */
export type Say = {speed?: number; pitch?: number; before?: number; after?: number; strong?: number[]; way?: Way};
export type FilmScene = Pick<Scene, 'id' | 'lines' | 'text' | 'start' | 'end' | 'type' | 'track' | 'props' | 'idea'> & {show?: 'full' | 'beside'};
export type Film = {
  version: number; parent: number | null; made: number; why: string; board: number; duration: number;
  lines: FilmLine[]; words: Word[]; scenes: FilmScene[]; layers?: FilmScene[]; names: NameTitle[]; notes: PreviewNote[]; approved: Record<string, number>;
  voice: {name: string; speed: number; pitch: number; gap: number; way?: Way} | null; sound: string | null; music?: Music | null; effects?: Effect[]; footage: {file: string; face: 'left' | 'centre' | 'right'} | null;
  check: {at: number; flashes: {shape: string; start: number; end: number}[]} | null; looked?: {version: number; found: number; by: string};
};
/** `approved` and `tracks`: which tracks are approved, and which ones have something on them. */
export type FilmVersion = Pick<Film, 'version' | 'parent' | 'made' | 'why'> & {approved: string[]; tracks?: string[]};
/** One finished export in a folder of its own. Written by studio/export.py, newest first. */
export type Exported = {at: number; cut: CutName; version: number; why: string; folder: string; files: {file: string; what: string; shape: string; bytes: number}[]; flashes: {shape: string; start: number; end: number}[]; credits: boolean};
export type StoryFile = 'research' | 'script' | 'script-vertical' | 'board' | 'board-vertical' | 'plan' | 'plan-vertical' | 'film' | 'film-vertical';
export type StoryStep = 'take' | 'research' | 'dig' | 'script' | 'section' | 'check' | 'board' | 'redo' | 'change' | 'pictures' | 'suggest' | 'match' | 'page' | 'film' | 'voice' | 'sounds' | 'revise' | 'look' | 'flash' | 'export' | 'social' | 'analyze' | 'approve' | 'make' | 'newanim';
export type StoryData = {
  research: ResearchData | null; script: ScriptData | null; 'script-vertical': ScriptData | null; board: Board | null; 'board-vertical': Board | null; plan: Plan | null; 'plan-vertical': Plan | null;
  check: {made: number; lines: Checked[]} | null; suggestions: Record<string, {search: string; kind: string; found: Suggestion[]; library?: LibraryPick}> | null;
  transcript: {words: Word[]}[] | Word[] | Record<string, unknown> | null; head: unknown; media: Media[];
  /** What the last "Want changes?" box did. */
  changed: {at: number; tab: string; note: string; changed: string; set?: Partial<Project>} | null;
  film: Film | null; 'film-vertical': Film | null; versions: Record<CutName, FilmVersion[]>; smallFootage: boolean; exports: Exported[];
};

/** The versions with a script of their own. The same rule as cuts() in studio/story.py. */
export const cutsOf = (p: Project): CutName[] => (p.mode === 'topic' && p.formats.length === 2 && p.vertical?.minutes && p.vertical.minutes !== p.minutes ? ['main', 'vertical'] : ['main']);
export const fileOf = <T extends 'script' | 'board' | 'plan' | 'film'>(what: T, cut: CutName) => (cut === 'vertical' ? `${what}-vertical` : what) as T;

export type Story = {
  data?: StoryData;
  /** A step of this project that waits or runs. Nothing can be changed meanwhile. */
  live?: Job;
  /** The last step that ended, for its problem or its notice. */
  last?: Job;
  edit: <K extends StoryFile>(name: K, value: NonNullable<StoryData[K]>) => void;
  save: () => Promise<boolean>;
  run: (step: StoryStep, cut?: CutName | 'both', ask?: Record<string, unknown>) => Promise<boolean>;
  reload: () => Promise<void>;
  problem: string;
  /** Another AI for the next step only. */
  ai: '' | ProviderId;
  setAi: (a: '' | ProviderId) => void;
};

export const useStory = (path: string, saveProject: () => Promise<boolean>): Story => {
  const {attempt, jobs} = useApp();
  const [data, setData] = useState<StoryData>();
  const [problem, setProblem] = useState('');
  const [ai, setAi] = useState<'' | ProviderId>('');
  const changed = useRef(new Map<StoryFile, unknown>());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const saving = useRef<Promise<boolean>>(Promise.resolve(true));

  const save = useCallback(() => {
    clearTimeout(timer.current);
    return (saving.current = saving.current.then(async () => {
      for (const [name, value] of changed.current) {
        try {
          await call.saveStory(path, name, value);
          // Typed on while it was saving: that is saved next time.
          if (changed.current.get(name) === value) changed.current.delete(name);
          setProblem('');
        } catch (e) {
          setProblem(String(e));
          return false;
        }
      }
      return true;
    }));
  }, [path]);
  const edit: Story['edit'] = (name, value) => {
    changed.current.set(name, value);
    setData((d) => d && {...d, [name]: value});
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 500);
  };
  const reload = useCallback(async () => {
    const d = await attempt(() => call.story(path));
    if (d) setData({...d, ...Object.fromEntries(changed.current)});
  }, [path, attempt]);

  const own = jobs.filter((j) => j.project === path && j.kind.startsWith('story-'));
  const live = own.find((j) => !j.finished);
  const last = [...own].reverse().find((j) => j.finished);
  useEffect(() => void reload(), [reload, last?.id]);

  const run: Story['run'] = async (step, cut = 'both', ask = {}) => {
    if (!(await save()) || !(await saveProject())) return false;
    const j = await attempt(() => call.runStory(path, step, cut, {...ask, ai}));
    if (j) setAi('');
    return !!j;
  };
  return {data, live, last, edit, save, run, reload, problem, ai, setAi};
};

export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
