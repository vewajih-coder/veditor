// project.json formats. All times are in seconds on the final timeline.
import type {Theme} from './theme';

export type Overlay = {type: string; start: number; end: number; props?: Record<string, unknown>};

export type Clip = {
  src?: string; // path under public/ or a URL; empty = placeholder
  start: number;
  end: number;
  trimStart?: number; // seconds into the source
  credit?: string; // shown as a small credit tag
  tag?: string; // e.g. "Demonstration", "Stock", "Archive"
  label?: string; // placeholder text
  zoom?: number; // end scale of the slow push-in (default 1.06) / screen zoom
  focusX?: number; // 0-1, where a screen zoom centres (default 0.5)
  focusY?: number;
};

export type ExplainerProject = {
  mode?: 'faceless';
  title?: string;
  theme?: string | Partial<Theme>;
  fps?: number;
  width?: number;
  height?: number;
  duration?: number; // seconds; defaults to the last clip/overlay end
  voice?: string; // narration audio (from the TTS step)
  music?: string;
  musicVolume?: number;
  clips: Clip[];
  overlays: Overlay[];
};

export type Layout = 'full' | 'pipRight' | 'pipTop' | 'circle' | 'hidden';
export type CameraKey = {at: number; layout: Layout; zoom?: number; morphFrames?: number};

export type Segment = {src?: string; in: number; out: number}; // a kept piece of the raw recording

export type TalkingHeadProject = {
  mode: 'talking-head';
  title?: string;
  theme?: string | Partial<Theme>;
  fps?: number;
  width?: number;
  height?: number;
  duration?: number;
  logo?: string; // small text bug top right
  segments: Segment[]; // raw footage, cut list from the auto-edit step
  camera: CameraKey[]; // where the speaker sits over time
  screens?: Clip[]; // full-frame screen recordings / b-roll shown behind the circle cam
  overlays: Overlay[];
  music?: string;
  musicVolume?: number;
};

export const projectEnd = (p: {duration?: number; overlays: Overlay[]; clips?: Clip[]; segments?: Segment[]}) => {
  if (p.duration) return p.duration;
  const ends = [
    ...p.overlays.map((o) => o.end),
    ...(p.clips ?? []).map((c) => c.end),
    (p.segments ?? []).reduce((a, s) => a + (s.out - s.in), 0),
  ];
  return Math.max(1, ...ends);
};
