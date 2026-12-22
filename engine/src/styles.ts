// Animation styles. A style is how things are drawn and how they move. Colours and fonts are separate: each style brings
// its own set, and any other set can be put on it. A style is made of seven parts, so a new one can be put together.
// What each part looks like is in story/style/. This file is only data, read by the app, the renderer and the planner.
import type {Theme} from './theme';

export const PARTS = {
  backdrop: {
    label: 'Background',
    options: {
      own: 'Soft light', grid: 'Moving grid', dots: 'Dots', lines: 'Slow lines', plain: 'Plain', paper: 'Printed paper', desk: 'Desk with scraps', room: 'Cartoon room', space: 'Space with stars',
      board: 'Whiteboard', slate: 'Chalkboard', graph: 'Dark graph paper', aurora: 'Glow from below', blobs: 'Floating colour blobs', mesh: 'Melting colours', flat: 'Flat colour that changes',
      tunnel: 'Neon tunnel', rays: 'Comic rays', pixels: 'Pixel landscape', blueprint: 'Blueprint sheet', tape: 'Old video tape', bold: 'Loud pattern', studio: 'Soft studio', halftone: 'Printed dots', shapes: 'Big shapes',
      fans: 'Art deco fans', station: 'Station wall', terminal: 'Terminal screen', blocks: 'Wave of blocks', wire: 'Wireframe floor', particles: 'Swarm of dots',
      city: 'Night city in 3D', house: 'Doll house in 3D', plaza: 'Block plaza in 3D', hills: 'Low-poly hills in 3D', voxels: 'Voxel meadow in 3D', lab: 'Test studio in 3D', streets: 'City from above in 3D', layers: 'Device in layers in 3D', sweep: 'Studio sweep in 3D', soil: 'Cut-open earth in 3D',
      horizon: 'One horizon, many worlds', map: 'Paper map with pins', scale: 'Planets in a row', tree: 'A line that becomes a tree', curve: 'One rising line', steps: 'Thin steps and a dot', deck: 'Wooden deck and sky', popup: 'Pop-up book', globe: 'Dive into a map', hall: 'Dark corridor', oneline: 'One-line landscape', wash: 'Ink and watercolour', landscape: 'Flat hills and a train', synth: 'Striped sun and grid',
    },
  },
  motion: {
    label: 'Movement',
    options: {
      smooth: 'Smooth and quick', stepped: 'Choppy stop-motion', drop: 'Papers dropped on a desk', bounce: 'Squash and bounce', write: 'Written by hand', chalk: 'Written in chalk', glide: 'Slow glide into focus', slam: 'Words slam in',
      flicker: 'Switches on like a sign', block: 'Jumps in pixels', type: 'Typed letter by letter', flip: 'Letters flip', glitch: 'Tape glitch', trace: 'Drawn like a plan', push: 'Hard push', turn: 'Turns into place', unfold: 'Unfolds from the middle',
    },
  },
  material: {
    label: 'Cards, charts and lines',
    options: {
      flat: 'Flat shapes', cutout: 'Paper cut-outs', clipped: 'Sheets with paper clips', toon: 'Thick cartoon outline', orb: 'Glowing planets', marker: 'Marker pen', chalk: 'Chalk', glow: 'Dark glass with a lit edge', glass: 'Frosted glass', type: 'Only type and lines',
      tube: 'Neon tubes', ink: 'Comic panels', pixel: 'Pixel boxes', draft: 'Technical drawing', tape: 'On-screen display', brutal: 'Thick border, hard shadow', clay: 'Soft clay', dots: 'Printed dots', geo: 'Plain geometry', deco: 'Double gold lines', tile: 'Flap tiles', ascii: 'Text characters', iso: 'Solid blocks',
      hud: 'Game display', panel: 'Glossy game panels', sticker: 'Stickers with a white edge', app: 'Round app cards', label: 'Coloured tags', hair: 'Hairlines', wash: 'Washes of ink',
    },
  },
  title: {
    label: 'Titles',
    options: {
      own: 'Strip, bar, line or frame', torn: 'Torn paper strip', card: 'Index card', speech: 'Speech bubble', planet: 'Beside a planet', written: 'Written and circled', glow: 'Glowing over a rising light', window: 'Glass window', poster: 'Fills the frame', sign: 'Neon sign', burst: 'Comic burst',
      dialog: 'Game dialog', plate: 'Title block of a plan', player: 'Video player', stack: 'Stacked boxes', toy: 'Soft letters and toys', spot: 'Dotted sun', compose: 'Composition of shapes', marquee: 'Cinema marquee', flaps: 'Departure board', prompt: 'Command line', skyline: 'On blocks',
      mission: 'Game mission', panel: 'Game panel with bars', sticker: 'Outlined caption', quiet: 'Small and quiet', headline: 'Highlighted cutting', route: 'Map card', misprint: 'Misprinted words', editorial: 'Magazine headline',
    },
  },
  change: {
    label: 'From scene to scene',
    options: {fade: 'Short fade', cut: 'Stuttering cut', sheet: 'Next sheet slides in', iris: 'Closing circle', zoom: 'Zoom through', pan: 'Camera moves on', blur: 'Out of focus', band: 'Colour band', blocks: 'Blocks fill the frame', static: 'Tape static', doors: 'Doors', slats: 'Slats turn'},
  },
  cast: {label: 'Characters and props', options: {none: 'None', person: 'Cartoon person', robot: 'Pixel robot', stick: 'Stick person', pen: 'Pen that writes', string: 'Red string and pins'}},
  // What a number, a list or a comparison IS in this style. 'own': the general set, drawn in the other parts. See shared/kits.json.
  kit: {label: 'Graphics', options: {own: 'Cards and charts', type: 'Only moving words', board: 'Worked out in chalk', route: 'Routes, stops and pins', game: 'Screens of a console game', comic: 'Panels, bubbles and people', vox: 'Cut-outs, torn paper and yarn', explainer: 'Tags, framed pictures and lists', drawn: 'Drawn scenes, almost no words', hook: 'Calm beats, the picture says it', studio3d: 'Real 3D objects in a studio'}},
  finish: {label: 'Texture on top', options: {none: 'None', grain: 'Paper grain', film: 'Fine film grain', scan: 'Screen lines', vignette: 'Darker edges'}},
} as const;
export type PartName = keyof typeof PARTS;
export type StyleParts = {[K in PartName]: keyof (typeof PARTS)[K]['options']};

