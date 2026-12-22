// Backgrounds that are little 3D worlds, for the styles that came from claude-animation-skills (MIT, Artem Novitckii).
// The looks are theirs; the worlds are built here so they suit any topic, both shapes and any colours. Every frame is
// worked out from the time alone, so the preview and the finished video are the same.
import React, {useLayoutEffect, useRef} from 'react';
import {random} from 'remotion';
import * as THREE from 'three';
import {useInks} from './material';

type Colours = ReturnType<typeof useInks>;
type Tick = {s: number; since: number; turn: number};
type Built = {scene: THREE.Scene; camera: THREE.Camera; tick: (t: Tick) => void};
type Build = (c: Colours, wide: number) => Built;

const R = (k: string | number) => random(`world${k}`);
const many = (n: number) => Array.from({length: n}, (_, i) => i);
const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return 1 - (1 - t) ** 3; };
const hex = (c: string) => new THREE.Color(/^#/.test(c) ? c : '#888888');
const blend = (a: string | THREE.Color, b: string | THREE.Color, t: number) => new THREE.Color(a instanceof THREE.Color ? a : hex(a)).lerp(b instanceof THREE.Color ? b : hex(b), t);
const matte = (color: THREE.ColorRepresentation, flat = false) => new THREE.MeshStandardMaterial({color, roughness: 0.85, flatShading: flat});
const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; };
const drawn = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, sharp = false) => {
  const k = document.createElement('canvas'); k.width = w; k.height = h; paint(k.getContext('2d')!);
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (sharp) t.magFilter = t.minFilter = THREE.NearestFilter; return t;
};
const sun = (scene: THREE.Scene, color: THREE.ColorRepresentation, power: number, at: [number, number, number], reach: number) => {
  const l = new THREE.DirectionalLight(color, power); l.position.set(...at); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03;
  Object.assign(l.shadow.camera, {left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 200}); scene.add(l); return l;
};

/** A person of blocks. `pose` 0 to 1 raises the arms, `walk` swings the legs. */
const blocky = (shirt: THREE.ColorRepresentation, legs: THREE.ColorRepresentation, skin: THREE.ColorRepresentation, hat?: THREE.ColorRepresentation) => {
  const g = new THREE.Group(), part = (w: number, h: number, d: number, color: THREE.ColorRepresentation, x: number, y: number) => {
    const j = new THREE.Group(); j.position.set(x, y, 0); j.add(box(w, h, d, matte(color), 0, -h / 2, 0)); g.add(j); return j;
  };
  const l = part(0.46, 1, 0.5, legs, -0.25, 1), r = part(0.46, 1, 0.5, legs, 0.25, 1);
  g.add(box(1, 1.05, 0.5, matte(shirt), 0, 1.52, 0));
  const a = part(0.42, 1.02, 0.46, shirt, -0.73, 2.02), b = part(0.42, 1.02, 0.46, shirt, 0.73, 2.02);
  [a, b].forEach((j) => j.add(box(0.43, 0.3, 0.47, matte(skin), 0, -1.02, 0)));
  const look = drawn(64, 64, (c) => { c.fillStyle = `#${new THREE.Color(skin).getHexString()}`; c.fillRect(0, 0, 64, 64); c.fillStyle = '#1b1b1f'; c.beginPath(); c.ellipse(21, 26, 4, 7, 0, 0, 7); c.ellipse(43, 26, 4, 7, 0, 0, 7); c.fill(); c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(32, 36, 13, 0.3, 2.84); c.stroke(); });
  const plain = matte(skin), head = box(0.84, 0.8, 0.8, [plain, plain, plain, plain, new THREE.MeshStandardMaterial({map: look, roughness: 0.8}), plain], 0, 2.47, 0); g.add(head);
  if (hat) { g.add(box(0.9, 0.3, 0.86, matte(hat), 0, 2.96, 0)); }
  return {g, pose: (up: number, walk: number) => { a.rotation.z = -up * 2.7; b.rotation.z = up * 2.7; a.rotation.x = -walk * 0.8; b.rotation.x = walk * 0.8; l.rotation.x = walk * 0.7; r.rotation.x = -walk * 0.7; }, head};
};

