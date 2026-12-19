// A picture cut out of a magazine: printed in black dots, with the white edge the scissors leave. Made from any linked picture.
// One with a see-through background keeps its shape, any other is cut round by hand.
import React, {useLayoutEffect, useRef, useState} from 'react';
import {continueRender, delayRender} from 'remotion';
import * as THREE from 'three';
import {asset} from '../../lib/context';
import {LAND} from '../style/land';
import {R, many} from './base';

// ---------- our own pictures, for the preview of the style
const grey = (v: number, rough = 0.7) => new THREE.MeshStandardMaterial({color: new THREE.Color(v, v, v), roughness: rough});
const ART: Record<string, () => {scene: THREE.Scene; camera: THREE.Camera; w: number; h: number}> = {
  ship: () => {
    const scene = new THREE.Scene(), hull = new THREE.Shape([[-9, 2.2], [-8.4, 0], [8, 0], [9.6, 2.4], [9.9, 3.1], [-9.1, 3]].map(([x, y]) => new THREE.Vector2(x, y))), body = new THREE.Mesh(new THREE.ExtrudeGeometry(hull, {depth: 3.4, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.2, bevelSegments: 2}), grey(0.13));
    body.position.z = -1.7; scene.add(body); const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; scene.add(b); };
    many(7).forEach((i) => many(3).forEach((k) => { const high = 3 + Math.floor(R(`s${i}${k}`) * 2.6); many(high).forEach((j) => { const v = [0.75, 0.42, 0.95, 0.22, 0.58][Math.floor(R(`t${i}${j}${k}`) * 5)]; add(1.62, 0.66, 1.02, -4.6 + i * 1.78, 3.45 + j * 0.69, -1.15 + k * 1.14, grey(v)); many(5).forEach((r) => k === 2 && add(0.05, 0.56, 0.04, -5.24 + i * 1.78 + r * 0.32, 3.45 + j * 0.69, 1.66, grey(v * 0.62))); }); }));
    add(1.7, 4.4, 3.2, -7.3, 5.2, 0, grey(0.92)); add(1.9, 0.5, 3.8, -7.3, 6.9, 0, grey(0.95)); many(6).forEach((i) => add(0.06, 0.34, 0.36, -6.42, 6.5, -1.3 + i * 0.52, grey(0.06))); many(4).forEach((i) => many(4).forEach((j) => add(0.3, 0.26, 0.05, -7.85 + i * 0.4, 3.9 + j * 0.72, 1.62, grey(0.1)))); add(0.9, 1.5, 1, -8.2, 8, 0, grey(0.3)); add(0.1, 2, 0.1, -7, 8.1, 0, grey(0.2)); add(0.14, 2.6, 0.14, 8.6, 4.4, 0, grey(0.3));
    scene.add(new THREE.HemisphereLight('#FFFFFF', '#555555', 1.5)); const sun = new THREE.DirectionalLight('#FFFFFF', 3); sun.position.set(6, 12, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -13, right: 13, top: 13, bottom: -13}); scene.add(sun);
    const camera = new THREE.PerspectiveCamera(24, 1.7, 1, 100); camera.position.set(13, 7.5, 40); camera.lookAt(0.3, 4.2, 0); return {scene, camera, w: 1360, h: 800};
  },
  globe: () => {
    const scene = new THREE.Scene(), g = document.createElement('canvas'); g.width = 2000; g.height = 1000; const p = g.getContext('2d')!; p.fillStyle = '#8f8f8f'; p.fillRect(0, 0, 2000, 1000); p.fillStyle = '#f6f6f6'; p.strokeStyle = '#333'; p.lineWidth = 3; const land = new Path2D(LAND); p.fill(land, 'evenodd'); p.stroke(land); p.strokeStyle = 'rgba(0,0,0,.28)'; p.lineWidth = 2; many(24).forEach((i) => { p.beginPath(); p.moveTo((i * 2000) / 24, 0); p.lineTo((i * 2000) / 24, 1000); p.stroke(); }); many(12).forEach((i) => { p.beginPath(); p.moveTo(0, (i * 1000) / 12); p.lineTo(2000, (i * 1000) / 12); p.stroke(); });
    const map = new THREE.CanvasTexture(g); map.colorSpace = THREE.SRGBColorSpace; const ball = new THREE.Mesh(new THREE.SphereGeometry(4, 64, 48), new THREE.MeshStandardMaterial({map, roughness: 0.4})); ball.rotation.set(0.1, -1.9, 0); const tilt = new THREE.Group(); tilt.rotation.z = -0.35; tilt.position.y = 1.4; tilt.add(ball); const arc = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.16, 12, 60, Math.PI), grey(0.25, 0.3)); arc.rotation.z = -Math.PI / 2; tilt.add(arc); scene.add(tilt);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.1, 0.5, 40), grey(0.2, 0.4)); foot.position.y = -5; const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 1.9, 20), grey(0.3, 0.3)); stem.position.y = -3.9; scene.add(foot, stem, new THREE.HemisphereLight('#FFFFFF', '#444444', 1.2)); const sun = new THREE.DirectionalLight('#FFFFFF', 3.2); sun.position.set(-8, 9, 12); scene.add(sun);
    const camera = new THREE.PerspectiveCamera(24, 0.9, 1, 100); camera.position.set(0, 1.2, 28.5); camera.lookAt(0, 0.45, 0); return {scene, camera, w: 900, h: 1000};
  },
};
const model = (name: string) => {
  const {scene, camera, w, h} = (ART[name] ?? ART.ship)(), canvas = document.createElement('canvas'), gl = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, preserveDrawingBuffer: true});
  gl.setPixelRatio(1); gl.setSize(w, h, false); gl.shadowMap.enabled = true; gl.setClearColor(0, 0); (camera as THREE.PerspectiveCamera).aspect = w / h; (camera as THREE.PerspectiveCamera).updateProjectionMatrix(); gl.render(scene, camera);
  const out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d')!.drawImage(canvas, 0, 0); gl.dispose(); gl.forceContextLoss(); return out;
};

