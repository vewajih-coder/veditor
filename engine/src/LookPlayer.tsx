// The sample of a style, inside the app: a still picture, or playing on a loop.
import {Player, Thumbnail} from '@remotion/player';
import React from 'react';
import {LookSample, SAMPLE} from './LookSample';
import type {SubtitleStyle} from './look';
import type {Theme} from './theme';

const LookPlayer: React.FC<{theme: Theme; palette?: Theme; title?: string; subtitles?: SubtitleStyle | true | null; tall?: boolean; play: boolean}> = ({play, tall, ...inputProps}) => {
  const size = {compositionWidth: tall ? SAMPLE.height : SAMPLE.width, compositionHeight: tall ? SAMPLE.width : SAMPLE.height, durationInFrames: SAMPLE.frames, fps: SAMPLE.fps, style: {width: '100%', height: '100%'}};
  return play
    ? <Player {...size} component={LookSample} inputProps={inputProps} autoPlay loop controls={false} clickToPlay={false} numberOfSharedAudioTags={0} acknowledgeRemotionLicense />
    : <Thumbnail {...size} component={LookSample} inputProps={inputProps} frameToDisplay={62} />;
};
export default LookPlayer;