/** Night street of an early console game, with a car that never stops. */
const city: Build = (c, wide) => {
  const scene = new THREE.Scene(), night = blend(c.background, '#2A1470', 0.35);
  scene.background = night; scene.fog = new THREE.Fog(night, 14, 88);
  const camera = new THREE.PerspectiveCamera(wide > 1 ? 52 : 70, wide, 0.1, 200);
  scene.add(new THREE.HemisphereLight(blend(c.info, '#8890FF', 0.5), '#24122E', 1.7));
  const colors = [c.primary, c.info, c.alt, '#FFD9A0'];
  const front = (k: number) => drawn(64, 128, (g) => { g.fillStyle = '#17122b'; g.fillRect(0, 0, 64, 128); many(6).forEach((x) => many(13).forEach((y) => { const on = R(`w${k}${x}${y}`); g.fillStyle = on > 0.62 ? (on > 0.9 ? colors[k % 3] : '#ffcf86') : '#2a2348'; g.fillRect(4 + x * 10, 5 + y * 9.4, 6, 5); })); }, true);
  const fronts = many(6).map((k) => { const t = front(k); return new THREE.MeshStandardMaterial({map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.9, roughness: 1}); });
  const street = new THREE.Group(); scene.add(street);
  many(40).forEach((i) => {
    const side = i % 2 ? 1 : -1, h = 10 + R(`h${i}`) * 22, w = 7;
    street.add(box(w, h, 7.4, fronts[i % 6], side * (10.5 + R(`o${i}`) * 2), h / 2, -Math.floor(i / 2) * 8));
    if (i % 3 === 0) { const sign = box(0.3, 3.4, 1.4, new THREE.MeshBasicMaterial({color: hex(colors[i % 3])}), side * 6.6, 5.6, -Math.floor(i / 2) * 8 + 2); street.add(sign); }
    if (i % 4 === 0) { street.add(box(0.14, 5.6, 0.14, matte('#333044'), side * 5.6, 2.8, -Math.floor(i / 2) * 8)); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({color: '#ffdca0'})); lamp.position.set(side * 5.2, 5.6, -Math.floor(i / 2) * 8); street.add(lamp); }
  });
  const road = drawn(128, 256, (g) => { g.fillStyle = '#242039'; g.fillRect(0, 0, 128, 256); many(500).forEach((i) => { g.fillStyle = i % 2 ? '#2c2745' : '#1e1a30'; g.fillRect(R(`rx${i}`) * 128, R(`ry${i}`) * 256, 3, 2); }); g.fillStyle = '#e9b949'; g.fillRect(61, 20, 6, 110); g.fillStyle = '#8d86a8'; g.fillRect(6, 0, 3, 256); g.fillRect(119, 0, 3, 256); }, true); road.repeat.set(1, 22);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(11, 190), new THREE.MeshStandardMaterial({map: road, roughness: 0.42, metalness: 0.25})); ground.rotation.x = -Math.PI / 2; ground.position.z = -70; scene.add(ground);
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(60, 190), matte('#211c36')); walk.rotation.x = -Math.PI / 2; walk.position.set(0, -0.03, -70); scene.add(walk);
  const car = new THREE.Group(), paint = new THREE.MeshStandardMaterial({color: hex(c.primary), roughness: 0.35, metalness: 0.3, flatShading: true}), dark = matte('#15131f');
  car.add(box(2, 0.62, 4.5, paint, 0, 0.72, 0), box(1.7, 0.62, 2.1, dark, 0, 1.3, 0.1), box(1.5, 0.1, 1.8, paint, 0, 1.64, 0.1), box(2.06, 0.18, 0.2, matte('#c9c6d8'), 0, 0.5, 2.26));
  [-0.75, 0.75].forEach((x) => { car.add(box(0.42, 0.18, 0.06, new THREE.MeshBasicMaterial({color: '#ff3030'}), x, 0.86, 2.27)); const beam = new THREE.PointLight('#ffe2a8', 18, 16, 1.6); beam.position.set(x, 0.9, -4); car.add(beam); });
  const wheels = [[-0.98, 1.4], [0.98, 1.4], [-0.98, -1.4], [0.98, -1.4]].map(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10), dark); w.rotation.z = Math.PI / 2; w.position.set(x, 0.4, z); car.add(w); return w; });
  scene.add(car);
  const moving = colors.slice(0, 2).map((k, i) => { const l = new THREE.PointLight(hex(k), 70, 26, 1.5); l.position.set(i ? 5 : -5, 5, -6); scene.add(l); return l; });
  return {scene, camera, tick: ({s, turn}) => {
    const go = s * 11; street.position.z = go % 24 - 4; road.offset.y = (go / 190) * 22;
    const drift = Math.sin(s * 0.7); car.position.set(drift * 1.3, 0, 0); car.rotation.y = -Math.cos(s * 0.7) * 0.14; car.rotation.z = Math.cos(s * 0.7) * 0.03; wheels.forEach((w) => (w.rotation.x = -go));
    moving[0].position.z = ((go * 1.2) % 40) - 30; moving[1].position.z = ((go * 1.2 + 20) % 40) - 30;
    const a = [[0, 3.1, 8.4], [-4.6, 1.7, 6.4], [4.4, 5, 8]][turn % 3]; camera.position.set(a[0] + drift * 0.7, a[1], a[2]); camera.lookAt(drift * 0.9, 1.9, -9);
  }};
};

/** A doll's house room seen from above, with somebody living in it. */
const house: Build = (c, wide) => {
  const scene = new THREE.Scene(); scene.background = blend('#3E7A36', c.background, 0.25);
  const reach = wide > 1 ? 6.2 : 7.4, camera = new THREE.OrthographicCamera(-reach * wide, reach * wide, reach, -reach, 0.1, 100);
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#8A7A5A', 1.5)); sun(scene, '#FFF0D0', 2.4, [6, 12, 8], 12);
  const tiles = drawn(128, 128, (g) => { many(64).forEach((i) => { g.fillStyle = (i + Math.floor(i / 8)) % 2 ? '#C98F5A' : '#B57C4B'; g.fillRect((i % 8) * 16, Math.floor(i / 8) * 16, 15, 15); }); });
  scene.add(box(10, 0.3, 10, new THREE.MeshStandardMaterial({map: tiles, roughness: 0.8}), 0, -0.15, 0), box(90, 0.1, 90, matte(blend('#4E9A42', c.background, 0.12)), 0, -0.3, 0));
  const paper = (a: string | THREE.Color, b: string) => drawn(128, 64, (g) => many(16).forEach((i) => { g.fillStyle = i % 2 ? `#${new THREE.Color(a).getHexString()}` : b; g.fillRect(i * 8, 0, 8, 64); }));
  const wall = (m: THREE.Material, flip: boolean) => { const w = box(flip ? 0.25 : 10, 3.6, flip ? 10 : 0.25, m, flip ? -5 : 0, 1.8, flip ? 0 : -5); scene.add(w); };
  wall(new THREE.MeshStandardMaterial({map: paper(blend(c.info, '#FFFFFF', 0.35), '#F3EBD6')}), false); wall(new THREE.MeshStandardMaterial({map: paper(blend(c.alt, '#FFFFFF', 0.35), '#F8F0DC')}), true);
  const wood = matte('#A9683A'), white = matte('#F4F1EA');
  scene.add(box(2, 1.5, 0.1, matte('#9AD0EE'), 0.4, 2.1, -4.84), box(2.3, 0.14, 0.2, white, 0.4, 1.3, -4.8), box(2.3, 0.14, 0.2, white, 0.4, 2.9, -4.8), box(0.1, 1.6, 0.16, white, 0.4, 2.1, -4.8));
  many(4).forEach((i) => scene.add(box(1.15, 1.1, 1.1, i === 1 ? white : wood, -4.2 + i * 1.2, 0.55, -4.25), box(1.19, 0.1, 1.16, matte('#E8DFCF'), -4.2 + i * 1.2, 1.14, -4.25)));
  scene.add(box(1.3, 2.7, 1.2, white, 4, 1.35, -4.2), box(0.06, 0.8, 0.06, matte('#8A8A8A'), 3.5, 1.9, -3.56));
  scene.add(box(3.4, 0.05, 2.6, matte(hex(c.primary)), 1.4, 0.03, 1.8), box(3, 0.06, 2.2, matte('#F4E6C8'), 1.4, 0.04, 1.8));
  scene.add(box(2, 0.14, 1.3, wood, 1.4, 1, 1.8)); [[0.6, 1.3], [2.2, 1.3], [0.6, 2.3], [2.2, 2.3]].forEach(([x, z]) => scene.add(box(0.14, 1, 0.14, wood, x, 0.5, z)));
  scene.add(box(2.8, 0.6, 1.1, matte(hex(c.info)), -3.4, 0.5, 3.4), box(2.8, 1.2, 0.35, matte(hex(c.info)), -3.4, 0.8, 4));
  const plant = new THREE.Group(); plant.add(new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.7, 10), matte('#C86F3F')).translateY(0.35)); many(7).forEach((i) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), matte('#4FA045')); l.position.set(Math.cos(i) * 0.36, 1 + (i % 3) * 0.3, Math.sin(i * 1.7) * 0.36); l.castShadow = true; plant.add(l); }); plant.position.set(-4.2, 0, -2.6); scene.add(plant);
  const who = blocky(hex(c.primary), '#3D4C7A', '#EFC39A', '#6A3C20'); who.g.scale.setScalar(0.74); scene.add(who.g);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), new THREE.MeshStandardMaterial({color: '#46E04E', emissive: '#1FAE2A', emissiveIntensity: 0.8, roughness: 0.2})); gem.scale.y = 1.7; scene.add(gem);
  return {scene, camera, tick: ({s, turn}) => {
    const a = s * 0.5, x = Math.sin(a) * 2.6 - 1, z = Math.cos(a * 0.8) * 1.4 - 0.9; who.g.position.set(x, 0, z); who.g.rotation.y = a + 1.6; who.pose(Math.max(0, Math.sin(s * 0.6)) ** 6, Math.sin(s * 7) * 0.6); gem.position.set(x, 3.1 + Math.sin(s * 2) * 0.06, z); gem.rotation.y = s * 1.6;
    const b = 0.78 + Math.sin(s * 0.12 + turn) * 0.1; camera.position.set(Math.sin(b) * 20, 16, Math.cos(b) * 20); camera.lookAt(0, wide > 1 ? 1 : 0.4, 0);
  }};
};

