// The graphics of each style that has its own. A style without one draws the general set in its own material.
import {board} from './board';
import {comic} from './comic';
import {drawn} from './drawn';
import {explainer} from './explainer';
import {hook} from './hook';
import {game} from './game';
import {route} from './route';
import {type} from './type';
import {studio3d} from './studio3d';
import {vox} from './vox';
import type {Kit} from './base';

export const KITS: Record<string, Kit> = {type, board, route, game, comic, vox, explainer, drawn, hook, studio3d};

/** A graphic only some styles have, said with one that all of them have: for when the style of a finished storyboard changes. */
export const plain: Record<string, (p: any) => {type: string; props: any}> = {
  route: (p) => ({type: 'flow', props: {title: p.note, steps: [{text: p.from}, ...(p.stops ?? []).map((text: string) => ({text})), {text: p.to, note: p.value === undefined ? undefined : `${p.value} ${p.unit ?? ''}`.trim()}]}}),
  map: (p) => ({type: 'flow', props: {title: p.title, steps: (p.places ?? []).map((x: any) => ({text: x.name, note: x.note, at: x.at}))}}),
  formula: (p) => ({type: 'flow', props: {...p, steps: [...(p.terms ?? []).map((x: any) => ({text: `${x.sign ? `${x.sign} ` : ''}${x.text}`, note: x.note, at: x.at})), {text: `= ${p.result}`, note: p.note}]}}),
};
