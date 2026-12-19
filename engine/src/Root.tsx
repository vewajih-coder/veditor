import React from 'react';
import {Composition} from 'remotion';
import {Explainer} from './Explainer';
import {LookSample, sampleOf} from './LookSample';
import {Reel, reelEnd, type ReelProject} from './Reel';
import {TalkingHead} from './TalkingHead';
import {Story} from './story/Story';
import {storyEnd, type StoryProject} from './story/types';
import {projectEnd, type ExplainerProject, type TalkingHeadProject} from './schema';

type Sized = {fps?: number; width?: number; height?: number};
const sized = (p: Sized, width: number, height: number, seconds: number) => {
  const fps = p.fps ?? 30;
  return {fps, width: p.width ?? width, height: p.height ?? height, durationInFrames: Math.ceil(seconds * fps)};
};

export const Root: React.FC = () => (
  <>
    <Composition id="Explainer" component={Explainer as React.FC<any>} fps={30} width={1920} height={1080} durationInFrames={300}
      defaultProps={{clips: [], overlays: []} as unknown as ExplainerProject}
      calculateMetadata={({props}) => sized(props as ExplainerProject, 1920, 1080, projectEnd(props as unknown as ExplainerProject))} />
    <Composition id="TalkingHead" component={TalkingHead as React.FC<any>} fps={30} width={1920} height={1080} durationInFrames={300}
      defaultProps={{mode: 'talking-head', segments: [], camera: [], overlays: []} as unknown as TalkingHeadProject}
      calculateMetadata={({props}) => sized(props as TalkingHeadProject, 1920, 1080, projectEnd(props as unknown as TalkingHeadProject))} />
    <Composition id="Reel" component={Reel as React.FC<any>} fps={30} width={1080} height={1920} durationInFrames={300}
      defaultProps={{mode: 'reel', overlays: []} as unknown as ReelProject}
      calculateMetadata={({props}) => sized(props as ReelProject, 1080, 1920, reelEnd(props as unknown as ReelProject))} />
    <Composition id="Story" component={Story as React.FC<any>} fps={30} width={1920} height={1080} durationInFrames={300}
      defaultProps={{mode: 'story', scenes: []} as unknown as StoryProject}
      calculateMetadata={({props}) => sized(props as StoryProject, 1920, 1080, storyEnd(props as unknown as StoryProject))} />
    {/* Not a video: the picture of a look in the app (look-stills.mjs). */}
    <Composition id="LookSample" component={LookSample} fps={30} width={1920} height={1080} durationInFrames={282} defaultProps={{theme: 'clean'} as React.ComponentProps<typeof LookSample>}
      calculateMetadata={({props}) => { const s = sampleOf(props.theme, props.palette); return {durationInFrames: s.frames, props: {...props, still: s.still}}; }} />
  </>
);
