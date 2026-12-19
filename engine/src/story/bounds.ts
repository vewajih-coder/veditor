// The part of the 1000 x 1000 canvas a drawing really uses, so a small one is shown larger. No React here, so it can be tested.
import type {Part} from './scenes';

const num = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
/** Never closer than this: a single dot should not fill the frame. */
const LEAST = 520;

/** [x, y, width, height] with some room around it, including where parts move to. */
export const bounds = (parts: Part[]): [number, number, number, number] => {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const q of parts) {
    const xs: number[] = [], ys: number[] = [];
    const add = (x: number, y: number) => (xs.push(x), ys.push(y));
    const x = num(q.x), y = num(q.y), pen = num(q.width, 8) / 2;
    if (q.shape === 'rect') add(x, y), add(x + num(q.w), y + num(q.h));
    else if (q.shape === 'circle') add(x - num(q.r, 40), y - num(q.r, 40)), add(x + num(q.r, 40), y + num(q.r, 40));
    else if (q.shape === 'line' || q.shape === 'arrow') add(x, y), add(num(q.x2), num(q.y2));
    else if (q.shape === 'text') {
      const size = Math.min(90, Math.max(28, num(q.size, 40))), long = String(q.text ?? '').length * size * 0.6;
      const left = q.anchor === 'start' ? x : q.anchor === 'end' ? x - long : x - long / 2;
      add(left, y - size * 0.7), add(left + long, y + size * 0.7);
    } else if (q.d) {
      // Relative or one-sided commands (h, v, a) would need a real path reader: then the whole canvas is kept.
      if (/[a-yAHV]/.test(q.d)) return [0, 0, 1000, 1000];
      const n = (q.d.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number);
      for (let i = 0; i + 1 < n.length; i += 2) add(n[i], n[i + 1]);
    }
    if (!xs.length) continue;
    const copies = Math.min(40, Math.max(1, Math.round(num(q.copies?.n, 1)))) - 1;
    for (const dx of [0, num(q.move?.x)]) for (const dy of [0, num(q.move?.y)]) for (const c of [0, copies]) {
      const [ox, oy] = [dx + c * num(q.copies?.dx), dy + c * num(q.copies?.dy)];
      l = Math.min(l, ...xs.map((v) => v + ox - pen));
      r = Math.max(r, ...xs.map((v) => v + ox + pen));
      t = Math.min(t, ...ys.map((v) => v + oy - pen));
      b = Math.max(b, ...ys.map((v) => v + oy + pen));
    }
  }
  if (!(r > l && b > t)) return [0, 0, 1000, 1000];
  const room = 14;
  const grow = (a: number, z: number): [number, number] => {
    const size = Math.max(LEAST, z - a + room * 2);
    return [(a + z - size) / 2, size];
  };
  const [x, w] = grow(l, r), [y, h] = grow(t, b);
  return [x, y, w, h].map((v) => Math.round(v)) as [number, number, number, number];
};