export type Credit = {by: string; from: string; url: string; licence: string};
export type Style = {
  id: string;
  name: string;
  /** How it looks and moves, in plain words. Shown on its card, and read by the planner. */
  about: string;
  /** A few words to find it by. */
  tags: string[];
  /** Whose idea it was, when it came from an open skill. */
  credit?: Credit;
  /** What to know before choosing it, shown under its card. */
  note?: string;
  parts: StyleParts;
  look: Pick<Theme, 'colors' | 'fonts' | 'motion' | 'titleStyle'> & Partial<Theme>;
};

const CLEAN: StyleParts = {backdrop: 'own', motion: 'smooth', material: 'flat', title: 'own', change: 'fade', cast: 'none', kit: 'own', finish: 'none'};
/** What an unknown or older choice falls back to: the one set of animations the app had before. */
export const cleanParts = CLEAN;

type Colours = {bg: string; text: string; main: string; second: string; third: string; bad?: string; muted: string};
const look = (c: Colours, title: string, display: string, body: string, mono = 'JetBrains Mono', frames = 9): Style['look'] => ({
  colors: {primary: c.main, info: c.second, alt: c.third, negative: c.bad ?? '#E5383B', text: c.text, muted: c.muted, background: c.bg, panel: `color-mix(in srgb, ${c.text} 9%, ${c.bg})`, scrim: 'rgba(0,0,0,0.3)', tape: c.main, tapeText: c.bg},
  fonts: {title, display, body, mono}, titleStyle: 'plain', motion: {enterFrames: frames, exitFrames: 3, staggerFrames: 6},
});
const style = (id: string, name: string, about: string, parts: Partial<StyleParts>, l: Style['look'], tags: string[] = [], credit?: Credit): Style => ({id, name, about, tags, credit, parts: {...CLEAN, ...parts}, look: l});

/** What the 3D style asks of the PC, and what it does differently. */
export const STUDIO3D_NOTE = 'Real 3D takes about 2 to 3 times longer to render, on the graphics card. Words stay flat and sharp on top of the 3D, in your fonts. On a see-through track the studio is a layer of its own, and the soft shadows are drawn on the objects. Every object is built by the app: nothing is downloaded and nothing new is installed.';

