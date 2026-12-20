import React from 'react';
import {Composition, Sequence, registerRoot} from 'remotion';
import '../../fonts';
import {Sheet, ids} from './sheet';

/** Every animation after the other, in one style, for a moving sheet. */
const EACH = 84;
const Reel: React.FC<{style?: string}> = ({style}) => <>{ids.map((x, i) => <Sequence key={x.id} from={i * EACH} durationInFrames={EACH}><Sheet style={style} id={x.id} frames={EACH} /></Sequence>)}</>;
const Root: React.FC = () => <><Composition id="Reel" component={Reel} width={1920} height={1080} fps={30} durationInFrames={ids.length * EACH} defaultProps={{style: 'space'}} /><Composition id="Sheet" component={Sheet} width={1920} height={1080} fps={30} durationInFrames={120} defaultProps={{style: 'space', id: 'title', frames: 120}} calculateMetadata={({props}: {props: any}) => ({width: props.tall ? 1080 : 1920, height: props.tall ? 1920 : 1080, durationInFrames: props.frames ?? 120, props: {...props, ids}})} /></>;
registerRoot(Root);
