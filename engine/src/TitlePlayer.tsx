// One title on its own, inside the app: a still picture, or playing on a loop. Drawn by the same Story as the export.
import {Player, Thumbnail} from '@remotion/player';
import React, {useMemo} from 'react';
import {Story} from './story/Story';
import type {Theme} from './theme';

export const TITLE_FPS = 30;
/** Long enough to come in, hold and leave. The still is taken once it is in. */
const LONG = 3.2, STILL = 44;

const TitleSample: React.FC<{theme: Theme; props: Record<string, any>; long: number}> = ({theme, props, long}) => (
  <Story mode="story" theme={theme} palette={null} subtitles={null} scenes={[{id: 'title', start: 0, end: long, type: 'title', track: 't3', props}]} />
);

const TitlePlayer: React.FC<{theme: Theme; props: Record<string, any>; tall?: boolean; play: boolean; seconds?: number}> = ({theme, props, tall, play, seconds = LONG}) => {
  const inputProps = useMemo(() => ({theme, props, long: seconds}), [theme, props, seconds]);
  const frames = Math.max(STILL + 1, Math.round(seconds * TITLE_FPS));
  const size = {compositionWidth: tall ? 1080 : 1920, compositionHeight: tall ? 1920 : 1080, durationInFrames: frames, fps: TITLE_FPS, style: {width: '100%', height: '100%'}};
  return play
    ? <Player {...size} component={TitleSample} inputProps={inputProps} autoPlay loop controls={false} clickToPlay={false} numberOfSharedAudioTags={0} acknowledgeRemotionLicense />
    : <Thumbnail {...size} component={TitleSample} inputProps={inputProps} frameToDisplay={Math.min(STILL, frames - 1)} />;
};
export default TitlePlayer;
