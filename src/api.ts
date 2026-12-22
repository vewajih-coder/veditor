import type {Sfx} from '../engine/src/story/sound';
import type {MyTitleStyle, TitleSet} from '../engine/src/story/titleset';
import {convertFileSrc, invoke} from '@tauri-apps/api/core';
import {useCallback, useEffect, useState} from 'react';
import modesFile from '../shared/modes.json';
import {useApp} from './App';
import type {HeadData} from './Head';
import type {Look, SavedLook, SubtitleStyle} from '../engine/src/look';
import type {Source} from '../engine/src/project-file';
import {styles} from '../engine/src/styles';
import {resolveTheme, themeOfStyle, themes, type Theme} from '../engine/src/theme';
import type {CutName, StoryData, StoryFile, StoryStep, Word} from './story';

export type Settings = {
  projectsDir: string;
  outputDir: string;
  fontsDir: string;
  mediaDir: string;
  modelsDir: string;
  voicesDir: string;
  musicDir: string;
  soundsDir: string;
  engineDir: string;
  python: string;
  node: string;
  claude: string;
  codex: string;
  /** Which AI does the thinking. Empty: not chosen yet, which means Claude. */
  ai: '' | ProviderId;
  aiFallback: boolean;
  defaultLook: string;
  /** Other colours and fonts on the default style. */
  defaultPalette: string;
  defaultSubtitles: SubtitleStyle | null;
  defaultVoice: string;
  /** Ways of speaking he saved under a name. */
  ways: Way[];
  defaultSfx: Sfx;
  useGpu: boolean;
  /** null: on by itself once every model is here. */
  offline: boolean | null;
  lastProject: string;
  checkedOnce: boolean;
  sidebarCollapsed: boolean;
  /** Confirmation dialogs he asked not to see again. */
  skipConfirm?: string[];
  /** The app's own screens only, never the videos. */
  appMotion: AppMotion;
  /** The computer does not sleep while a task runs. */
  keepAwake: boolean;
  makeAtOnce?: number;
  checkAnimations?: boolean;
  checkRounds?: number;
  /** More folders of his media library, beside the media folder. Only read. */
  libraryDirs?: string[];
  /** His reference folders (notes, rules, SOPs, pictures). Only read. */
  referenceDirs?: string[];
  /** Pictures and clips picked from the library are copied into the project. Off: used where they are. */
  copyPicked?: boolean;
};

export type AppMotion = 'system' | 'full' | 'reduced' | 'off';

export type ProviderId = 'claude' | 'codex';
export type Provider = {id: ProviderId; name: string; installed: boolean; signedIn: boolean; detail: string};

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
  codex: string | null;
  checks: string[];
  /** Optional engines that are installed. */
  engines: string[];
  /** Whether Offline mode is on now. */
  offline: boolean;
};

export type Check = {id: string; ok: boolean; installed: boolean; detail: string; path: string | null; fix: string | null; fit: Fit | null};
/** What the maker of a part offers now. `can`: the Update button can do it. */
export type Newest = {id: string; current: string; latest: string; newer: boolean; can: boolean; note: string};

