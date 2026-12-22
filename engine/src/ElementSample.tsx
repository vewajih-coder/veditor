// One element of the storyboard (a list, a bar chart, a flow...) with made-up words, drawn in a style: the Animations page shows each one.
import {Player, Thumbnail} from '@remotion/player';
import React from 'react';
import {Story} from './story/Story';
import type {SceneItem} from './story/types';
import type {Theme} from './theme';

const SECONDS = 4;
/** Words for each element that needs no picture from the web. */
export const SAMPLES: Record<string, Record<string, unknown>> = {
  title: {text: 'Why the kettle goes quiet', accent: 'quiet', kicker: 'Part one'},
  list: {title: 'Before it boils', items: [{text: 'Small bubbles form'}, {text: 'They burst and hiss', at: 0.4}, {text: 'Then it goes quiet', at: 0.8}]},
  number: {value: 100, suffix: '°C', label: 'Water boils at sea level'},
  change: {before: 20, after: 100, unit: '°C', label: 'In about three minutes'},
  bars: {title: 'Minutes to boil', unit: 'min', bars: [{label: 'Gas', value: 6}, {label: 'Kettle', value: 3}, {label: 'Microwave', value: 4}]},
  trend: {title: 'Water heating up', unit: '°C', points: [{label: '0 s', value: 20}, {label: '60 s', value: 45}, {label: '120 s', value: 75}, {label: '180 s', value: 100}]},
  share: {value: 62, label: 'Of homes boil water in a kettle'},
  count: {total: 20, filled: 13, label: '13 of 20 kettles go quiet first'},
  flow: {title: 'What you hear', steps: [{text: 'Bubbles form'}, {text: 'Bubbles collapse'}, {text: 'Water boils'}]},
  timeline: {title: 'The kettle', events: [{date: '1891', text: 'First electric kettle'}, {date: '1922', text: 'Element inside the water'}, {date: '1955', text: 'Switches itself off'}]},
  versus: {title: 'Two ways to boil', left: {title: 'Kettle', points: ['Fast', 'Turns itself off']}, right: {title: 'Pan', points: ['Slower', 'Needs watching']}},
  quote: {text: 'The quiet moment is the bubbles giving up.', who: 'A physics teacher'},
  statement: {text: 'Silence means it is almost ready', accent: 'almost ready'},
  drawing: {title: 'Inside the kettle', parts: [
    {shape: 'rect', x: 300, y: 300, w: 400, h: 500, r: 40, fill: 'panel', stroke: 'text', width: 10, enter: 'grow'},
    {shape: 'rect', x: 330, y: 480, w: 340, h: 290, r: 24, fill: 'secondary', opacity: 0.6, enter: 'rise'},
    {shape: 'line', x: 360, y: 740, x2: 640, y2: 740, stroke: 'negative', width: 14, enter: 'draw'},
    {shape: 'circle', x: 420, y: 700, r: 16, fill: 'background', enter: 'fade', move: {y: -180, seconds: 1.5, repeat: 'again'}, copies: {n: 3, dx: 80, delay: 0.4}},
    {shape: 'arrow', x: 760, y: 720, x2: 760, y2: 500, stroke: 'primary', width: 10, enter: 'draw'},
  ]},
};
/** These are drawn from pictures or pages found on the web, so they have no sample here. */
export const NEEDS_PICTURES = ['image', 'gallery', 'wipe', 'page'];

const ElementSample: React.FC<{theme: Theme | string; type: string}> = ({theme, type}) => {
  const scenes: SceneItem[] = [{start: 0, end: SECONDS, type, props: SAMPLES[type] ?? {}} as SceneItem];
  return <Story mode="story" theme={theme} scenes={scenes} />;
};

const ElementPlayer: React.FC<{theme: Theme | string; type: string; play: boolean; tall?: boolean}> = ({play, tall, ...inputProps}) => {
  const size = {compositionWidth: tall ? 1080 : 1920, compositionHeight: tall ? 1920 : 1080, durationInFrames: SECONDS * 30, fps: 30, style: {width: '100%', height: '100%'}};
  return play
    ? <Player {...size} component={ElementSample} inputProps={inputProps} autoPlay loop controls={false} clickToPlay={false} numberOfSharedAudioTags={0} acknowledgeRemotionLicense />
    : <Thumbnail {...size} component={ElementSample} inputProps={inputProps} frameToDisplay={SECONDS * 30 - 20} />;
};
export default ElementPlayer;
