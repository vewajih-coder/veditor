// Where a scene may draw.
import {createContext, useContext} from 'react';
import {useVideoConfig} from 'remotion';
import {SAFE, SUBTITLE_HEIGHT, subtitleY, type SubtitleStyle} from '../look';

export type Box = {x: number; y: number; w: number; h: number};

/** 9:16 is centred and clear of the bars and buttons of Shorts, Reels and TikTok. */
export const sceneBox = (W: number, H: number, subtitles?: SubtitleStyle | null): Box => {
  const tall = H > W;
  const format = tall ? '9:16' : '16:9';
  const side = tall ? W * 0.176 : W * 0.07;
  let top = H * SAFE[format].top + (tall ? 0 : H * 0.03);
  let bottom = H * (1 - SAFE[format].bottom) - (tall ? 0 : H * 0.03);
  if (subtitles) {
    // The subtitles get their own strip, so nothing is ever under them.
    const half = (SUBTITLE_HEIGHT[format] * H) / 2 + H * 0.02;
    const at = subtitleY(subtitles.position, format, SUBTITLE_HEIGHT[format]) * H;
    if (at - top > bottom - at) bottom = Math.min(bottom, at - half);
    else top = Math.max(top, at + half);
  }
  return {x: side, y: top, w: W - side * 2, h: bottom - top};
};

const BoxCtx = createContext<Box>({x: 0, y: 0, w: 1920, h: 1080});
export const BoxProvider = BoxCtx.Provider;
export const useBox = () => useContext(BoxCtx);

/** A card that is laid out as a small frame of its own. */
const ShapeCtx = createContext<{W: number; H: number; tall: boolean} | null>(null);
export const ShapeProvider = ShapeCtx.Provider;

export const useShape = () => {
  const {width, height} = useVideoConfig();
  const own = useContext(ShapeCtx);
  return own ?? {W: width, H: height, tall: height > width};
};