/** A sunny plaza of studs where block people cheer. */
const plaza: Build = (c, wide) => {
  const scene = new THREE.Scene(), sky = blend('#8FD3FF', c.background, 0.35); scene.background = sky; scene.fog = new THREE.Fog(sky, 26, 70);
  const camera = new THREE.PerspectiveCamera(wide > 1 ? 40 : 58, wide, 0.1, 120);
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#BFD8A0', 1.9)); sun(scene, '#FFF6DE', 2.6, [8, 16, 12], 18);
  const stud = drawn(64, 64, (g) => { g.fillStyle = '#6CC24A'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#5BAF3C'; g.beginPath(); g.arc(34, 35, 17, 0, 7); g.fill(); g.fillStyle = '#7FD45C'; g.beginPath(); g.arc(31, 31, 16, 0, 7); g.fill(); }); stud.repeat.set(46, 46);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({map: stud, roughness: 0.7})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const palette = [c.primary, c.info, c.alt, '#FFFFFF'];
  many(26).forEach((i) => { const h = 2 + Math.floor(R(`ph${i}`) * 6), x = (i % 13) * 4.6 - 28, z = -15 - Math.floor(i / 13) * 7 - R(`pz${i}`) * 3; many(h).forEach((k) => scene.add(box(3.4, 1.18, 3.2, matte(hex(palette[(i + k) % 4])), x, 0.6 + k * 1.2, z))); });
  many(9).forEach((i) => { const x = (i - 4) * 6.4, z = -8 - (i % 2) * 3; if (Math.abs(x) < 4) return; scene.add(box(0.8, 2.4, 0.8, matte('#8B5A34'), x, 1.2, z)); [2.8, 2, 1.2].forEach((w, k) => scene.add(box(w, 0.9, w, matte('#3FAE4A'), x, 2.6 + k * 0.9, z))); });
  const people = many(8).map((i) => { const p = blocky(hex(palette[i % 3]), ['#2E3A68', '#3A3A3A', '#5B3A8A'][i % 3], ['#F5C89A', '#A86B43', '#FFD93B', '#7B4A2E'][i % 4], i % 2 ? hex(palette[(i + 1) % 3]) : undefined); const side = i % 2 ? 1 : -1; p.g.position.set(side * (wide > 1 ? 5.4 + Math.floor(i / 2) * 2.1 : 2.3 + Math.floor(i / 2) * 1.7), 0, 1.6 - Math.floor(i / 2) * 2.2); p.g.rotation.y = -side * 0.35; scene.add(p.g); return p; });
  const clouds = many(7).map((i) => { const g = new THREE.Group(); many(3).forEach((k) => g.add(box(3 - k * 0.5, 1, 1.6, new THREE.MeshBasicMaterial({color: '#FFFFFF', fog: false}), k * 1.6 - 1.6, k === 1 ? 0.5 : 0, 0))); g.position.set(i * 9 - 28, 14 + (i % 3) * 2, -34); scene.add(g); return g; });
  return {scene, camera, tick: ({s, turn}) => {
    people.forEach((p, i) => { const t = s * 5 + i * 1.3, jump = Math.max(0, Math.sin(t)); p.g.position.y = jump * 0.8; p.pose(0.35 + jump * 0.6, Math.sin(t) * 0.35); p.head.rotation.y = Math.sin(s + i) * 0.4; });
    clouds.forEach((g, i) => (g.position.x = ((i * 9 + s * 0.6) % 63) - 31));
    const a = Math.sin(s * 0.16 + turn * 1.7) * 0.16; camera.position.set(Math.sin(a) * 13, 3.8 + (turn % 2) * 1.4, Math.cos(a) * 13); camera.lookAt(0, wide > 1 ? 3 : 3.6, 0);
  }};
};

/** Faceted hills and firs in big pixels. The renderer draws it small on purpose. */
const hills: Build = (c, wide) => {
  const scene = new THREE.Scene(), sky = blend(c.background, c.alt, 0.22); scene.background = sky; scene.fog = new THREE.Fog(sky, 16, 64);
  const camera = new THREE.PerspectiveCamera(wide > 1 ? 46 : 66, wide, 0.1, 120);
  scene.add(new THREE.HemisphereLight('#FFE9CF', '#4A5A4A', 1.6)); sun(scene, '#FFC98A', 2.6, [-14, 11, 6], 30);
  const up = (x: number, z: number) => Math.sin(x * 0.2) * 1.1 + Math.cos(z * 0.23 + x * 0.1) * 1.3 + Math.max(0, Math.abs(x) - 9) * 0.34;
  const land = new THREE.PlaneGeometry(90, 90, 44, 44); land.rotateX(-Math.PI / 2); const p = land.attributes.position; many(p.count).forEach((i) => p.setY(i, up(p.getX(i), p.getZ(i)) + R(`l${i}`) * 0.35)); land.computeVertexNormals();
  const ground = new THREE.Mesh(land, matte(blend('#7C9A4A', c.info, 0.14), true)); ground.receiveShadow = true; scene.add(ground);
  many(64).forEach((i) => { const x = (R(`tx${i}`) - 0.5) * 60, z = -R(`tz${i}`) * 46 + 4; if (Math.abs(x) < 4 && z > -14) return; const h = 1.6 + R(`th${i}`) * 2, g = new THREE.Group(); many(3).forEach((k) => { const m = new THREE.Mesh(new THREE.ConeGeometry(1.15 - k * 0.28, h * 0.62, 5), matte(blend('#3D6B4A', c.info, 0.1 + k * 0.07), true)); m.position.y = 0.9 + k * h * 0.32; m.castShadow = true; g.add(m); }); g.add(box(0.28, 1, 0.28, matte('#6A4A32'), 0, 0.4, 0)); g.position.set(x, up(x, z), z); g.rotation.y = i; scene.add(g); });
  const home = new THREE.Group(), roof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.7, 4), matte(hex(c.primary), true)); roof.rotation.y = Math.PI / 4; roof.position.y = 2.9; roof.castShadow = true; home.add(box(2.8, 2.1, 2.8, matte('#EADCC0', true), 0, 1.05, 0), roof, box(0.6, 1.1, 0.1, matte('#6A4A32'), 0, 0.55, 1.42), box(0.5, 0.5, 0.1, new THREE.MeshBasicMaterial({color: '#FFD27A'}), 0.9, 1.2, 1.42)); home.position.set(6, up(6, -9), -9); home.rotation.y = -0.5; scene.add(home);
  const dog = new THREE.Group(), fur = matte(blend(c.primary, '#C98A4A', 0.5), true); dog.add(box(0.5, 0.5, 1, fur, 0, 0.75, 0), box(0.46, 0.46, 0.46, fur, 0, 1.2, 0.6), box(0.22, 0.2, 0.26, matte('#F3E2C8', true), 0, 1.1, 0.92), box(0.1, 0.24, 0.1, fur, -0.17, 1.5, 0.55), box(0.1, 0.24, 0.1, fur, 0.17, 1.5, 0.55)); [[-0.17, 0.36], [0.17, 0.36], [-0.17, -0.36], [0.17, -0.36]].forEach(([x, z]) => dog.add(box(0.14, 0.55, 0.14, fur, x, 0.28, z))); const tail = box(0.1, 0.1, 0.5, fur, 0, 1, -0.65); dog.add(tail); dog.position.set(-4, up(-4, -2), -2); dog.rotation.y = 0.9; scene.add(dog);
  const flakes = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(many(540).map(() => 0)), 3)), air = new THREE.Points(flakes, new THREE.PointsMaterial({color: '#FFFFFF', size: 0.16})); air.frustumCulled = false; scene.add(air);
  return {scene, camera, tick: ({s, turn}) => {
    tail.rotation.y = Math.sin(s * 12) * 0.6; const q = flakes.attributes.position; many(180).forEach((i) => q.setXYZ(i, (R(`fx${i}`) - 0.5) * 30 + Math.sin(s + i) * 0.6, 12 - ((R(`fy${i}`) * 12 + s * 1.3) % 12), -R(`fz${i}`) * 24 + 6)); q.needsUpdate = true;
    const a = Math.sin(s * 0.12 + turn) * 0.2; camera.position.set(Math.sin(a) * 12, 4.6, 10 + Math.cos(a) * 2); camera.lookAt(0, 2.6, -8);
  }};
};