export type Project = {
  name: string;
  mode: string;
  formats: string[];
  minutes: number | null;
  /** The animation style. */
  look: string;
  /** Its own style for the opening, about 30 seconds, on the Intro track. Empty: the same style throughout. */
  hookLook?: string;
  /** The Titles tab: one look and one way in for every title, and what each title changes. */
  titles?: TitleSet | null;
  /** Other colours and fonts than the style's own. */
  palette?: string;
  voice: string;
  /** How the voice reads it. Left out: as it is. */
  way?: Way | null;
  captions: boolean;
  /** Left out: as the style has them. */
  subtitles?: SubtitleStyle | null;
  /** Over his recording: graphics fill the screen like B-roll (default), or sit on cards beside him. */
  broll?: 'full' | 'beside';
  /** How much is on screen at once. Left out: calm. */
  busy?: 'calm' | 'normal' | 'busy';
  /** False: subtitles without punctuation. */
  punctuation?: boolean;
  /** What to read before the research. */
  sources?: Source[];
  /** Names and words the transcript often gets wrong. */
  names?: string;
  /** What the script is written and read in. Left out: English. */
  language?: 'Urdu' | '';
  /** What happens with the sound effects. Empty: on their own track. */
  sfx?: Sfx;
  /** The AI for this project, when not the one from Settings. */
  ai?: '' | ProviderId;
  tracks: string[];
  stage: string;
  direction: string;
  /** What kind of video it is: explainer, story, news, tutorial, list or own. Left out: from the mode. */
  kind?: string;
  /** Only for the script, and only for the storyboard. They come after the direction of the whole video. */
  scriptDirection?: string;
  animDirection?: string;
  /** A story is researched only when he asks. */
  researchStory?: boolean;
  /** The voice of each character by name ("Narrator" for the telling). Missing: the video's voice. */
  castVoices?: Record<string, string>;
  /** A purely animated video: no captions, titles, labels or any words on screen. */
  noText?: boolean;
  /** What he gave the start box for a script: the words or the file. The Script page fills itself in with it. */
  start?: {text?: string; file?: string};
  /** When the last change from the brief's change box was put in. */
  changedAt?: number;
  /** The vertical version has its own length, chosen for one platform. */
  vertical?: {platform: string; minutes: number | null} | null;
  created: number;
  modified: number;
};

export type Entry = {path: string; project: Project; thumb: string | null; /** The newest finished one in 16:9, and in 9:16. */ video: string | null; vertical: string | null};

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
  /** Something to know although it went on, such as the other AI taking over. */
  notice: string | null;
  created: number;
  started: number | null;
  finished: number | null;
};

/** A transcript made on the Transcribe page. `p` is how sure Whisper was of a word. */
export type Transcript = {id: string; name: string; folder: string; media: string; mediaThere: boolean; language: string; exact: boolean; long: number; made: number; words: (Word & {p?: number})[]};
/** Something he linked to a project. */
export type Media = {file: string; kind: 'image' | 'video'; from: string; link: string; licence: string; scene: string; at: number};
/** One file of his media library, as the index describes it. `thumbs` are full paths. */
export type LibraryFile = {path: string; kind: 'image' | 'video'; name?: string; about?: string; mood?: string; people?: string; objects?: string[]; text?: string; seconds?: number; size?: [number, number]; thumbs: string[]};
export type Library = {count: number; at: number | null; roots: string[] | null; files: LibraryFile[]};
export type FoundSound = {path: string; name: string; modified: number};
export type FoundMedia = {path: string; name: string; kind: 'image' | 'video'; modified: number};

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
  /** The rules he has to agree to before it is downloaded, and the same in one line. */
  rules?: string[];
  short?: string;
  sources: {label: string; url: string}[];
  state: 'ready' | 'partly' | 'missing';
  detail: string;
  fit: Fit;
  /** What it takes on this disk. */
  bytes: number;
};
export type EngineReport = {pc: {gpu: string; vram: number; useGpu: boolean; ram: number; disk: number; windows: string}; engines: Engine[]};

/** A recording for a cloned voice, and what is said in it. Empty text is written down first. */
export type Part = {file: string; text: string; language: string};

/** Something Clean up may remove. */
export type Junk = {path: string; group: string; name: string; bytes: number; project: string | null};

export type Stage = {id: string; label: string; phase: number; gate?: boolean; about: string; /** What the step does, and what changes when it is changed. */ does: string; changes: string};
export type Mode = {id: string; label: string; about: string; stages: string[]; tracks: string[]};

/** Kinds of video are data: add one in shared/modes.json and every screen picks it up. */
export const modes = modesFile.modes as Mode[];
export const stages = modesFile.stages as Stage[];
export const tracks = modesFile.tracks as {id: string; label: string}[];
export const modeOf = (id: string) => modes.find((m) => m.id === id) ?? modes[0];
export const stageOf = (id: string) => stages.find((s) => s.id === id) ?? stages[0];
export type VideoKind = {id: string; label: string; about: string};
export const kinds = modesFile.kinds as VideoKind[];
/** The same rule as kind_of() in studio/story.py. */
export const videoKind = (p: Pick<Project, 'kind' | 'mode'>) => (kinds.some((k) => k.id === p.kind) ? p.kind! : p.mode === 'topic' ? 'explainer' : 'own');
/** The steps of this project. A story leaves out research unless he asks for it, as researched() in studio/story.py. */
export const stagesFor = (p: Pick<Project, 'kind' | 'mode' | 'researchStory'>) => modeOf(p.mode).stages.filter((s) => s !== 'research' || videoKind(p) !== 'story' || !!p.researchStory);

