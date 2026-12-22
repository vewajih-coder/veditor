// The sample sheet: every animation about one subject, in one style. Not part of the app: `node engine/sheet.mjs` draws it.
// The figures are made up.
import React from 'react';
import {game} from '../kits/game';
import {vox} from '../kits/vox';
import {Stage} from '../Story';
import {resolveTheme} from '../../theme';
import {GROUPS, drawnWith} from './animations';
import {consoleGame} from './console';
import {paper} from './paper';
import {space} from './space';
import {BusyCtx, studio3d, type Busy} from './studio3d';

export const STYLES: Record<string, {theme: string; name: string; scenes: Record<string, React.FC<{p: any; dur: number}>>}> = {
  vox: {theme: 'vox', name: 'Vox', scenes: {...drawnWith(paper), ...vox.scenes}},
  space: {theme: 'space', name: 'Kurzgesagt', scenes: drawnWith(space)},
  ps2: {theme: 'ps2', name: 'PS2', scenes: {...drawnWith(consoleGame), ...game.scenes}},
  studio3d: {theme: 'studio3d', name: '3D motion', scenes: drawnWith(studio3d)},
};
export const SAMPLE: Record<string, any> = {
  title: {text: 'From bean to cup', accent: 'cup', thing: 'cup'},
  statement: {text: 'Good coffee starts long before the kettle', accent: 'long before'},
  quote: {text: 'The smell sells the first cup, the taste sells the second', who: 'A made-up roaster'},
  moving: {text: 'Grown in the hills, dried in the sun, roasted in the fire', accent: 'fire'},
  board: {title: 'Coffee on the move', rows: [{time: '06:40', text: 'Santos', state: 'Sailing'}, {time: '08:15', text: 'Mombasa', state: 'Loading'}, {time: '09:05', text: 'Hamburg', state: 'Landed'}, {time: '11:30', text: 'Trieste', state: 'Late'}]},
  news: {paper: 'The Daily Bean', date: '3 May', text: 'Frost hits the coffee hills overnight', note: 'Growers expect a smaller harvest this year', picture: {thing: 'tree'}},
  number: {value: 2.4, suffix: ' billion', label: 'cups a day, a made-up figure', thing: 'bean'},
  change: {before: 3, after: 5, unit: 'dollars', label: 'A cup in the city'},
  bars: {title: 'Cups a day', bars: [{label: 'Home', value: 46}, {label: 'Work', value: 31}, {label: 'Café', value: 18}]},
  trend: {title: 'Price of a sack', points: [{label: '2021', value: 140}, {label: '2022', value: 210}, {label: '2023', value: 175}, {label: '2024', value: 230}, {label: '2025', value: 320}]},
  share: {value: 64, label: 'drink it before nine in the morning'},
  count: {total: 10, filled: 7, label: 'cups are drunk at home', thing: 'cup'},
  sizes: {title: 'How far one bean gets', items: [{thing: 'bean', label: 'Bean', value: 1, note: '1 bean'}, {thing: 'cup', label: 'Cup', value: 70, note: '70 beans'}, {thing: 'sack', label: 'Sack', value: 400000, note: '400,000 beans'}, {thing: 'ship', label: 'Ship', value: 8e9, note: 'billions of beans'}]},
  meter: {title: 'How dark is the roast', value: 72, from: 0, to: 100, unit: '%', low: 'Light', high: 'Dark'},
  table: {title: 'Three ways to brew', columns: ['', 'Time', 'Taste'], rows: [['Filter', '4 min', 'Clean'], ['Moka pot', '5 min', 'Strong'], ['Espresso', '30 sec', 'Thick']], mark: [2, 1]},
  list: {title: 'What you need', items: [{text: 'Fresh beans'}, {text: 'A grinder'}, {text: 'Hot water'}], thing: 'pot'},
  flow: {title: 'How it is made', steps: [{text: 'Pick', thing: 'cherry'}, {text: 'Dry', thing: 'sack'}, {text: 'Roast', thing: 'bean'}, {text: 'Brew', thing: 'pot'}]},
  cycle: {title: 'A year on the farm', steps: [{text: 'Flowers'}, {text: 'Fruit'}, {text: 'Harvest'}, {text: 'Rest'}], thing: 'tree'},
  timeline: {title: 'The long way west', events: [{date: '1450', text: 'Yemen'}, {date: '1600', text: 'Venice'}, {date: '1720', text: 'Brazil'}, {date: '1901', text: 'Espresso'}]},
  calendar: {month: 'May', days: 31, first: 3, from: 4, day: 18, label: 'days until harvest starts', countdown: true},
  formula: {title: 'One good cup', terms: [{text: 'Beans', thing: 'bean'}, {text: 'Heat', thing: 'pot'}], result: 'Coffee', thing: 'cup'},
  tree: {title: 'Two kinds of coffee', root: {text: 'Coffee', children: [{text: 'Arabica', children: [{text: 'Sweet'}, {text: 'Mild'}]}, {text: 'Robusta', children: [{text: 'Bitter'}, {text: 'Strong'}]}]}},
  pyramid: {title: 'Who gets what', layers: [{text: 'Farmer', note: 'the smallest part'}, {text: 'Roaster'}, {text: 'Shop'}, {text: 'Rent and wages', note: 'the largest part'}]},
  versus: {title: 'Filter or espresso', left: {title: 'Filter', points: ['Slow and clean', 'A big mug'], thing: 'cup'}, right: {title: 'Espresso', points: ['Fast and thick', 'One sip'], thing: 'pot'}},
  venn: {title: 'What makes a regular', left: {title: 'Taste', text: 'worth the walk'}, right: {title: 'Habit', text: 'same time daily'}, both: 'Regulars'},
  network: {title: 'Who touches your cup', hub: 'One cup', nodes: ['Farmer', 'Trader', 'Sailor', 'Roaster', 'Barista']},
  trail: {title: 'Where did the money go', stops: [{text: 'The farm', thing: 'tree'}, {text: 'The ship', thing: 'ship'}, {text: 'The shop', thing: 'shop'}]},
  route: {note: 'One sack, three trucks', from: 'Farm', stops: ['Mill', 'Port'], to: 'Roaster', value: 310, unit: 'km', thing: 'truck'},
  map: {title: 'Where beans go', places: [{name: 'Santos', lat: -23.9, lon: -46.3}, {name: 'Addis Ababa', lat: 9, lon: 38.7}, {name: 'Hamburg', lat: 53.5, lon: 10}]},
  dive: {name: 'Addis Ababa', lat: 9, lon: 38.7, text: 'Where coffee began', note: 'So the story goes'},
  person: {text: 'Why is my coffee so bitter?', mood: 'thinking', then: {text: 'The water was too hot!', mood: 'glad'}, who: 'Somebody at home'},
  talk: {lines: [{who: 0, text: 'Do you grind it yourself?'}, {who: 1, text: 'Every morning'}, {who: 0, text: 'No wonder it tastes better'}]},
  phone: {title: 'It starts with a text', accent: 'text', app: 'Messages', messages: [{text: 'Coffee at nine?'}, {text: 'Make it ten', mine: true}, {text: 'The usual place'}, {text: 'See you there', mine: true}]},
  parts: {title: 'Inside a moka pot', thing: 'pot', parts: ['Lid', 'Top', 'Filter', 'Coffee', 'Water']},
  cutaway: {title: 'Inside the cherry', layers: [{text: 'Skin', note: 'red when ripe'}, {text: 'Fruit', note: 'sweet and thin'}, {text: 'Husk', note: 'comes off dry'}, {text: 'Bean', note: 'what we roast'}]},
  drawing: {title: 'Why it bubbles up', parts: [{shape: 'rect', x: 40, y: 250, w: 220, h: 150}, {shape: 'text', x: 150, y: 325, text: 'Water'}, {shape: 'arrow', x: 150, y: 245, x2: 150, y2: 165}, {shape: 'circle', x: 150, y: 90, r: 70}, {shape: 'text', x: 150, y: 90, text: 'Steam'}, {shape: 'arrow', x: 235, y: 90, x2: 350, y2: 90}, {shape: 'thing', thing: 'cup', x: 370, y: 0, w: 190}, {shape: 'text', x: 465, y: 245, text: 'Your cup'}]},
  image: {caption: 'The corner shop, half past seven', thing: 'shop', size: [1600, 1000]},
  gallery: {title: 'Four stops on the way', pictures: [{thing: 'tree', caption: 'Farm'}, {thing: 'ship', caption: 'Sea'}, {thing: 'shop', caption: 'Shop'}, {thing: 'cup', caption: 'Cup'}]},
  wipe: {before: {thing: 'cherry', label: 'Picked'}, after: {thing: 'bean', label: 'Roasted'}},
  page: {url: 'https://example.com/coffee', find: 'Roasted beans stay fresh for about four weeks', caption: 'A made-up page'},
};
export const Sheet: React.FC<{style?: string; id?: string; frames?: number; busy?: Busy}> = ({style = 'space', id = 'title', frames = 120, busy = 'calm'}) => {
  const s = STYLES[style], shared = ({vox: paper, space, ps2: consoleGame, studio3d} as Record<string, typeof space>)[style]!, Drawn = id === 'image' || (id === 'list' && style === 'vox') ? drawnWith(shared)[id] : s.scenes[id]; // the styles' own picture scenes have no drawn stand-in
  return <Stage theme={resolveTheme(s.theme)}><BusyCtx.Provider value={busy}><Drawn p={SAMPLE[id]} dur={frames} /></BusyCtx.Provider></Stage>;
};
export const ids = GROUPS.flatMap(([group, list]) => Object.entries(list).map(([id, [name]]) => ({group, id, name})));