/** A voxel meadow where a cottage puts itself together, a few blocks more with every scene. */
const voxels: Build = (c, wide) => {
  const scene = new THREE.Scene(), sky = blend('#86BFFF', c.background, 0.3); scene.background = sky; scene.fog = new THREE.Fog(sky, 24, 62);
  const camera = new THREE.PerspectiveCamera(wide > 1 ? 44 : 62, wide, 0.1, 120);
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#7A8A5A', 1.7)); sun(scene, '#FFF2D6', 2.3, [10, 18, 9], 24);
  const grit = (base: string, k: string) => drawn(16, 16, (g) => many(256).forEach((i) => { const t = R(`${k}${i}`); g.fillStyle = `#${blend(base, t > 0.5 ? '#FFFFFF' : '#000000', Math.abs(t - 0.5) * 0.36).getHexString()}`; g.fillRect(i % 16, Math.floor(i / 16), 1, 1); }), true);
  const of = (base: string, k: string) => new THREE.MeshStandardMaterial({map: grit(base, k), roughness: 1});
  const mats = {grass: of('#6AB04A', 'g'), dirt: of('#8A5F3C', 'd'), stone: of('#8D8D8D', 's'), plank: of(`#${blend('#B98A52', c.alt, 0.18).getHexString()}`, 'p'), roof: of(`#${blend('#7A4A2E', c.primary, 0.62).getHexString()}`, 'r'), log: of('#6B4A2C', 'l'), leaf: of('#3F8A3A', 'f'), glass: new THREE.MeshStandardMaterial({color: '#BFE9FF', emissive: '#FFD98A', emissiveIntensity: 0.35})};
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const put = (list: [number, number, number][], m: THREE.Material) => { const im = new THREE.InstancedMesh(cube, m, list.length), q = new THREE.Matrix4(); list.forEach((v, i) => im.setMatrixAt(i, q.makeTranslation(...v))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im; };
  const up = (x: number, z: number) => (Math.abs(x) < 7 && z > -9 && z < 6 ? 0 : Math.round((Math.sin(x * 0.23) + Math.cos(z * 0.21 + x * 0.07)) * 1.2 + Math.max(0, Math.hypot(x, z + 2) - 16) * 0.2));
  const top: [number, number, number][] = [], under: [number, number, number][] = [];
  for (let x = -32; x <= 32; x++) for (let z = -38; z <= 9; z++) { const y = up(x, z); top.push([x, y, z]); if (z === 9 || y !== up(x, z + 1) || y !== up(x + 1, z)) under.push([x, y - 1, z]); }
  put(top, mats.grass); put(under, mats.dirt);
  const trunk: [number, number, number][] = [], leaf: [number, number, number][] = [];
  many(26).forEach((i) => { const x = Math.round((R(`vx${i}`) - 0.5) * 58), z = Math.round(-R(`vz${i}`) * 32); if (Math.abs(x) < 9 && z > -12) return; const y = up(x, z); many(4).forEach((k) => trunk.push([x, y + 1 + k, z])); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let k = 0; k < 3; k++) if (Math.abs(a) + Math.abs(b) + k < 5) leaf.push([x + a, y + 4 + k, z + b]); });
  put(trunk, mats.log); put(leaf, mats.leaf);
  const plan: {at: [number, number, number]; m: keyof typeof mats}[] = [], push = (m: keyof typeof mats, x: number, y: number, z: number) => plan.push({at: [x, y, z], m});
  for (let x = -3; x <= 3; x++) for (let z = -2; z <= 2; z++) push('stone', x, 0.02, z);
  for (let y = 1; y <= 3; y++) for (let x = -3; x <= 3; x++) for (let z = -2; z <= 2; z++) if (Math.abs(x) === 3 || Math.abs(z) === 2) { if (z === 2 && x === 0 && y < 3) continue; const corner = Math.abs(x) === 3 && Math.abs(z) === 2; push(corner ? 'log' : y === 2 && ((z === 2 && Math.abs(x) === 2) || (Math.abs(x) === 3 && z === 0)) ? 'glass' : y === 1 ? 'stone' : 'plank', x, y, z); }
  for (let k = 0; k <= 3; k++) for (let x = -4; x <= 4; x++) for (const side of k === 3 ? [0] : [-1, 1]) push('roof', x, 4 + k, side * (3 - k));
  many(3).forEach((k) => push('stone', 2, 5 + k, -1));
  const home = new THREE.Group(); home.position.set(wide > 1 ? 0 : 0, 0.5, -4); home.rotation.y = -0.5; scene.add(home);
  const parts = plan.map(({at, m}) => { const b = new THREE.Mesh(cube, mats[m]); b.castShadow = b.receiveShadow = true; b.position.set(...at); home.add(b); return b; });
  const clouds = many(9).map((i) => { const b = box(6 + R(`cw${i}`) * 5, 0.8, 4, new THREE.MeshBasicMaterial({color: '#FFFFFF', transparent: true, opacity: 0.85, fog: false}), 0, 17, -20 - (i % 3) * 7); scene.add(b); return b; });
  return {scene, camera, tick: ({s, since, turn}) => {
    const built = Math.min(1, (turn % 7) / 6), shown = parts.length * Math.min(1, built + 0.2 * Math.min(1, since / 80) + 0.12);
    parts.forEach((b, i) => { const p = Math.min(1, Math.max(0, (shown - i) / 4)); b.visible = p > 0; b.position.y = plan[i].at[1] + (1 - ease(p)) * 5; });
    clouds.forEach((b, i) => (b.position.x = ((i * 9 + s * 0.9) % 78) - 39));
    const a = 0.25 + s * 0.03 + turn * 0.5, far = wide > 1 ? 15 : 17; camera.position.set(Math.sin(a) * far, 8.5, Math.cos(a) * far - 4); camera.lookAt(0, wide > 1 ? 3.6 : 2.6, -4);
  }};
};