/** A way of speaking: shared/ways.json, and his own. speed 1, pitch 0 and lively 0.5 change nothing. */
export type Way = {id: string; label: string; speed: number; pitch: number; gap: number; lively: number};
export type Voice = {/** The ways he recorded for it: calm, and calm-ur for Urdu. */ ways?: string[]; id: string; label: string; about: string; sample?: string; own?: boolean; notes?: string};
type Profile = {ways?: string[]; id: string; name: string; seconds?: number; made?: number; tested?: number; notes?: string; sample: string | null};

/** Looks and voices he made, and the engines he added. Read by the functions below, filled by the app when they change. */
let library = {looks: [] as SavedLook[], voices: [] as Voice[], engines: [] as string[], fonts: ''};
export const loadLibrary = async () => {
  const [found, saved, clones] = await Promise.all([call.settings(), invoke<SavedLook[]>('list_looks'), invoke<Profile[]>('list_voices')]);
  library = {
    looks: saved,
    voices: clones.map((v) => ({id: v.id, label: v.name, about: found.engines.includes('omnivoice') ? 'Your cloned voice, speaks English and Urdu' : 'Your cloned voice, speaks English', own: true, notes: v.notes, ways: v.ways, sample: v.sample ? fileUrl(v.sample, v.tested ?? v.made ?? 0) : undefined})),
    engines: found.engines,
    fonts: `${found.settings.projectsDir}\\_VEditor\\looks\\fonts\\`,
  };
  return found;
};

/** Is this optional engine installed? */
export const hasEngine = (id: string) => library.engines.includes(id);

export const savedLook = (name: string) => library.looks.find((l) => l.id === name);

/** A style is how things are drawn and move. A set is only colours and fonts, to put on any style. */
export type Kind = 'style' | 'set';
export const kindOf = (name: string): Kind => {
  const own = savedLook(name);
  return (own ? own.kind ?? (styles[own.base] ? 'style' : 'set') : themes[name] ? 'set' : 'style');
};
/** The original of a built-in style or set, also when he changed it. */
export const originalLook = (name: string): Theme | undefined => themeOfStyle(name) ?? themes[name];
export const lookOf = (name: string): Theme => savedLook(name)?.theme ?? originalLook(name) ?? themeOfStyle('clean')!;
const builtIn = (kind: Kind) => (kind === 'style' ? Object.keys(styles) : Object.keys(themes));
const mine = (kind: Kind) => library.looks.filter((l) => !originalLook(l.id) && kindOf(l.id) === kind).map((l) => l.id);
/** Every style, or every set of colours and fonts: his own first. */
export const namesOf = (kind: Kind) => [...mine(kind), ...builtIn(kind)];
export const lookGroups = (kind: Kind): [string, string[]][] => kind === 'style'
  ? [['Your own styles', mine('style')], ['Built in', builtIn('style')]]
  : [['Your own sets', mine('set')], ['Built in', builtIn('set').filter((n) => !n.startsWith('ae-'))], ['From your Premiere presets', builtIn('set').filter((n) => n.startsWith('ae-'))]];
/** Projects from before styles and colours were apart only had a name for both. */
export const splitLook = (p: {look: string; palette?: string}): {look: string; palette: string} => (p.look && !p.palette && kindOf(p.look) === 'set' ? {look: 'clean', palette: p.look} : {look: p.look, palette: p.palette ?? ''});
export const dressedLook = (look: string, palette?: string): Theme => resolveTheme(lookOf(look), palette ? lookOf(palette) : null);
export const styleOf = (name: string) => styles[name] ?? styles[savedLook(name)?.base ?? ''];

