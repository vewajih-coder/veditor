// Objects as plain outlines, 100 wide and 100 high. A style makes them of its own material: cut paper, flat shapes that glow,
// or low-poly models pushed out of these same outlines. Parts are drawn in order, the first one lies at the back.
export type Pt = [number, number];
export type Tone = 'main' | 'second' | 'third' | 'light' | 'dark' | 'metal' | 'wood' | 'leaf';
export type Part = {pts: Pt[]; tone: Tone; /** Said next to it when the object is taken apart or cut open. */ name?: string; /** Parts with the same number move together when it comes apart. */ layer?: number; /** How thick it is as a model. */ deep?: number};

const round = (x: number, y: number, rx: number, ry = rx, from = 0, to = Math.PI * 2, n = 28): Pt[] => Array.from({length: n}, (_, i) => { const a = from + ((to - from) * i) / (to - from >= Math.PI * 2 ? n : n - 1); return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
const rect = (x: number, y: number, w: number, h: number): Pt[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
/** A band that is open in the middle: a handle, a ring. */
const band = (x: number, y: number, rx: number, ry: number, thick: number, from: number, to: number): Pt[] => [...round(x, y, rx, ry, from, to, 16), ...round(x, y, rx - thick, ry - thick, from, to, 16).reverse()];
const turned = (pts: Pt[], x: number, y: number, deg: number): Pt[] => { const a = (deg * Math.PI) / 180; return pts.map(([px, py]) => [x + (px - x) * Math.cos(a) - (py - y) * Math.sin(a), y + (px - x) * Math.sin(a) + (py - y) * Math.cos(a)]); };
const S = Math.PI;

export const THINGS: Record<string, Part[]> = {
  cup: [
    {pts: band(76, 48, 17, 17, 7, -S * 0.5, S * 0.5), tone: 'light', deep: 7},
    {pts: round(47, 88, 44, 6), tone: 'second', deep: 40},
    {pts: [[16, 28], [78, 28], [75, 60], [66, 78], [56, 84], [38, 84], [28, 78], [19, 60]], tone: 'light', deep: 40},
    {pts: round(47, 29, 29, 5), tone: 'dark', deep: 42},
    {pts: rect(17.6, 44, 59, 11), tone: 'main', deep: 41},
  ],
  bean: [
    {pts: turned(round(50, 50, 42, 29), 50, 50, -32), tone: 'wood', deep: 34},
    {pts: turned([[10, 50], [24, 45], [38, 44], [50, 49], [63, 54], [77, 54], [90, 49], [77, 59], [62, 60], [49, 55], [37, 50], [24, 50]], 50, 50, -32), tone: 'dark', deep: 37},
  ],
  sack: [
    {pts: [[30, 22], [70, 22], [84, 40], [90, 66], [84, 90], [66, 96], [34, 96], [16, 90], [10, 66], [16, 40]], tone: 'wood', deep: 46},
    {pts: [[28, 8], [40, 13], [50, 7], [60, 13], [72, 8], [66, 22], [34, 22]], tone: 'wood', deep: 30},
    {pts: rect(31, 19, 38, 6), tone: 'main', deep: 34},
    {pts: round(50, 62, 20), tone: 'light', deep: 49},
    {pts: turned(round(50, 62, 12, 8), 50, 62, -32), tone: 'dark', deep: 51},
  ],
  pot: [
    {pts: [[44, 2], [56, 2], [54, 9], [46, 9]], tone: 'dark', layer: 0, deep: 10},
    {pts: [[30, 15], [46, 9], [54, 9], [70, 15]], tone: 'metal', name: 'Lid', layer: 0, deep: 34},
    {pts: [[70, 18], [88, 18], [88, 46], [81, 46], [81, 25], [69, 25]], tone: 'dark', layer: 1, deep: 10},
    {pts: [[30, 15], [16, 20], [30, 27], [34, 50], [66, 50], [70, 15]], tone: 'metal', name: 'Top', layer: 1, deep: 34},
    {pts: rect(31, 51, 38, 5), tone: 'third', name: 'Filter', layer: 2, deep: 36},
    {pts: [[33, 57], [67, 57], [64, 66], [54, 67], [53, 72], [47, 72], [46, 67], [36, 66]], tone: 'wood', name: 'Coffee', layer: 3, deep: 28},
    {pts: [[33, 60], [67, 60], [74, 96], [26, 96]], tone: 'metal', name: 'Water', layer: 4, deep: 38},
    {pts: rect(31, 58, 38, 4), tone: 'main', layer: 4, deep: 37},
  ],
  // Cut open: each ring lies inside the one before.
  cherry: [
    {pts: round(50, 52, 46, 44), tone: 'main', name: 'Skin', deep: 40},
    {pts: round(50, 52, 38, 36), tone: 'third', name: 'Fruit', deep: 42},
    {pts: round(50, 52, 27, 25), tone: 'light', name: 'Husk', deep: 44},
    {pts: round(50, 52, 21, 19), tone: 'wood', name: 'Bean', deep: 47},
    {pts: [[49, 33], [52, 33], [54, 45], [49, 57], [52, 71], [49, 71], [46, 57], [51, 45]], tone: 'dark', deep: 49},
  ],
  tree: [
    {pts: [[46, 96], [47, 50], [53, 50], [54, 96]], tone: 'wood', deep: 8},
    {pts: [[50, 4], [64, 12], [72, 26], [84, 36], [86, 54], [74, 66], [56, 70], [38, 69], [20, 62], [13, 48], [22, 34], [30, 18]], tone: 'leaf', deep: 50},
    ...([[34, 34], [60, 26], [66, 48], [44, 54], [26, 50]] as Pt[]).map(([x, y]): Part => ({pts: round(x, y, 4.6, 4.6, 0, S * 2, 10), tone: 'main', deep: 54})),
  ],
  ship: [
    ...([[24, 48], [39, 48], [54, 48], [69, 48], [24, 36], [39, 36], [54, 36], [39, 24]] as Pt[]).map(([x, y], i): Part => ({pts: rect(x, y, 14, 11), tone: (['main', 'second', 'third', 'light'] as const)[(i * 3) % 4], deep: 24})),
    {pts: rect(6, 26, 14, 34), tone: 'light', deep: 22},
    {pts: rect(4, 22, 18, 5), tone: 'dark', deep: 24},
    {pts: [[1, 59], [99, 59], [90, 82], [8, 82]], tone: 'dark', deep: 28},
    {pts: [[4.5, 72], [94, 72], [90, 82], [8, 82]], tone: 'main', deep: 29},
  ],
  truck: [
    {pts: rect(2, 24, 62, 48), tone: 'light', deep: 34},
    {pts: rect(2, 42, 62, 9), tone: 'main', deep: 35},
    {pts: [[66, 36], [84, 36], [97, 54], [97, 74], [66, 74]], tone: 'main', deep: 32},
    {pts: [[71, 41], [82, 41], [90, 54], [71, 54]], tone: 'second', deep: 34},
    {pts: rect(2, 72, 95, 6), tone: 'dark', deep: 30},
    ...[18, 46, 82].flatMap((x): Part[] => [{pts: round(x, 79, 10), tone: 'dark', deep: 37}, {pts: round(x, 79, 4.4), tone: 'light', deep: 39}]),
  ],
  shop: [
    {pts: rect(8, 30, 84, 66), tone: 'light', deep: 34},
    {pts: rect(56, 54, 22, 42), tone: 'wood', deep: 36},
    {pts: rect(17, 54, 32, 25), tone: 'second', deep: 36},
    ...[0, 1, 2, 3, 4, 5].map((i): Part => ({pts: [[8 + i * 14, 30], [22 + i * 14, 30], [23.6 + i * 14.6 - 4, 48], [6 + i * 14.6 - 2, 48]], tone: i % 2 ? 'light' : 'main', deep: 46})),
    {pts: rect(20, 12, 60, 18), tone: 'dark', deep: 36},
    {pts: turned(round(50, 21, 8, 5.4), 50, 21, -30), tone: 'third', deep: 38},
  ],
  coin: [{pts: round(50, 50, 44), tone: 'third', deep: 12}, {pts: round(50, 50, 34), tone: 'light', deep: 14}, {pts: [[46, 26], [54, 26], [54, 74], [46, 74]], tone: 'third', deep: 17}],
  house: [{pts: rect(16, 44, 68, 50), tone: 'light', deep: 40}, {pts: [[6, 46], [50, 8], [94, 46]], tone: 'main', deep: 48}, {pts: rect(42, 64, 16, 30), tone: 'wood', deep: 43}, {pts: rect(22, 54, 14, 14), tone: 'second', deep: 42}, {pts: rect(64, 54, 14, 14), tone: 'second', deep: 42}],
};
export const thing = (name?: string): Part[] => THINGS[name ?? ''] ?? THINGS.coin;
export const path = (pts: Pt[]) => `M${pts.map((q) => `${q[0].toFixed(2)} ${q[1].toFixed(2)}`).join('L')}Z`;
/** How far a part has moved when the object is taken apart, on the same 100 by 100. */
export const apart = (parts: Part[], much: number) => { const last = Math.max(...parts.map((p) => p.layer ?? 0)); return (p: Part) => ((p.layer ?? 0) - last / 2) * much; };
