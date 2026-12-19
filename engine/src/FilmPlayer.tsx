// The whole video, playing inside the app exactly as it will be exported. The page around it has the buttons.
import {Player, type PlayerRef} from '@remotion/player';
import React from 'react';
import {Story} from './story/Story';
import {storyEnd, type StoryProject} from './story/types';

export type {PlayerRef};
export const FPS = 30;

const FilmPlayer: React.FC<{project: StoryProject; tall: boolean; player: React.Ref<PlayerRef>}> = ({project, tall, player}) => (
  <Player
    ref={player} component={Story} inputProps={project} fps={FPS} durationInFrames={Math.max(1, Math.ceil(storyEnd(project) * FPS))}
    compositionWidth={tall ? 1080 : 1920} compositionHeight={tall ? 1920 : 1080} style={{width: '100%', height: '100%'}}
    controls={false} clickToPlay={false} doubleClickToFullscreen={false} spaceKeyToPlayOrPause={false} acknowledgeRemotionLicense
    errorFallback={({error}) => <div style={{display: 'grid', placeItems: 'center', height: '100%', padding: 40, background: '#171513', color: '#f7f3ed', font: '28px sans-serif', textAlign: 'center'}}>This moment can not be shown: {error.message}</div>}
  />
);
export default FilmPlayer;
