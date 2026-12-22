// 3D motion: every animation of the library, built with the 3D pieces of anim/studio3d.tsx.
import {drawnWith} from '../anim/animations';
import {studio3d as pieces} from '../anim/studio3d';
import type {Kit} from './base';

const S = drawnWith(pieces);

// Every animation of the library; the ones the planner is told about are named.
export const studio3d: Kit = {
  scenes: {title: S.title, statement: S.statement, quote: S.quote, number: S.number, bars: S.bars, trend: S.trend, share: S.share, count: S.count, list: S.list, flow: S.flow, timeline: S.timeline, versus: S.versus, image: S.image, ...S},
  full: true,
  sample: {still: 40, scenes: [
    {start: 0, end: 3, type: 'title', props: {text: 'Built in real 3D', accent: '3D', thing: 'cup'}},
    {start: 3, end: 6.5, type: 'bars', props: {title: 'Cups a day', bars: [{label: 'Home', value: 46}, {label: 'Work', value: 31}, {label: 'Café', value: 18}]}},
    {start: 6.5, end: 10, type: 'share', props: {value: 64, label: 'before nine in the morning'}},
    {start: 10, end: 13, type: 'flow', props: {title: 'How it is made', steps: [{text: 'Pick'}, {text: 'Dry'}, {text: 'Roast'}, {text: 'Brew'}]}},
  ]},
};