/** Font files are kept as names. The window needs their address. */
const address = <T extends {file?: string}>(f: T): T => (f.file && !f.file.includes(':') ? {...f, file: convertFileSrc(library.fonts + f.file)} : f);
export const withFontFiles = (t: Theme): Theme => ({...t, ...(t.fontFiles?.length ? {fontFiles: t.fontFiles.map(address)} : {}), ...(t.subtitles ? {subtitles: withFontFile(t.subtitles)} : {})});
export const withFontFile = (s: SubtitleStyle): SubtitleStyle => ({...s, font: address(s.font)});
const stills = import.meta.glob<string>('./assets/looks/*.jpg', {eager: true, query: '?url', import: 'default'});
/** A real rendered frame (engine/look-stills.mjs). His own and changed ones have none and are drawn live. */
export const lookImage = (name: string): string | undefined => (savedLook(name) ? undefined : stills[`./assets/looks/${name}.jpg`]);
export const lookName = (name: string) => {
  if (!name) return 'No style yet';
  const own = savedLook(name)?.name ?? styles[name]?.name;
  if (own) return own;
  const words = name.replace(/^ae-/, '').replaceAll('-', ' ');
  return words[0].toUpperCase() + words.slice(1);
};
/** How it looks and moves, in plain words. */
export const lookAbout = (name: string) => {
  if (!name) return '';
  const own = savedLook(name);
  if (!own) return styles[name]?.about ?? themes[name]?.about ?? '';
  if (own.about) return own.about;
  return kindOf(name) === 'set' ? `Your own colours, with ${own.fonts.heading.family} for titles.` : `Made by you, from ${lookName(own.base)}.`;
};
export const formats = [{id: '16:9', label: '16:9 landscape'}, {id: '9:16', label: '9:16 vertical'}];
export const toggled = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

const samples = import.meta.glob<string>('./assets/voices/*.mp3', {eager: true, query: '?url', import: 'default'});
const kokoro: Voice[] = [
  ['am_michael', 'Michael', 'American'], ['am_fenrir', 'Fenrir', 'American'], ['af_heart', 'Heart', 'American'],
  ['af_bella', 'Bella', 'American'], ['bm_george', 'George', 'British'], ['bf_emma', 'Emma', 'British'],
].map(([id, label, accent]) => ({id, label, about: `Kokoro, ${accent} English`, sample: samples[`./assets/voices/${id}.mp3`]}));
/** His clones first, then the built-in voices, then the same ones on the processor when that engine is installed. */
/** Voices made from a few words by OmniVoice, for characters who are not his clones. They speak Urdu and English. Non-commercial (CC BY-NC). */
export const designedVoices: Voice[] = [
  {id: 'design:male, middle-aged, low pitch#11', label: 'Man, deep', about: 'Made by OmniVoice'},
  {id: 'design:male, elderly, moderate pitch#23', label: 'Old man', about: 'Made by OmniVoice'},
  {id: 'design:male, middle-aged, high pitch#31', label: 'Man, high', about: 'Made by OmniVoice'},
  {id: 'design:male, young adult, low pitch#5', label: 'Young man', about: 'Made by OmniVoice'},
  {id: 'design:male, child, moderate pitch#7', label: 'Boy', about: 'Made by OmniVoice'},
  {id: 'design:female, child, moderate pitch#3', label: 'Little girl', about: 'Made by OmniVoice'},
  {id: 'design:female, young adult, high pitch#53', label: 'Young woman', about: 'Made by OmniVoice'},
  {id: 'design:female, middle-aged, low pitch#11', label: 'Woman, warm', about: 'Made by OmniVoice'},
];

/** A different voice for every character, from how they look: his clones stay as they are, the rest get the closest designed voice not used yet. */
export const suggestVoices = (cast: {name: string; look?: string}[], given: Record<string, string> = {}): Record<string, string> => {
  const out = {...given};
  const used = new Set(Object.values(out));
  const want = (who: string) => {
    const t = who.toLowerCase();
    if (/\b(kid|boy|child|son)\b/.test(t)) return ['Boy', 'Little girl'];
    if (/\b(girl|daughter)\b/.test(t) && /\b(little|small|kid|child)\b/.test(t)) return ['Little girl', 'Boy'];
    if (/\b(woman|girl|she|her|lady|mother|mom|aunt|wife|dupatta)\b/.test(t)) return ['Young woman', 'Woman, warm'];
    if (/\b(old|elderly|grand|butler|aged)\b/.test(t)) return ['Old man', 'Man, deep'];
    if (/\b(crowd|people|everyone)\b/.test(t)) return ['Young man', 'Woman, warm'];
    if (/\b(round|chef|nervous|shak)/.test(t)) return ['Man, high', 'Young man'];
    return ['Man, deep', 'Young man', 'Man, high', 'Woman, warm'];
  };
  for (const c of [{name: 'Narrator', look: 'calm storyteller woman'}, ...cast]) {
    if (out[c.name]) continue;
    const pick = [...want(`${c.name} ${c.look ?? ''}`), ...designedVoices.map((v) => v.label)].map((l) => designedVoices.find((v) => v.label === l)!).find((v) => !used.has(v.id));
    if (pick) {
      out[c.name] = pick.id;
      used.add(pick.id);
    }
  }
  return out;
};