// ---------- printing and cutting
const load = (src: string) => new Promise<HTMLImageElement>((done, fail) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => done(i); i.onerror = fail; i.src = asset(src); });
const EDGE = 15;
const print = (pic: HTMLImageElement | HTMLCanvasElement, seed: string, dots: boolean): HTMLCanvasElement => {
  const pw = pic instanceof HTMLImageElement ? pic.naturalWidth : pic.width, ph = pic instanceof HTMLImageElement ? pic.naturalHeight : pic.height, k = Math.min(1, 1100 / Math.max(pw, ph)), w = Math.round(pw * k), h = Math.round(ph * k), make = (a: number, b: number) => { const c = document.createElement('canvas'); c.width = a; c.height = b; return c; };
  const a = make(w, h), g = a.getContext('2d', {willReadFrequently: true})!; g.drawImage(pic, 0, 0, w, h); const d = g.getImageData(0, 0, w, h), px = d.data;
  let open = 0; for (let i = 3; i < px.length; i += 160) if (px[i] < 24) open++; const shaped = open / (px.length / 160) > 0.03;
  // Stretch the greys of this picture to the full range, so a dull photo still prints well.
  const tones: number[] = []; for (let i = 0; i < px.length; i += 44) if (px[i + 3] > 128) tones.push(0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]); tones.sort((x, y) => x - y); const lo = tones[Math.floor(tones.length * 0.03)] ?? 0, hi = tones[Math.floor(tones.length * 0.97)] ?? 255, cell = 6.2, r = Math.SQRT1_2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; let v = Math.min(1, Math.max(0, (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2] - lo) / Math.max(1, hi - lo))); v = v * v * (3 - 2 * v);
    if (dots) { const s = ((x + y) * r) / cell, t = ((x - y) * r) / cell, m = (Math.cos(s * Math.PI * 2) + Math.cos(t * Math.PI * 2)) / 4 + 0.5, on = Math.min(1, Math.max(0, (v - (1 - m) * 0.94) * 5 + 0.5)); v = v * 0.42 + on * 0.58; }
    px[i] = 24 + v * 226; px[i + 1] = 21 + v * 224; px[i + 2] = 18 + v * 215;
  }
  g.putImageData(d, 0, 0);
  const out = make(w + EDGE * 2 + 8, h + EDGE * 2 + 8), o = out.getContext('2d')!, at = EDGE + 4;
  if (shaped) {
    const flat = make(w, h), q = flat.getContext('2d')!; q.drawImage(a, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#FBF8F0'; q.fillRect(0, 0, w, h);
    many(40).forEach((i) => { const n = (i / 40) * Math.PI * 2, e = EDGE * (0.82 + R(`${seed}${Math.floor(i / 5)}`) * 0.3); o.drawImage(flat, at + Math.cos(n) * e, at + Math.sin(n) * e); }); o.drawImage(a, at, at);
  } else {
    const cut = (inset: number) => { const p = new Path2D(), n = 5, pts: [number, number][] = []; const e = (s: string) => inset + R(`${seed}${s}`) * Math.min(w, h) * 0.035; many(n).forEach((i) => pts.push([at + (w * i) / n + (i ? 0 : e('a')), at + e(`t${i}`)])); many(n).forEach((i) => pts.push([at + w - e(`r${i}`), at + (h * i) / n + (i ? 0 : e('b'))])); many(n).forEach((i) => pts.push([at + w - (w * i) / n - (i ? 0 : e('c')), at + h - e(`d${i}`)])); many(n).forEach((i) => pts.push([at + e(`l${i}`), at + h - (h * i) / n - (i ? 0 : e('f'))])); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
    o.fillStyle = '#FBF8F0'; o.fill(cut(0)); o.save(); o.clip(cut(EDGE * 0.8)); o.drawImage(a, at, at); o.restore();
  }
  return out;
};
const done = new Map<string, HTMLCanvasElement>();
/** The printed cut-out, or nothing while it is being made. `false` when it could not be read. */
export const useCutout = (src: string | undefined, dots = true): HTMLCanvasElement | null | false => {
  const key = `${src} ${dots}`, [, again] = useState(0), [bad, setBad] = useState('');
  useLayoutEffect(() => {
    if (!src || done.has(key) || bad === key) return;
    const wait = delayRender(`Cutting out ${src.slice(0, 60)}`); let on = true;
    (src.startsWith('art:') ? Promise.resolve(model(src.slice(4))) : load(src)).then((pic) => { done.set(key, print(pic, src, dots)); if (done.size > 24) done.delete(done.keys().next().value!); if (on) again((n) => n + 1); }).catch(() => on && setBad(key)).finally(() => continueRender(wait));
    return () => { on = false; continueRender(wait); };
  }, [key, bad]);
  return bad === key ? false : (src && done.get(key)) || null;
};
export const Printed: React.FC<{of: HTMLCanvasElement; style?: React.CSSProperties}> = ({of, style}) => { const ref = useRef<HTMLCanvasElement>(null); useLayoutEffect(() => { const g = ref.current!.getContext('2d')!; g.clearRect(0, 0, of.width, of.height); g.drawImage(of, 0, 0); }, [of]); return <canvas ref={ref} width={of.width} height={of.height} style={{display: 'block', width: '100%', height: '100%', ...style}} />; };