/** A smooth test studio: a glossy figure and the waves of a hit running over a ball. */
// The figure and the ball stand beside the title, never behind it.
const studio: Build = (c, wide) => {
  const scene = new THREE.Scene(), back = blend(c.background, '#6A8FB4', 0.3); scene.background = back; scene.fog = new THREE.Fog(back, 12, 40);
  const camera = new THREE.PerspectiveCamera(wide > 1 ? 34 : 50, wide, 0.1, 80);
  scene.add(new THREE.HemisphereLight('#FFFFFF', blend(c.background, '#3A4A5A', 0.4), 1.5)); sun(scene, '#FFFFFF', 2.8, [5, 10, 7], 12); const rim = new THREE.PointLight(hex(c.primary), 60, 30, 1.6); rim.position.set(-6, 5, -4); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({color: blend(c.background, '#8CA5BE', 0.25), roughness: 0.35, metalness: 0.1})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const skin = new THREE.MeshPhysicalMaterial({color: '#E9D9C8', roughness: 0.38, clearcoat: 0.5}), suit = new THREE.MeshPhysicalMaterial({color: hex(c.info), roughness: 0.4, clearcoat: 0.4});
  const limb = (m: THREE.Material, r: number, h: number, x: number, y: number) => { const j = new THREE.Group(); j.position.set(x, y, 0); const k = new THREE.Mesh(new THREE.CapsuleGeometry(r, h, 8, 16), m); k.position.y = -h / 2; k.castShadow = true; j.add(k); return j; };
  const man = new THREE.Group(), chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.52, 0.8, 10, 20), suit); chest.position.y = 2.2; chest.castShadow = true; const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 32, 24), skin); head.scale.y = 1.14; head.position.y = 3.5; head.castShadow = true;
  const arms = [limb(skin, 0.17, 1.1, -0.68, 2.72), limb(skin, 0.17, 1.1, 0.68, 2.72)]; man.add(chest, head, ...arms, limb(suit, 0.22, 1.05, -0.27, 1.42), limb(suit, 0.22, 1.05, 0.27, 1.42)); [-0.16, 0.16].forEach((x) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), matte('#16181D')); e.position.set(x, 3.56, 0.43); man.add(e); });
  const side = wide > 1 ? 6.2 : 1.5; man.position.set(-side, 0, wide > 1 ? 0 : -1); man.rotation.y = 0.5; scene.add(man);
  const waves = new THREE.ShaderMaterial({uniforms: {t: {value: 0}, base: {value: blend(c.background, '#5A6A7A', 0.5)}, hot: {value: hex(c.primary)}, l: {value: new THREE.Vector3(5, 10, 7).normalize()}}, vertexShader: 'varying vec3 p;varying vec3 n;void main(){p=position;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float t;uniform vec3 base;uniform vec3 hot;uniform vec3 l;varying vec3 p;varying vec3 n;void main(){float q=.6+mod(t*.5,1.9);float d=distance(normalize(p),normalize(vec3(-.5,.35,.8)));float w=smoothstep(.72,1.,sin(d*26.-t*5.))*smoothstep(q-1.1,q-.2,d)*step(d,q);float k=.35+.75*max(0.,dot(n,normalize(vec3(.3,.7,.6))));float s=pow(max(0.,dot(n,normalize(vec3(.25,.6,.85)))),40.);gl_FragColor=vec4(mix(base*k,hot,w*.9)+s*.5,1.);\n#include <colorspace_fragment>\n}'});
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1.5, 64, 48), waves); ball.position.set(side, 1.5, wide > 1 ? -0.4 : -1.6); ball.castShadow = true; scene.add(ball);
  return {scene, camera, tick: ({s, turn}) => {
    waves.uniforms.t.value = s; man.position.y = Math.sin(s * 1.6) * 0.03; head.rotation.y = Math.sin(s * 0.7) * 0.4; arms[0].rotation.z = -0.25 - Math.max(0, Math.sin(s * 0.8)) * 0.7; arms[1].rotation.z = 0.25 + Math.max(0, Math.sin(s * 0.8 + 1)) * 0.4; arms[1].rotation.x = -Math.max(0, Math.sin(s * 0.8)) * 1.3;
    const a = Math.sin(s * 0.14 + turn * 1.4) * (wide > 1 ? 0.16 : 0.3); const far = wide > 1 ? 15.5 : 13; camera.position.set(Math.sin(a) * far, 2.9, Math.cos(a) * far); camera.lookAt(0, wide > 1 ? 2.2 : 2.6, 0);
  }};
};