export const voices = (): Voice[] => [
  ...library.voices,
  ...kokoro,
  ...(library.engines.includes('kokoro-cpu') ? kokoro.map((v) => ({...v, id: `cpu-${v.id}`, label: `${v.label} (CPU)`, about: v.about.replace('Kokoro', 'Kokoro (CPU)')})) : []),
];
export const voiceOf = (id: string) => voices().find((v) => v.id === id);

/** A project whose kind lost the stage it was at, such as research for a script of his own, goes on at the next one. */
const atStage = (e: Entry): Entry => (stagesFor(e.project).includes(e.project.stage) ? e : {...e, project: {...e.project, stage: stagesFor(e.project)[1]}});

/** "Make a new animation": what it shows, and optionally a script line, a reference picture, a note to make it again (`id`). */
export type AnimationAsk = { check?: boolean;about?: string; line?: string; seconds?: number; tall?: boolean; look?: string; reference?: string; note?: string; id?: string; delete?: string};
/** One of My animations, written by studio/made.py. */
/** Check and fix: passed at once, passed after one fix, or handed over with what is still off. */
export type AnimationCheck = {verdict: 'pass' | 'fixed' | 'left'; why: string[]; rounds: number; at: number};
export type MadeAnimation = {id: string; name: string; about: string; line: string; seconds: number; tall: boolean; look?: string; skills: string[]; notes: string[]; made: number; ok: boolean; by?: string; checked?: 'ok' | 'fixed'; check?: AnimationCheck; preview: string | null; still: string | null; folder: string};

