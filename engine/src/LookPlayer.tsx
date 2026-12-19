// The sample of a style, inside the app: a still picture, or playing on a loop.
import {Player, Thumbnail} from '@remotion/player';
import React from 'react';
import {LookSample, sampleOf} from './LookSample';
import type {SubtitleStyle} from './look';
import type {Theme} from './theme';

const LookPlayer: React.FC<{theme: Theme; palette?: Theme; title?: string; subtitles?: SubtitleStyle | true | null; tall?: boolean; play: boolean}> = ({play, tall, ...inputProps}) => {
  const s = sampleOf(inputProps.theme, inputProps.palette);
  const size = {compositionWidth: tall ? s.height : s.width, compositionHeight: tall ? s.width : s.height, durationInFrames: s.frames, fps: s.fps, style: {width: '100%', height: '100%'}};
  return play
    ? <Player {...size} component={LookSample} inputProps={inputProps} autoPlay loop controls={false} clickToPlay={false} numberOfSharedAudioTags={0} acknowledgeRemotionLicense />
    : <Thumbnail {...size} component={LookSample} inputProps={inputProps} frameToDisplay={s.still} />;
};
export default LookPlayer;