export const styles: Record<string, Style> = Object.fromEntries([
  style('clean', 'Clean motion', 'Flat shapes and bold type that slide in quickly, hold still and fade. The calm one that fits any topic.', {},
    look({bg: '#0B0C10', text: '#F4F4F2', main: '#F5A623', second: '#5EC8F2', third: '#9BE15D', muted: '#A3A3A8'}, 'Barlow Condensed', 'Barlow Condensed', 'Inter'), ['Calm', 'Any topic']),
  style('explainer-1', 'Explainer 1', 'A full explainer on a still dark ground: the exact spoken words on a rounded tag, one framed picture per idea right under it, numbered lists with the point being said lit, big stacked numbers. Calm: a short fade up, then it holds.',
    {backdrop: 'plain', motion: 'smooth', material: 'label', title: 'quiet', change: 'fade', kit: 'explainer'},
    look({bg: '#070B1F', text: '#FFFFFF', main: '#FA0064', second: '#8498E6', third: '#465B98', muted: '#A4B6F2'}, 'Archivo Black', 'Archivo Black', 'Nunito'), ['Explainer', 'Calm', 'Dark']),
  style('scenes-1', 'Script scenes 1', 'Every line becomes a small drawn scene with almost no words: flat line drawings standing on a ground line, the one thing that matters filled in colour. A number may stand on a sign in the picture; nothing else is written.',
    {backdrop: 'plain', motion: 'trace', material: 'hair', title: 'quiet', change: 'fade', kit: 'drawn'},
    look({bg: '#070B1F', text: '#FFFFFF', main: '#FA0064', second: '#8498E6', third: '#465B98', muted: '#A4B6F2'}, 'Archivo Black', 'Archivo Black', 'Nunito', 'JetBrains Mono', 12), ['Drawn', 'No text', 'Story']),
  style('hook-1', 'Hook 1', 'The opening of a video in many short calm beats. Every picture says the line on its own: no titles, words only on a sign, a card or a name tag inside the picture. Centred, always slowly moving in, a soft zoom from beat to beat.',
    {backdrop: 'plain', motion: 'smooth', material: 'app', title: 'quiet', change: 'zoom', kit: 'hook'},
    look({bg: '#070B1F', text: '#FFFFFF', main: '#FA0064', second: '#8498E6', third: '#465B98', muted: '#A4B6F2'}, 'Archivo Black', 'Archivo Black', 'Nunito', 'JetBrains Mono', 9), ['Hook', 'Intro', 'Calm']),
  style('vox', 'Vox 1', 'A paper collage moved by hand: real pictures cut out and printed in dots, torn strips, a highlighter, red yarn between pins, newspaper cuttings and a paper map of the world.',
    {backdrop: 'paper', motion: 'stepped', material: 'cutout', title: 'torn', change: 'cut', kit: 'vox', finish: 'grain'},
    look({bg: '#EFE9DC', text: '#17130E', main: '#E23B2E', second: '#1E8FC6', third: '#F2A71B', muted: '#6B6254'}, 'Fraunces', 'Fraunces', 'Archivo'), ['Paper', 'News', 'Stop-motion']),
  style('paperclip', 'Paper clip desk', 'Sheets, index cards and photos dropped on a desk, held by paper clips and tape and joined with red string, like a case being put together.',
    {backdrop: 'desk', motion: 'drop', material: 'clipped', title: 'card', change: 'sheet', cast: 'string', finish: 'vignette'},
    look({bg: '#D9C7A6', text: '#2A2118', main: '#C0281F', second: '#22577A', third: '#8A6A12', muted: '#6A5A45'}, 'Special Elite', 'Archivo Black', 'Courier Prime'), ['Paper', 'Story', 'Documents']),
  style('cartoon', 'Cartoon story', 'A round cartoon person who talks, points and reacts in a little room. Thick outlines, speech bubbles, squash and bounce, and a closing circle between scenes.',
    {backdrop: 'room', motion: 'bounce', material: 'toon', title: 'speech', change: 'iris', cast: 'person'},
    look({bg: '#CFE8F3', text: '#1B1F3B', main: '#E8472B', second: '#2B6FD6', third: '#F7B32B', muted: '#4E5B78'}, 'Baloo 2', 'Baloo 2', 'Nunito'), ['Character', 'Cartoon', 'Friendly']),
  style('space', 'Kurzgesagt 1', 'Flat science cartoon in deep space. Ideas are glowing planets with moons and rings, and the camera flies through one scene into the next.',
    {backdrop: 'space', motion: 'bounce', material: 'orb', title: 'planet', change: 'zoom'},
    look({bg: '#1A1147', text: '#FFFFFF', main: '#FF8A1F', second: '#2CC7F5', third: '#F5488E', muted: '#B9AFE6'}, 'Baloo 2', 'Baloo 2', 'Nunito'), ['Space', 'Science', 'Flat']),
  style('whiteboard', 'Whiteboard', 'A marker pen writes every word and draws every line and box as it is said, then circles what matters.',
    {backdrop: 'board', motion: 'write', material: 'marker', title: 'written', change: 'pan', cast: 'pen'},
    look({bg: '#FBFBF8', text: '#22252B', main: '#E4572E', second: '#1F6FB2', third: '#2E9E5B', muted: '#666C76'}, 'Patrick Hand', 'Patrick Hand', 'Patrick Hand', 'JetBrains Mono', 12), ['Hand drawn', 'Teaching', 'Bright']),
  style('chalkboard', 'Chalkboard lesson', 'A school board with its wooden frame and wiped-out smears. Chalk works everything out by hand: sums, tallies, hatched bars, a T-table, and the answer in a box.',
    {backdrop: 'slate', motion: 'chalk', material: 'chalk', title: 'written', change: 'pan', cast: 'pen', kit: 'board'},
    look({bg: '#16241F', text: '#F1F0E6', main: '#F7DC6F', second: '#7EC8E3', third: '#F1948A', muted: '#A9B8AE'}, 'Kalam', 'Kalam', 'Kalam', 'JetBrains Mono', 14), ['Hand drawn', 'Teaching', 'Dark']),
  style('graph-paper', 'Dark graph paper', 'Black measuring paper with a slow scanner light. Thin precise lines and small readouts trace themselves in. Quiet and technical.',
    {backdrop: 'graph', motion: 'trace', material: 'draft', title: 'plate', change: 'fade'},
    look({bg: '#050B10', text: '#E6F1F3', main: '#67E8F9', second: '#6EE7B7', third: '#FBBF24', muted: '#86A0A8'}, 'IBM Plex Mono', 'IBM Plex Mono', 'Inter'), ['Technical', 'Data', 'Dark']),
  style('aurora', 'Kallaway', 'The dark, premium creator look: lit glass cards floating over a glow that rises from below. Everything glides slowly into focus.',
    {backdrop: 'aurora', motion: 'glide', material: 'glow', title: 'glow', change: 'blur', finish: 'film'},
    look({bg: '#0A0E14', text: '#F0EEE9', main: '#37BDF8', second: '#8C7BFF', third: '#F5D82A', muted: '#9AA4B2'}, 'Plus Jakarta Sans', 'Plus Jakarta Sans', 'Inter', 'JetBrains Mono', 20), ['Premium', 'Dark', 'Calm']),
  style('glass', 'Frosted glass', 'App-like panes of frosted glass, gently bobbing over big soft blobs of colour.',
    {backdrop: 'blobs', motion: 'glide', material: 'glass', title: 'window', change: 'blur'},
    look({bg: '#DCE2FB', text: '#1C2250', main: '#D6246E', second: '#3557E8', third: '#0F9F7B', muted: '#545C8C'}, 'Plus Jakarta Sans', 'Plus Jakarta Sans', 'Inter', 'JetBrains Mono', 16), ['Premium', 'App', 'Bright']),
  style('kinetic', 'Kinetic type', 'Nothing but words. They slam in, push each other away and fill the frame, and their size says how much. No cards, no bars, no icons.',
    {backdrop: 'flat', motion: 'slam', material: 'type', title: 'poster', change: 'band', kit: 'type'},
    look({bg: '#FFCE2E', text: '#121212', main: '#E02B12', second: '#13294B', third: '#0B7A5B', muted: '#5E4C10'}, 'Archivo Black', 'Archivo Black', 'Archivo'), ['Type', 'Loud', 'Fast']),
  style('neon', 'Neon signs', 'Glowing tubes on a dark street. Signs flicker on, frames rush past like a tunnel, and charts are bent from light.',
    {backdrop: 'tunnel', motion: 'flicker', material: 'tube', title: 'sign', change: 'zoom'},
    look({bg: '#12061F', text: '#FFE9FB', main: '#FF5AD9', second: '#5FF4FF', third: '#B7FF4A', muted: '#C3A5D6'}, 'Righteous', 'Righteous', 'Montserrat'), ['Neon', 'Night', 'Retro']),
  style('comic', 'Comic book', 'Every graphic is a page of a comic: inked panels with caption boxes, speech and shout bubbles, printed dots, speed lines, and drawn people who react to what is said.',
    {backdrop: 'rays', motion: 'bounce', material: 'ink', title: 'burst', change: 'band', kit: 'comic'},
    look({bg: '#FFE45C', text: '#141414', main: '#D7263D', second: '#1B5FBF', third: '#FFFFFF', muted: '#5B4E12'}, 'Bangers', 'Bangers', 'Comic Neue'), ['Cartoon', 'Loud', 'Playful']),
  style('pixel', 'Pixel game', 'An old video game: dialog boxes, blocks that jump into place, bars that fill like health, and a small robot.',
    {backdrop: 'pixels', motion: 'block', material: 'pixel', title: 'dialog', change: 'blocks', cast: 'robot'},
    look({bg: '#1B1B3A', text: '#F7F7FF', main: '#FFD23F', second: '#3BCEAC', third: '#EE4266', muted: '#A9A9D0'}, 'Press Start 2P', 'Press Start 2P', 'Jersey 15'), ['Game', 'Retro', 'Character']),
  style('blueprint', 'Blueprint', 'An engineer’s blue sheet. Lines draw themselves, with measures, corner marks and a title block.',
    {backdrop: 'blueprint', motion: 'trace', material: 'draft', title: 'plate', change: 'doors'},
    look({bg: '#123E7C', text: '#F2F7FF', main: '#FFD166', second: '#9AD1FF', third: '#FF9F80', muted: '#B5CCEC'}, 'Space Grotesk', 'Space Grotesk', 'IBM Plex Mono'), ['Technical', 'Line drawing']),
  style('vhs', 'Retro VHS', 'A worn tape from the eighties: screen lines, colour fringes, tracking noise and a player display in the corner.',
    {backdrop: 'tape', motion: 'glitch', material: 'tape', title: 'player', change: 'static', finish: 'scan'},
    look({bg: '#14101F', text: '#F3F1FF', main: '#FF4F8B', second: '#33E1ED', third: '#FFE066', muted: '#B6AECF'}, 'VT323', 'VT323', 'VT323'), ['Retro', 'Night']),
  style('brutal', 'Neo-brutalism', 'Loud flat colours, thick black borders and hard shadows. Boxes are shoved into place and stacked a little crooked.',
    {backdrop: 'bold', motion: 'push', material: 'brutal', title: 'stack', change: 'sheet'},
    look({bg: '#F4EFE6', text: '#111111', main: '#FF6B35', second: '#4D7CFE', third: '#FFD60A', muted: '#57524A'}, 'Archivo Black', 'Archivo Black', 'Space Grotesk'), ['Loud', 'Bright']),
  style('clay', 'Soft clay', 'Matte clay toys on a warm studio floor. Everything lands with a soft squash.',
    {backdrop: 'studio', motion: 'bounce', material: 'clay', title: 'toy', change: 'blur'},
    look({bg: '#F3E7DA', text: '#3D2F2A', main: '#E26D6D', second: '#4F8FD9', third: '#E5A82E', muted: '#7B685E'}, 'Fredoka', 'Fredoka', 'Nunito'), ['Soft', 'Friendly']),
  style('halftone', 'Halftone print', 'A two-ink poster. Big circles of printed dots swell and shrink behind strong, simple type.',
    {backdrop: 'halftone', motion: 'push', material: 'dots', title: 'spot', change: 'slats', finish: 'grain'},
    look({bg: '#F6EFE2', text: '#1D2A44', main: '#E4452C', second: '#1D6A96', third: '#D99A1C', muted: '#5F6674'}, 'Anton', 'Anton', 'Archivo'), ['Print', 'Poster']),
  style('bauhaus', 'Bauhaus', 'Circles, half circles and bars turn into place and build each picture. Primary colours, strict and playful.',
    {backdrop: 'shapes', motion: 'turn', material: 'geo', title: 'compose', change: 'doors'},
    look({bg: '#F1E9D8', text: '#1A1A1A', main: '#D62828', second: '#1D4E89', third: '#F2B21B', muted: '#615A4D'}, 'Jost', 'Jost', 'Jost'), ['Print', 'Geometric']),
  style('deco', 'Art deco', 'Gold fans and double lines that open from the middle, like a grand cinema in the twenties. Slow and elegant.',
    {backdrop: 'fans', motion: 'unfold', material: 'deco', title: 'marquee', change: 'doors', finish: 'vignette'},
    look({bg: '#0E1A1F', text: '#F5E9CF', main: '#D9AE5F', second: '#6FB3A8', third: '#E08E6D', muted: '#AC9F84'}, 'Limelight', 'Limelight', 'Josefin Sans', 'JetBrains Mono', 16), ['Elegant', 'Retro']),
  style('split-flap', 'Split-flap board', 'A station departure board. Letters flip through the alphabet until each word lands.',
    {backdrop: 'station', motion: 'flip', material: 'tile', title: 'flaps', change: 'slats'},
    look({bg: '#17181A', text: '#F6F1E3', main: '#FFC53A', second: '#7CC4FF', third: '#8FE388', muted: '#A3A29C'}, 'Oswald', 'Oswald', 'Oswald'), ['Type', 'Retro']),
  style('terminal', 'Terminal', 'Green text on black. Everything is typed, boxes are made of characters and bars are rows of blocks.',
    {backdrop: 'terminal', motion: 'type', material: 'ascii', title: 'prompt', change: 'cut', finish: 'scan'},
    look({bg: '#030805', text: '#C9FFD9', main: '#3DFF8A', second: '#5AD1FF', third: '#FFD75A', muted: '#6FA883'}, 'JetBrains Mono', 'JetBrains Mono', 'JetBrains Mono'), ['Technical', 'Code', 'Dark']),
  style('isometric', 'Isometric blocks', 'A little world of solid blocks that rise and fall in a wave. Charts are stacked in three tones.',
    {backdrop: 'blocks', motion: 'bounce', material: 'iso', title: 'skyline', change: 'pan'},
    look({bg: '#E9DCF7', text: '#2A2150', main: '#2A7FB8', second: '#E0527A', third: '#1E9C86', muted: '#655C88'}, 'Montserrat', 'Montserrat', 'Montserrat'), ['3D look', 'Data', 'Bright']),
  style('ps2', 'PS2', 'Every graphic is a screen of an early console game: a mission that starts, a pause menu, a garage with stat bars, a character select, a loading screen. Radar and stars stay in the corners.',
    {backdrop: 'city', motion: 'slam', material: 'hud', title: 'mission', change: 'cut', kit: 'game', finish: 'scan'},
    look({bg: '#150E2B', text: '#FFFFFF', main: '#FFC53D', second: '#6C8CFF', third: '#FF5C8A', muted: '#C4BCE0'}, 'Oswald', 'Oswald', 'Barlow Condensed', 'JetBrains Mono', 9), ['3D', 'Game', 'Night'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('sims', 'Sims', 'A cut-away doll house seen from above with somebody living in it, a floating green crystal and glossy game panels.',
    {backdrop: 'house', motion: 'bounce', material: 'panel', title: 'panel', change: 'iris'},
    look({bg: '#123A6B', text: '#FFFFFF', main: '#58C93F', second: '#2F7FD8', third: '#FFC83D', muted: '#C5D9F0'}, 'Fredoka', 'Fredoka', 'Nunito', 'JetBrains Mono', 9), ['3D', 'Game', 'Bright'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('roblox', 'Roblox', 'Block people cheer on a sunny plaza of studs. Words pop up one at a time, big, white and outlined.',
    {backdrop: 'plaza', motion: 'bounce', material: 'sticker', title: 'sticker', change: 'zoom'},
    look({bg: '#FFFFFF', text: '#1B2430', main: '#F0442E', second: '#2479E8', third: '#FFC21A', muted: '#586577'}, 'Montserrat', 'Montserrat', 'Montserrat', 'JetBrains Mono', 9), ['3D', 'Game', 'Bright', 'Playful'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('anthropic', 'Anthropic', 'One horizon that never moves while whole worlds change around it: stars, a sunrise, the sea, the moon, a city. Very little text. Quiet and large.',
    {backdrop: 'horizon', motion: 'glide', material: 'type', title: 'quiet', change: 'cut', finish: 'film'},
    look({bg: '#141417', text: '#F3EFE6', main: '#D97757', second: '#8FA9C9', third: '#C9B27C', muted: '#A8A399'}, 'Newsreader', 'Newsreader', 'Inter', 'JetBrains Mono', 22), ['Calm', 'Cinematic', 'Little text'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('vox-2', 'Vox 2', 'A paper map on a desk. The camera travels from pin to pin along a red thread, and cuttings with highlighted headlines are laid on top.',
    {backdrop: 'map', motion: 'drop', material: 'cutout', title: 'headline', change: 'fade', finish: 'grain'},
    look({bg: '#EDE3CB', text: '#1D1A14', main: '#D93A2B', second: '#3C7F93', third: '#F2C230', muted: '#6A6150'}, 'Newsreader', 'Archivo Black', 'Archivo', 'JetBrains Mono', 9), ['Paper', 'Map', 'News'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('low-poly', 'Low-poly', 'Faceted hills, firs, a small house and a waiting dog in falling snow, drawn in chunky pixels like a game from the nineties.',
    {backdrop: 'hills', motion: 'stepped', material: 'pixel', title: 'sticker', change: 'fade'},
    look({bg: '#3A2E3F', text: '#FFF6E5', main: '#FFD84D', second: '#8FC98B', third: '#FF9E6B', muted: '#CDBFC4'}, 'Jersey 15', 'Jersey 15', 'Jersey 15', 'JetBrains Mono', 9), ['3D', 'Game', 'Warm'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('minecraft', 'Minecraft', 'A voxel meadow where a cottage builds itself, a few blocks more with every scene. Pixel letters and block panels.',
    {backdrop: 'voxels', motion: 'block', material: 'pixel', title: 'sticker', change: 'blocks'},
    look({bg: '#2B2B2B', text: '#FFFFFF', main: '#FFE14D', second: '#6CC24A', third: '#5AC8E8', muted: '#C9C9C9'}, 'Jersey 15', 'Jersey 15', 'Jersey 15', 'JetBrains Mono', 9), ['3D', 'Game', 'Building'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('zack-d-films', 'Zack D. Films', 'A smooth 3D test studio with a glossy figure and shock waves running over a ball. Bold captions, quick cuts, for “what would happen if”.',
    {backdrop: 'lab', motion: 'slam', material: 'clay', title: 'sticker', change: 'cut'},
    look({bg: '#DCE6F0', text: '#16202C', main: '#E5352B', second: '#2F6FB5', third: '#F2A71B', muted: '#56667A'}, 'Montserrat', 'Montserrat', 'Montserrat', 'JetBrains Mono', 9), ['3D', 'Science', 'Bold'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('kurzgesagt-2', 'Kurzgesagt 2', 'Planets in a row, to compare sizes, with every idea on a small coloured tag. The camera moves on to the next one.',
    {backdrop: 'scale', motion: 'bounce', material: 'label', title: 'planet', change: 'fade'},
    look({bg: '#160F3F', text: '#FFFFFF', main: '#FFB13B', second: '#3FA9F5', third: '#E8527A', muted: '#B7B0E0'}, 'Poppins', 'Poppins', 'Poppins', 'JetBrains Mono', 9), ['Space', 'Science', 'Flat'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('dan-koe', 'Dan Koe', 'Black, white and one line. A dot becomes a line, the line splits, and scene by scene it grows into a tree.',
    {backdrop: 'tree', motion: 'glide', material: 'hair', title: 'quiet', change: 'fade'},
    look({bg: '#000000', text: '#F4F4F4', main: '#FFFFFF', second: '#CFCFCF', third: '#9E9E9E', muted: '#A0A0A0'}, 'Inter', 'Inter', 'Inter', 'JetBrains Mono', 20), ['Minimal', 'Calm', 'Line drawing'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('stick-figure', 'Stick figure', 'A white stick person on a wooden deck under a wide sky, who talks, points and panics. Thick outlines and outlined captions.',
    {backdrop: 'deck', motion: 'bounce', material: 'toon', title: 'sticker', change: 'iris', cast: 'stick'},
    look({bg: '#9CD3F2', text: '#1A1A1A', main: '#D8342B', second: '#2F62B0', third: '#F5B93A', muted: '#43566B'}, 'Poppins', 'Poppins', 'Poppins', 'JetBrains Mono', 9), ['Character', 'Funny', 'Cartoon'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('map-route', 'Map route', 'Everything happens on a map. Routes draw themselves through a white city, steps are stops, amounts are distances and a comparison is two ways to the same pin.',
    {backdrop: 'streets', motion: 'glide', material: 'app', title: 'route', change: 'fade', kit: 'route'},
    look({bg: '#F3F5F8', text: '#14181F', main: '#1F6FEB', second: '#12A150', third: '#F59E0B', muted: '#5D6876'}, 'Inter', 'Inter', 'Inter', 'JetBrains Mono', 16), ['3D', 'Map', 'Clean'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('breakdown', 'Breakdown', 'One device comes apart in the air: its layers lift off each other and turn slowly, while thin lines and labels explain the parts.',
    {backdrop: 'layers', motion: 'trace', material: 'draft', title: 'quiet', change: 'fade', finish: 'film'},
    look({bg: '#0D0F13', text: '#F2F4F8', main: '#8B7BFF', second: '#62C6FF', third: '#F2B35B', muted: '#98A1B0'}, 'Inter', 'Inter', 'Inter', 'JetBrains Mono', 9), ['3D', 'Technical', 'Dark'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('graph', 'Graph', 'White page, one thin line that climbs with a dot at its end, and big plain numbers. Nothing else.',
    {backdrop: 'curve', motion: 'smooth', material: 'hair', title: 'quiet', change: 'fade'},
    look({bg: '#FFFFFF', text: '#0B0B0B', main: '#0B0B0B', second: '#4A4A4A', third: '#8A8A8A', muted: '#6E6E6E'}, 'Inter', 'Inter', 'Inter', 'JetBrains Mono', 9), ['Minimal', 'Data', 'Bright'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('minimalistic', 'Minimalistic graphics', 'Thin white steps on black and one dot that takes the next step with every scene.',
    {backdrop: 'steps', motion: 'glide', material: 'hair', title: 'quiet', change: 'fade'},
    look({bg: '#050505', text: '#F2F2F2', main: '#FFFFFF', second: '#BDBDBD', third: '#8C8C8C', muted: '#9A9A9A'}, 'Inter', 'Inter', 'Inter', 'JetBrains Mono', 18), ['Minimal', 'Calm', 'Line drawing'], {by: 'Artem Novitckii', from: 'claude-animation-skills', url: 'https://github.com/artemnovitckii/claude-animation-skills', licence: 'MIT'}),
  style('pop-up-book', 'Pop-up book', 'A paper book: cut hills, houses and a sun stand up out of the page, and facts hang on paper tags.',
    {backdrop: 'popup', motion: 'turn', material: 'cutout', title: 'torn', change: 'sheet', finish: 'grain'},
    look({bg: '#F6EBD6', text: '#2C2A33', main: '#D9534F', second: '#4A90A4', third: '#F0B429', muted: '#6D6459'}, 'Fredoka', 'Fredoka', 'Nunito', 'JetBrains Mono', 9), ['Paper', 'Playful', 'Story'], {by: 'Theo (theoardley)', from: 'Subclip community skills, popup-book-studio', url: 'https://github.com/subclip-app/community-video-editing-skills/tree/main/skills/popup-book-studio', licence: 'MIT'}),
  style('history', 'History, I guess', 'Fast and deadpan: the camera dives into a two-colour world map, big misprinted words, and a stick person who shrugs.',
    {backdrop: 'globe', motion: 'slam', material: 'brutal', title: 'misprint', change: 'cut', cast: 'stick'},
    look({bg: '#2C6BF0', text: '#FFFFFF', main: '#4A2BE0', second: '#4FCB72', third: '#FF7AB0', muted: '#D5E2FF'}, 'Poppins', 'Poppins', 'Poppins', 'JetBrains Mono', 9), ['Map', 'Funny', 'Loud'], {by: 'Theo (theoardley)', from: 'Subclip community skills, history-i-guess', url: 'https://github.com/subclip-app/community-video-editing-skills/tree/main/skills/history-i-guess', licence: 'MIT'}),
  style('dark-story', 'Dark story', 'Grey pencil on black: a corridor, a door, trembling lines and a single red light for the twist.',
    {backdrop: 'hall', motion: 'flicker', material: 'chalk', title: 'quiet', change: 'cut', finish: 'vignette'},
    look({bg: '#101010', text: '#E9E9E9', main: '#FF3B30', second: '#B9B9B9', third: '#8E8E8E', muted: '#A3A3A3'}, 'Special Elite', 'Special Elite', 'Special Elite', 'JetBrains Mono', 9), ['Story', 'Dark', 'Hand drawn'], {by: 'Theo (theoardley)', from: 'Subclip community skills, dark-story-reels', url: 'https://github.com/subclip-app/community-video-editing-skills/tree/main/skills/dark-story-reels', licence: 'MIT'}),
  style('one-line', 'One-line drawing', 'A whole landscape drawn with one unbroken golden line on deep blue, a little further with every scene.',
    {backdrop: 'oneline', motion: 'trace', material: 'hair', title: 'quiet', change: 'fade'},
    look({bg: '#101A33', text: '#F3EAD3', main: '#E8C88A', second: '#8FB2E8', third: '#F08A4B', muted: '#A9B1C6'}, 'Newsreader', 'Newsreader', 'Inter', 'JetBrains Mono', 14), ['Line drawing', 'Calm', 'Elegant'], {by: 'cloveric', from: 'Subclip community skills, claude-drawing-skill', url: 'https://github.com/subclip-app/community-video-editing-skills/tree/main/skills/claude-drawing-skill', licence: 'MIT'}),
  style('ink-wash', 'Ink wash', 'Watercolour spreads over paper and dries, with hills in the mist. Words settle in softly.',
    {backdrop: 'wash', motion: 'glide', material: 'wash', title: 'written', change: 'blur', finish: 'grain'},
    look({bg: '#F7F2E8', text: '#23262B', main: '#B5443A', second: '#3E6C88', third: '#C99A3B', muted: '#6C675E'}, 'Newsreader', 'Newsreader', 'Newsreader', 'JetBrains Mono', 18), ['Painted', 'Calm', 'Paper'], {by: 'cloveric', from: 'Subclip community skills, claude-drawing-skill', url: 'https://github.com/subclip-app/community-video-editing-skills/tree/main/skills/claude-drawing-skill', licence: 'MIT'}),
  style('cutaway', '3D cutaway', 'A house on a block of earth that is cut open. Scene by scene the hole goes deeper and shows what lies below.',
    {backdrop: 'soil', motion: 'bounce', material: 'label', title: 'sticker', change: 'fade'},
    look({bg: '#CFE6F5', text: '#1B2430', main: '#D9480F', second: '#2B7FB8', third: '#E0A11B', muted: '#50606F'}, 'Montserrat', 'Montserrat', 'Montserrat', 'JetBrains Mono', 9), ['3D', 'Science', 'Bright'], {by: 'Theo (theoardley)', from: 'Subclip community skills, whatif-3d-studio', url: 'https://github.com/subclip-app/community-video-editing-skills/tree/main/skills/whatif-3d-studio', licence: 'MIT'}),
  style('flat-vector', 'Flat landscape', 'Bright flat hills at different speeds, a train, clouds and small trees. Round, friendly cards.',
    {backdrop: 'landscape', motion: 'bounce', material: 'app', title: 'own', change: 'pan'},
    look({bg: '#A9DDF3', text: '#15324A', main: '#E8503A', second: '#3E9F6E', third: '#F8B93C', muted: '#41637A'}, 'Poppins', 'Poppins', 'Poppins', 'JetBrains Mono', 9), ['Flat', 'Bright', 'Friendly'], {by: 'bangtutorial', from: 'Subclip community skills, bang-motion', url: 'https://github.com/subclip-app/community-video-editing-skills/tree/main/skills/bang-motion', licence: 'MIT'}),
  style('synthwave', 'Synthwave', 'A striped sun over a glowing grid that rolls towards you. Neon outlines and wide letters.',
    {backdrop: 'synth', motion: 'glide', material: 'tube', title: 'sign', change: 'zoom'},
    look({bg: '#180A33', text: '#FFEFFB', main: '#FF4FA3', second: '#3BE8FF', third: '#FFC24D', muted: '#C6ABDC'}, 'Righteous', 'Righteous', 'Montserrat', 'JetBrains Mono', 16), ['Retro', 'Neon', 'Night'], {by: 'Vincentwei1021', from: 'Subclip community skills, mg-styles-15', url: 'https://github.com/subclip-app/community-video-editing-skills/tree/main/skills/mg-styles-15', licence: 'MIT'}),
  style('studio3d', '3D motion', 'Clean 3D like a product film: rounded objects in glass and satin, soft studio light, a camera that glides. Every chart, list and title is built in real 3D.',
    {backdrop: 'sweep', motion: 'glide', material: 'glass', title: 'quiet', change: 'pan', kit: 'studio3d'},
    look({bg: '#0E1630', text: '#F6F1EA', main: '#F2643A', second: '#3F7BE8', third: '#7655E8', muted: '#A9B3CF'}, 'Inter', 'Inter', 'Inter'), ['Calm', '3D', 'Any topic']),
  style('editorial', 'Magazine', 'A printed magazine spread: huge serif headlines, one thin rule, one red word and a lot of white.',
    {backdrop: 'plain', motion: 'push', material: 'type', title: 'editorial', change: 'sheet'},
    look({bg: '#F5F1EA', text: '#151515', main: '#D2232A', second: '#3A5A78', third: '#B98A2F', muted: '#6A655D'}, 'Playfair Display', 'Playfair Display', 'Inter', 'JetBrains Mono', 9), ['Minimal', 'Elegant', 'Bright'], {by: 'nexu-io', from: 'Subclip community skills, open-design-video-templates', url: 'https://github.com/subclip-app/community-video-editing-skills/tree/main/skills/open-design-video-templates', licence: 'Apache-2.0'}),
].map((s) => [s.id, s]));
styles.studio3d.note = STUDIO3D_NOTE;
