// The storyboard as the renderer reads it. Made by studio/story.py, shown by the app.
import type {SubtitleStyle} from '../look';
import type {Theme} from '../theme';

export type SceneItem = {id?: string; start: number; end: number; type: string; props: Record<string, any>};
export type Word = {word: string; start: number; end: number};
export type StoryProject = {
  mode: 'story';
  /** The style, with its own colours and fonts. */
  theme?: string | Partial<Theme>;
  /** Other colours and fonts on that style. */
  palette?: string | Partial<Theme> | null;
  fps?: number;
  width?: number;
  height?: number;
  duration?: number;
  scenes: SceneItem[];
  /** Which scene of the whole video the first one is, for a picture of a single scene. */
  turn?: number;
  /** Null: no subtitles. Left out: the look's own. */
  subtitles?: SubtitleStyle | null;
  words?: Word[];
  voice?: string;
  /** The file of the Urdu font, when there is Urdu on screen. */
  urdu?: string | null;
};

export const storyEnd = (p: StoryProject) => p.duration ?? Math.max(1, ...p.scenes.map((s) => s.end));
