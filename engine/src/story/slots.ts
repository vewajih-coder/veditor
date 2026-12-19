// The pictures, clips and web pages a scene shows. A slot is any part of its props that asks for one. The same rule as
// pictures() in studio/render.py.
export type Slot = {
  /** Plain words to look for, or the address of a web page. */
  search?: string; url?: string; find?: string;
  src?: string; kind?: string; caption?: string;
  /** Width and height of the linked file. */
  size?: [number, number];
  /** What matters in it, 0 to 1 from the left and from the top. */
  focus?: [number, number];
  move?: string; mark?: string;
  /** Where the words of `find` are on the page: left, top, width, height, 0 to 1. */
  found?: [number, number, number, number][];
  at?: number;
};
const isSlot = (x: any) => !!x && typeof x === 'object' && !Array.isArray(x) && ['search', 'url', 'src'].some((k) => typeof x[k] === 'string');

/** Every slot with where it is: '' for the props themselves, 'pictures.1', 'before'. */
export const slots = (props: any, key = ''): {key: string; slot: Slot}[] => {
  if (!props || typeof props !== 'object') return [];
  const inner = Object.entries(props).flatMap(([k, v]) => (v && typeof v === 'object' ? slots(v, key ? `${key}.${k}` : k) : []));
  return isSlot(props) ? [{key, slot: props}, ...inner] : inner;
};

/** The props with one slot changed. */
export const withSlot = <T,>(props: T, key: string, change: Partial<Slot>): T => {
  if (!key) return {...props, ...change};
  const [first, ...rest] = key.split('.');
  const copy: any = Array.isArray(props) ? [...props] : {...props};
  copy[first] = withSlot(copy[first], rest.join('.'), change);
  return copy;
};

export const mapSrc = (props: Record<string, any>, to: (src: string) => string): Record<string, any> =>
  slots(props).reduce((p, {key, slot}) => (slot.src ? withSlot(p, key, {src: to(slot.src)}) : p), props);

export const MOVES = ['in', 'out', 'right', 'left', 'up', 'down', 'closer'] as const;
export const MARKS = ['circle', 'box', 'arrow', 'underline', 'spot'] as const;

/** Where a picture of `lw` by `lh` sits in a frame of `w` by `h`: it always covers it, with the focus where the movement wants it. */
export const camera = (move: string, t: number, sec: number, [w, h]: [number, number], [lw, lh]: [number, number], [fx, fy]: [number, number]) => {
  const keep = (v: number, frame: number, layer: number) => Math.min(0, Math.max(frame - layer, v));
  const smooth = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  // It looks at the whole first, then goes to the spot and keeps drifting a little.
  const near = move === 'closer' ? smooth((t * sec - Math.min(1.2, sec * 0.25)) / Math.min(1.8, sec * 0.4)) : 0;
  const pan = ['left', 'right', 'up', 'down'].includes(move);
  const s = move === 'closer' ? 1.02 + near * 0.83 + t * 0.06 : pan ? 1.14 : move === 'out' ? 1.12 - 0.1 * t : 1.02 + 0.1 * t;
  // Never faster than a twentieth of the frame in a second.
  const far = (frame: number) => Math.min(frame * 0.05 * sec, frame * 0.3) * (t - 0.5);
  const dx = move === 'right' ? -far(w) : move === 'left' ? far(w) : 0, dy = move === 'down' ? -far(h) : move === 'up' ? far(h) : 0;
  return {s, x: keep(w / 2 - fx * lw * s + dx, w, lw * s), y: keep(h / 2 - fy * lh * s + dy, h, lh * s), near};
};
