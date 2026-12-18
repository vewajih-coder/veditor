// The sample of a look, inside the app: a still picture, or playing on a loop.
import {Player, Thumbnail} from '@remotion/player';
import React from 'react';
import {LookSample, SAMPLE} from './LookSample';
import type {Theme} from './theme';

const size = {compositionWidth: SAMPLE.width, compositionHeight: SAMPLE.height, durationInFrames: SAMPLE.frames, fps: SAMPLE.fps, style: {width: '100%', height: '100%'}};

const LookPlayer: React.FC<{theme: Theme; title?: string; play: boolean}> = ({theme, title, play}) => {
  const inputProps = {theme, title};
  return play
    ? <Player {...size} component={LookSample} inputProps={inputProps} autoPlay loop controls={false} clickToPlay={false} numberOfSharedAudioTags={0} acknowledgeRemotionLicense />
    : <Thumbnail {...size} component={LookSample} inputProps={inputProps} frameToDisplay={40} />;
};
export default LookPlayer;
