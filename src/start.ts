/** The one start box: what he gave it, and where that goes. An idea goes to Research then Script, a script to the plan, a video to its own edit. */

export type StartKind = 'idea' | 'script' | 'video';
export type Got = {
  kind: StartKind;
  /** A name for the project, from his first words or the file. */
  name: string;
  /** The idea, or the script itself. Links are taken out of it. */
  text: string;
  /** Web pages and files he gave with it. They are kept as sources whatever it is. */
  links: string[];
  files: string[];
  /** The recording, for a video. A script or transcript file, for a script. */
  main?: string;
  /** A story skips research unless he switches it on. */
  story: boolean;
  /** One line that says why it was read this way. */
  why: string;
};

const VIDEO = /\.(mp4|mov|mkv|webm|m4v|avi)$/i;
const WORDS = /\.(srt|vtt)$/i;
const URL = /https?:\/\/[^\s<>"')\]]+/g;
const STORY = /\b(story|stories|tale|once upon|characters?|kahani)\b|کہانی|قصہ/i;

const stem = (f: string) => f.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, '');
const shorten = (t: string, n = 60) => {
  const first = t.trim().split(/\n|(?<=[.!?؟۔])\s/)[0].trim().replace(/[.!?؟۔:]+$/, '');
  return first.length <= n ? first : `${first.slice(0, n).replace(/\s+\S*$/, '')}…`;
};

/** Reads what was pasted and dropped. `as` is his own choice when he corrects it. */
export const guess = (raw: string, dropped: string[] = [], as?: StartKind): Got => {
  const links = [...new Set(raw.match(URL) ?? [])];
  const text = raw.replace(URL, '').replace(/[ \t]+\n/g, '\n').trim();
  const video = dropped.find((f) => VIDEO.test(f));
  const wordsFile = dropped.find((f) => WORDS.test(f));
  const lines = text.split('\n').filter((l) => l.trim());
  const timed = lines.filter((l) => /^\s*[[(]?\d{1,2}:\d{2}/.test(l)).length >= 2;
  const speakers = lines.filter((l) => /^\s*[\p{L} .'-]{2,24}:\s+\S/u.test(l)).length >= 3;
  const words = text.split(/\s+/).filter(Boolean).length;
  const story = STORY.test(text);
  const of = (kind: StartKind, why: string, main?: string): Got => {
    const files = dropped.filter((f) => f !== main);
    const name = kind === 'video' && main ? stem(main) : text ? shorten(text) : main ? stem(main) : links[0] ? links[0].replace(/^https?:\/\/(www\.)?/, '').split(/[/?#]/)[0] : 'New video';
    return {kind, name, text, links, files, main, story, why};
  };
  if (as === 'video' || (!as && video)) return of('video', 'A video file: its words are written down, then animations are planned on top of it.', video);
  if (as === 'script') return of('script', 'Your words become the script as they are.', text ? undefined : wordsFile ?? dropped.find((f) => /\.(txt|md|docx)$/i.test(f)));
  if (!as && wordsFile && !text) return of('script', 'A subtitle file: its times are kept, so the animations follow them.', wordsFile);
  if (!as && timed) return of('script', 'A transcript with time codes: the animations follow them exactly.');
  if (!as && speakers) return of('script', 'A script with speakers: each line keeps who says it.');
  if (!as && words >= 150) return of('script', `${words} words: read as a finished script. Tap Idea if it is notes to work from.`);
  return of('idea', story ? 'An idea for a story: it is written from your idea and sources, without web research unless you switch it on.' : 'An idea: it is researched, you tick the facts, then the script is written from them.');
};

/** Where a dropped or picked file goes as a source. */
export const sourceKind = (f: string): 'image' | 'video' | 'file' => (/\.(png|jpe?g|webp|gif|bmp)$/i.test(f) ? 'image' : VIDEO.test(f) || /\.(mp3|wav|m4a|flac)$/i.test(f) ? 'video' : 'file');

/** Projects the start box made in this session, to be researched at once. Kept in memory only: a project file from elsewhere never starts research by itself. */
export const researchNow = new Set<string>();