/** A white paper city from above, and a route that draws itself through the streets. */
const streets: Build = (c, wide) => {
  const scene = new THREE.Scene(), land = blend('#EDEFF2', c.background, 0.5); scene.background = land; scene.fog = new THREE.Fog(land, 40, 95);
  const camera = new THREE.PerspectiveCamera(36, wide, 0.1, 160);
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#C9D2DE', 2)); sun(scene, '#FFFFFF', 2.1, [16, 26, 10], 46);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), matte(blend(land, '#B9C2CE', 0.45))); road.rotation.x = -Math.PI / 2; road.receiveShadow = true; scene.add(road);
  const cell = 8, tone = [matte('#FFFFFF'), matte('#F5F6F8'), matte('#FAFAFA')], park = matte(blend('#CFE8C4', c.background, 0.1)), tree = matte('#79BE68');
  for (let i = -8; i <= 8; i++) for (let j = -9; j <= 6; j++) {
    const k = `${i}:${j}`, x = i * cell, z = j * cell; scene.add(box(6.2, 0.16, 6.2, R(`pk${k}`) > 0.87 ? park : matte(blend(land, '#FFFFFF', 0.5)), x, 0.08, z));
    if (R(`pk${k}`) > 0.87) many(5).forEach((t) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), tree); b.position.set(x + (R(`a${k}${t}`) - 0.5) * 4, 0.8, z + (R(`b${k}${t}`) - 0.5) * 4); b.castShadow = true; scene.add(b); });
    else many(4).forEach((t) => { const h = 0.8 + R(`h${k}${t}`) ** 2 * 5.4; scene.add(box(2.6, h, 2.6, tone[t % 3], x + (t % 2 ? 1.5 : -1.5), h / 2 + 0.16, z + (t < 2 ? 1.5 : -1.5))); });
  }
  const way: [number, number][] = [[-20, 20], [-20, 4], [-4, 4], [-4, -12], [12, -12], [12, -28], [4, -28], [4, -44]], pts = way.map(([x, z]) => new THREE.Vector3(x, 0.5, z));
  const path = new THREE.CurvePath<THREE.Vector3>(); pts.slice(1).forEach((q, i) => path.add(new THREE.LineCurve3(pts[i], q)));
  const tube = new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, 320, 0.62, 10), line = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({color: hex(c.primary)})); scene.add(line);
  const whole = tube.index!.count, dot = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 18), new THREE.MeshBasicMaterial({color: hex(c.primary)})), halo = new THREE.Mesh(new THREE.CircleGeometry(2, 32), new THREE.MeshBasicMaterial({color: '#FFFFFF'})); halo.rotation.x = -Math.PI / 2; scene.add(dot, halo);
  return {scene, camera, tick: ({s, since, turn}) => {
    const p = Math.min(1, ((turn % 6) + ease(since / 90)) / 6), at = path.getPointAt(Math.min(0.999, p)) ?? pts[0]; tube.setDrawRange(0, Math.floor((whole * p) / 60) * 60); dot.position.set(at.x, 1, at.z); halo.position.set(at.x, 0.4, at.z); halo.scale.setScalar(1 + Math.sin(s * 3) * 0.08);
    const a = 0.5 + Math.sin(s * 0.1) * 0.1; camera.position.set(at.x + Math.sin(a) * 26, 36, at.z + Math.cos(a) * 30); camera.lookAt(at.x * 0.8, 0, at.z - 3);
  }};
};