export const call = {
  settings: () => invoke<Found>('get_settings'),
  saveSettings: (settings: Settings) => invoke<Found>('save_settings', {settings}),
  setProjectsDir: (path: string, moveExisting: boolean) => invoke<{found: Found; moved: number; left: string[]}>('set_projects_dir', {path, moveExisting}),
  check: (id: string) => invoke<Check>('run_check', {id}),
  /** how: install, update or repair, or agreed for an engine with rules */
  setUp: (id: string, how: string) => invoke<Job | null>('set_up', {id, how}),
  newest: (id: string, current: string) => invoke<Newest>('newest', {id, current}),
  projects: async () => (await invoke<Entry[]>('list_projects')).map(atStage),
  create: (input: Pick<Project, 'name' | 'mode' | 'formats' | 'look' | 'voice' | 'minutes' | 'direction' | 'vertical' | 'language'>) => invoke<Entry>('create_project', {input}),
  open: async (path: string) => atStage(await invoke<Entry>('open_project', {path})),
  save: (path: string, project: Project) => invoke<Entry>('save_project', {path, project}),
  recycle: (path: string) => invoke<void>('recycle_project', {path}),
  testVideo: () => invoke<Job>('make_test_video'),
  saveLook: (look: Look & {theme: Theme}) => invoke<string>('save_look', {look}),
  titleStyles: () => invoke<MyTitleStyle[]>('list_title_styles'),
  saveTitleStyle: (style: Omit<MyTitleStyle, 'id'> & {id?: string}) => invoke<string>('save_title_style', {style}),
  recycleLook: (id: string) => invoke<void>('recycle_look', {id}),
  addFont: (path: string) => invoke<string>('add_font', {path}),
  installedFonts: () => invoke<string[]>('installed_fonts'),
  lookVersions: (id: string) => invoke<{at: number; look: SavedLook}[]>('look_versions', {id}),
  askLook: (look: Look, fonts: string[], text: string) => invoke<Job>('ask_look', {look, bases: {fonts}, text}),
  lookAnswer: (id: number) => invoke<unknown>('look_answer', {id}),
  makeAnimation: (ask: AnimationAsk) => invoke<Job>('make_animation', {ask}),
  listAnimations: () => invoke<MadeAnimation[]>('list_animations'),
  urduFont: () => invoke<string | null>('urdu_font'),
  setUrduFont: (path: string) => invoke<void>('set_urdu_font', {path}),
  updateVoice: (id: string, name: string, notes: string) => invoke<void>('update_voice', {id, name, notes}),
  copyVoice: (id: string) => invoke<string>('copy_voice', {id}),
  sayLine: (id: string, line: string) => invoke<Job>('say_line', {id, line}),
  exportVoice: (id: string, to: string) => invoke<Job>('export_voice', {id, to}),
  importVoice: (file: string) => invoke<Job>('import_voice', {file}),
  recycleVoice: (id: string) => invoke<void>('recycle_voice', {id}),
  keepRecording: (sound: ArrayBuffer) => invoke<string>('keep_recording', sound),
  hearWay: (voice: string, way: Way | null, urdu: boolean) => invoke<{file: string | null; job: Job | null}>('hear_way', {voice, way, urdu}),
  recordWay: (voice: string, way: Way, part: Part) => invoke<Job>('record_way', {voice, way: way.id, label: way.label, part}),
  forgetWay: (voice: string, way: string) => invoke<void>('forget_way', {voice, way}),
  cloneVoice: (name: string, parts: Part[]) => invoke<Job>('clone_voice', {name, parts}),
  engines: (only?: string[]) => invoke<EngineReport>('list_engines', {only}),
  removeEngine: (id: string) => invoke<void>('remove_engine', {id}),
  sample: () => invoke<Job>('make_sample_project'),
  junk: () => invoke<Junk[]>('list_junk'),
  clean: (paths: string[]) => invoke<{bytes: number; count: number; failed: string[]}>('clean_junk', {paths}),
  head: (path: string) => invoke<HeadData>('read_head', {path}),
  saveHead: (path: string, cut: unknown) => invoke<void>('save_head', {path, cut}),
  runHead: (path: string, step: HeadStep, file?: string) => invoke<Job>('run_head', {path, step, file}),
  story: (path: string) => invoke<StoryData>('read_story', {path}),
  saveStory: (path: string, name: StoryFile, data: unknown) => invoke<void>('save_story', {path, name, data}),
  runStory: (path: string, step: StoryStep, cut: CutName | 'both', ask: Record<string, unknown>) => invoke<Job>('run_story', {path, step, cut, ask}),
  restoreFilm: (path: string, cut: CutName, version: number) => invoke<void>('restore_film', {path, cut, version}),
  addMedia: (path: string, files: string[], takeAway: boolean, link: string, licence: string, scene: string) => invoke<{media: Media[]; kept: string[]}>('add_media', {path, files, takeAway, link, licence, scene}),
  soundFolder: (what: 'music' | 'sounds') => invoke<FoundSound[]>('sound_folder', {what}),
  mediaFolder: () => invoke<FoundMedia[]>('media_folder'),
  indexLibrary: () => invoke<Job>('index_library'),
  readLibrary: () => invoke<Library>('read_library'),
  useInPlace: (path: string, file: string, scene: string, reason: string) => invoke<Media[]>('use_in_place', {path, file, scene, reason}),
  collectMedia: (path: string) => invoke<{count: number; folder: string}>('collect_media', {path}),
  openLink: (url: string) => invoke<void>('open_link', {url}),
  providers: () => invoke<Provider[]>('list_providers'),
  connect: (id: ProviderId, install: boolean) => invoke<void>('connect_provider', {id, install}),
  transcripts: () => invoke<Transcript[]>('list_transcripts'),
  transcribe: (media: string, language: string, names: string) => invoke<Job>('transcribe_file', {media, language, names}),
  saveTranscript: (id: string, name: string, words: Word[]) => invoke<Job>('save_transcript', {id, name, words}),
  recycleTranscript: (id: string) => invoke<void>('recycle_transcript', {id}),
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
