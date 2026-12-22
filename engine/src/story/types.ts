import type {Cue, Design} from './Character';
// The storyboard as the renderer reads it. Made by studio/story.py, shown by the app.
import type {SubtitleStyle} from '../look';
import type {Theme} from '../theme';
import type {Effect, Music} from './sound';
import type {TitleSet} from './titleset';

export type SceneItem = {id?: string; start: number; end: number; type: string; props: Record<string, any>; /** Over his footage: on a card beside him, or covering him. */ show?: 'full' | 'beside' | null; /** Over his footage: the free box a card beside him goes in, fractions of the frame [x, y, w, h]. */ place?: [number, number, number, number] | null; track?: string; /** A see-through overlay made for this moment: drawn over the scene, which stays. */ alpha?: boolean};
/** A name title over the picture. */
export type NameTitle = {id: string; start: number; end: number; name: string; role?: string};
export type Word = {word: string; start: number; end: number};
export type StoryProject = {
  mode: 'story';
  /** The style, with its own colours and fonts. */
  theme?: string | Partial<Theme>;
  /** Other colours and fonts on that style. */
  palette?: string | Partial<Theme> | null;
  /** The opening drawn in a style of its own, until `until` seconds: the Intro track. */
  opening?: {theme: string | Partial<Theme>; until: number} | null;
  /** The characters of a story, designed once, and the mouth shapes of each speaker over the whole video. */
  cast?: Design[];
  mouths?: Record<string, Cue[]>;
  fps?: number;
  width?: number;
  height?: number;
  duration?: number;
  scenes: SceneItem[];
  /** The plan's titles, lists and pictures, each on its own track over the scenes. Together they cover what is under them for their time. */
  layers?: SceneItem[];
  /** Which scene of the whole video the first one is, for a picture of a single scene. */
  turn?: number;
  /** Null: no subtitles. Left out: the look's own, if it has any. 'default': the look's own, or ones made from its font and colours. */
  subtitles?: SubtitleStyle | 'default' | null;
  /** False: the subtitles show no punctuation. */
  punctuation?: boolean;
  /** How busy the video is: the 3D style moves more, and shows more, when busier. */
  busy?: 'calm' | 'normal' | 'busy';
  words?: Word[];
  voice?: string | null;
  /** Music under everything, and short sounds at their moments. */
  bed?: Music | null;
  effects?: Effect[];
  names?: NameTitle[];
  /** Only these tracks: t1, t2, t3, t4b, names, captions. 'base': what is under them. Left out: all of them. */
  only?: string[] | null;
  /** Nothing behind the graphics, for a track that goes over something else. */
  clear?: boolean;
  /** His own recording under the graphics, and where he is in it. A picture stands in for it on the storyboard. */
  footage?: {src: string; face?: 'left' | 'centre' | 'right'} | null;
  /** The file of the Urdu font, when there is Urdu on screen. */
  urdu?: string | null;
  /** The Titles tab: one look and one way in for every title, and what each title changes. */
  titles?: TitleSet | null;
};

export const storyEnd = (p: StoryProject) => p.duration ?? Math.max(1, ...p.scenes.map((s) => s.end));