/** Something taken apart: its layers lift off each other and float. */
const layers: Build = (c, wide) => {
  const scene = new THREE.Scene(); scene.background = hex(c.background); const camera = new THREE.PerspectiveCamera(30, wide, 0.1, 80);
  scene.add(new THREE.HemisphereLight('#FFFFFF', blend(c.background, '#202020', 0.5), 1.1)); sun(scene, '#FFFFFF', 2.4, [5, 10, 6], 10); const lit = new THREE.PointLight(hex(c.primary), 40, 22, 1.6); lit.position.set(-4, 3, 4); scene.add(lit);
  const face = new THREE.Shape(), w = 1.5, h = 3, r = 0.34; face.moveTo(-w + r, -h); face.lineTo(w - r, -h); face.quadraticCurveTo(w, -h, w, -h + r); face.lineTo(w, h - r); face.quadraticCurveTo(w, h, w - r, h); face.lineTo(-w + r, h); face.quadraticCurveTo(-w, h, -w, h - r); face.lineTo(-w, -h + r); face.quadraticCurveTo(-w, -h, -w + r, -h);
  const plate = (color: THREE.ColorRepresentation, deep: number, rough: number, see = 1) => { const g = new THREE.ExtrudeGeometry(face, {depth: deep, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3}); const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({color, roughness: rough, metalness: 0.35, clearcoat: 0.6, transparent: see < 1, opacity: see})); m.rotation.x = -Math.PI / 2; m.castShadow = m.receiveShadow = true; const j = new THREE.Group(); j.add(m); return j; };
  const steel = blend(c.background, '#AEB6C2', 0.55), all = new THREE.Group(); scene.add(all);
  const back = plate(steel, 0.1, 0.4), board = plate(blend('#1C5A43', c.alt, 0.2), 0.05, 0.6), frame = plate(blend(steel, '#FFFFFF', 0.25), 0.16, 0.25), show = plate(hex(c.primary), 0.04, 0.3), glass = plate('#DDEBFF', 0.04, 0.05, 0.28);
  board.add(box(1, 0.16, 1, matte('#1B1D22'), -0.5, 0.14, -1.4), box(0.8, 0.14, 0.6, matte('#2B2E35'), 0.7, 0.13, -1.8), box(2, 0.2, 2.6, matte(blend(c.alt, '#2B2E35', 0.5)), 0, 0.15, 1)); many(14).forEach((i) => board.add(box(0.14, 0.1, 0.22, matte('#D8B25A'), -1.2 + (i % 7) * 0.4, 0.1, -0.5 - Math.floor(i / 7) * 0.3)));
  const stack = [back, board, frame, show, glass]; all.add(...stack); const reach = wide > 1 ? 21 : 20;
  return {scene, camera, tick: ({s, since, turn}) => {
    const open = turn ? 1 : ease((since - 18) / 34), gap = (0.22 + open * (wide > 1 ? 0.6 : 0.8)) * (1 + Math.sin(s * 0.6) * 0.03); stack.forEach((j, i) => (j.position.y = (i - 2) * gap));
    all.rotation.y = 0.7 + s * 0.12; all.position.x = wide > 1 ? 7.9 : 0; all.scale.setScalar(wide > 1 ? 0.82 : 1); all.position.y = wide > 1 ? -3.6 : -3.9; camera.position.set(0, 7, reach); camera.lookAt(0, 0, 0);
  }};
};

/** A house on a block of earth, cut open. With every scene the hole goes deeper, past pipes and stones, down to water. */
const soil: Build = (c, wide) => {
  const scene = new THREE.Scene(), sky = blend('#A9D4F0', c.background, 0.5); scene.background = sky; scene.fog = new THREE.Fog(sky, 34, 70);
  const camera = new THREE.PerspectiveCamera(wide > 1 ? 34 : 50, wide, 0.1, 120);
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#8A6A4A', 1.8)); sun(scene, '#FFF3DC', 2.5, [9, 16, 12], 18);
  const bands: [number, string][] = [[0.5, '#63B14A'], [1.6, '#7A5230'], [2, '#9C6B3F'], [2.2, '#6E6258'], [2.4, '#57504C']]; let y = 0;
  bands.forEach(([h, col], i) => { y -= h; scene.add(box(18, h, 5, matte(col), 0, y + h / 2, -4)); [-1, 1].forEach((side) => scene.add(box(5.6, h, 4, matte(col), side * 6.2, y + h / 2, 0.5))); many(16).forEach((k) => { if (!i) return; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12 + R(`q${i}${k}`) * 0.22), matte(blend(col, '#FFFFFF', 0.22), true)); s.position.set((R(`qx${i}${k}`) - 0.5) * 17, y + R(`qy${i}${k}`) * h, Math.abs((R(`qx${i}${k}`) - 0.5) * 17) > 3.6 ? 2.5 : -1.5); scene.add(s); }); });
  const plugs = bands.slice(0, 4).map(([h, col], i) => { const top = -bands.slice(0, i).reduce((a, b) => a + b[0], 0), b = box(6.8, h, 4, matte(col), 0, top - h / 2, 0.5); scene.add(b); return b; });
  const water = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.5, 4), new THREE.MeshPhysicalMaterial({color: hex(c.info), roughness: 0.08, transparent: true, opacity: 0.75})); water.position.set(0, y + 0.75, 0.5); scene.add(water);
  const pipe = (py: number, z: number, col: string) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 18, 16), new THREE.MeshStandardMaterial({color: hex(col), metalness: 0.4, roughness: 0.4})); p.rotation.z = Math.PI / 2; p.position.set(0, py, z); p.castShadow = true; scene.add(p); }; pipe(-1.5, -0.7, c.primary); pipe(-3.3, -0.9, c.alt);
  const house = new THREE.Group(), roof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 1.9, 4), matte(hex(c.primary), true)); roof.rotation.y = Math.PI / 4; roof.scale.x = 1.25; roof.position.y = 3.5; roof.castShadow = true;
  house.add(box(5, 2.6, 3.4, matte('#F4EDE0'), 0, 1.3, 0), roof, box(0.9, 1.7, 0.1, matte('#7A4A2E'), 0, 0.85, 1.74)); [-1.6, 1.6].forEach((x) => house.add(box(1, 1, 0.1, new THREE.MeshStandardMaterial({color: '#9FD3F0', roughness: 0.1}), x, 1.5, 1.74))); house.position.set(0, 0, -4.2); scene.add(house);
  [-6.6, 6.4].forEach((x, i) => { const t = new THREE.Group(); t.add(box(0.4, 1.8, 0.4, matte('#7A5230'), 0, 0.9, 0)); many(4).forEach((k) => { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05 - k * 0.12, 1), matte(k % 2 ? '#58A84A' : '#6BBB58', true)); l.position.set(Math.cos(k * 2) * 0.55, 2.2 + k * 0.42, Math.sin(k * 2) * 0.55); l.castShadow = true; t.add(l); }); t.position.set(x, 0, -3.4 + i); scene.add(t); });
  return {scene, camera, tick: ({s, since, turn}) => {
    const deep = Math.min(4, (turn % 5) + ease((since - 6) / 30) - (turn % 5 ? 0 : 0.0)); plugs.forEach((b, i) => { const p = ease(deep - i); b.position.z = 0.5 + p * 9; b.visible = p < 0.98; b.scale.setScalar(1 - p * 0.5); });
    water.position.y = y + 0.75 + Math.sin(s * 1.4) * 0.04; const a = Math.sin(s * 0.13) * 0.2 + 0.28, far = wide > 1 ? 27 : 32; camera.position.set(Math.sin(a) * far, 6.5 - deep * 0.7, Math.cos(a) * far); camera.lookAt(0, -1.2 - deep * 0.55, -1);
  }};
};

/** 3D motion's studio: a floor that curves up into the wall, in the background colour, with soft light that drifts and a camera that glides. */
const sweep: Build = (c, wide) => {
  const scene = new THREE.Scene(), bg = hex(c.background); scene.background = bg; scene.fog = new THREE.Fog(bg, 18, 46);
  const camera = new THREE.PerspectiveCamera(wide > 1 ? 30 : 46, wide, 0.1, 120);
  scene.add(new THREE.HemisphereLight(blend(c.background, '#FFFFFF', 0.55), blend(c.background, '#000000', 0.4), 1.1));
  const key = sun(scene, '#FFF2E2', 1.6, [-8, 14, 10], 16);
  // The sweep: a quarter circle joins the floor to the wall, so there is no corner anywhere.
  const r = 9, pts: THREE.Vector2[] = [new THREE.Vector2(40, 0), new THREE.Vector2(0.01, 0)];
  many(25).forEach((i) => { const a = (i / 24) * (Math.PI / 2); pts.push(new THREE.Vector2(-Math.sin(a) * r, r - Math.cos(a) * r)); });
  pts.push(new THREE.Vector2(-r, 40));
  const profile = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(0, q.y, q.x)));
  const geo = new THREE.PlaneGeometry(90, 1, 1, 160), pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) { const along = (pos.getY(i) + 0.5), q = profile.getPointAt(along); pos.setXYZ(i, pos.getX(i), q.y, q.z); }
  geo.computeVertexNormals();
  const room = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: blend(c.background, '#FFFFFF', 0.08), roughness: 0.9, side: THREE.DoubleSide})); room.receiveShadow = true; scene.add(room);
  // A soft pool of the main colour on the floor, and a lighter halo on the wall behind the subject.
  const glow = (color: THREE.Color, size: number, at: [number, number, number], rot: number, o: number) => {
    const t = drawn(128, 128, (g) => { const k = g.createRadialGradient(64, 64, 0, 64, 64, 64); k.addColorStop(0, `rgba(255,255,255,${o})`); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({map: t, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})); m.position.set(...at); m.rotation.x = rot; scene.add(m); return m;
  };
  const halo = glow(blend(c.info, c.background, 0.35), 26, [0, 7, -8.9], 0, 0.5), pool = glow(hex(c.primary), 18, [0, 0.02, 2], -Math.PI / 2, 0.22);
  return {scene, camera, tick: ({s, turn}) => {
    const drift = Math.sin(s * 0.11 + turn) * 0.6; key.position.set(-8 + drift * 3, 14, 10); halo.position.x = drift * 1.5; pool.position.x = -drift * 2;
    const a = Math.sin(s * 0.05 + turn * 0.9) * (wide > 1 ? 0.07 : 0.05), far = wide > 1 ? 21 - Math.min(1, s / 40) * 0.6 : 25;
    camera.position.set(Math.sin(a) * far, 4.2, Math.cos(a) * far); camera.lookAt(0, 3.4, 0);
  }};
};

export const WORLDS = {city, house, plaza, hills, voxels, lab: studio, streets, layers, soil, sweep} satisfies Record<string, Build>;
/** How much smaller than the frame it is drawn. Early consoles had few pixels. */
const COARSE: Partial<Record<keyof typeof WORLDS, number>> = {city: 2.6, hills: 4.5, voxels: 1.5};

export const World: React.FC<{name: keyof typeof WORLDS; W: number; H: number} & Tick> = ({name, W, H, s, since, turn}) => {
  const c = useInks();
  const canvas = useRef<HTMLCanvasElement>(null);
  const made = useRef<{key: string; gl: THREE.WebGLRenderer; w: Built} | null>(null);
  const key = `${name} ${W} ${H} ${c.background} ${c.primary} ${c.info} ${c.alt}`;
  useLayoutEffect(() => {
    if (made.current?.key !== key) {
      const gl = made.current?.gl ?? new THREE.WebGLRenderer({canvas: canvas.current!, antialias: !COARSE[name], preserveDrawingBuffer: true});
      const k = COARSE[name] ?? 1; gl.setPixelRatio(1); gl.setSize(Math.round(W / k), Math.round(H / k), false); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = name === 'streets' ? 1.05 : 1.15;
      made.current = {key, gl, w: WORLDS[name](c, W / H)};
    }
    const {gl, w} = made.current!;
    w.tick({s, since, turn});
    gl.render(w.scene, w.camera);
  });
  useLayoutEffect(() => () => { made.current?.gl.dispose(); made.current = null; }, []);
  return <canvas ref={canvas} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', imageRendering: (COARSE[name] ?? 1) > 3 ? 'pixelated' : undefined}} />;
};
