// Real 3D for animations made in the app (skill threejs-motion). An animation imports this as './studio3d' and gets the parts of
// Three.js that build and light a scene, and <Studio3D>, which draws it from the frame alone. There are no loaders here, so
// nothing can be fetched, and the renderer is shared, so many objects in one frame cost little.
import React, {useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** The parts of Three.js an animation may use: shapes, materials, lights, cameras and maths. No loaders and no renderer. */
export const T = {
  Scene: THREE.Scene, Group: THREE.Group, Mesh: THREE.Mesh, Fog: THREE.Fog, Color: THREE.Color,
  PerspectiveCamera: THREE.PerspectiveCamera, OrthographicCamera: THREE.OrthographicCamera,
  Vector2: THREE.Vector2, Vector3: THREE.Vector3, Euler: THREE.Euler, Quaternion: THREE.Quaternion, MathUtils: THREE.MathUtils,
  Shape: THREE.Shape, Path: THREE.Path, QuadraticBezierCurve3: THREE.QuadraticBezierCurve3, CubicBezierCurve3: THREE.CubicBezierCurve3, CatmullRomCurve3: THREE.CatmullRomCurve3, LineCurve3: THREE.LineCurve3,
  BoxGeometry: THREE.BoxGeometry, RoundedBoxGeometry, SphereGeometry: THREE.SphereGeometry, CapsuleGeometry: THREE.CapsuleGeometry, CylinderGeometry: THREE.CylinderGeometry,
  ConeGeometry: THREE.ConeGeometry, TorusGeometry: THREE.TorusGeometry, PlaneGeometry: THREE.PlaneGeometry, CircleGeometry: THREE.CircleGeometry, RingGeometry: THREE.RingGeometry,
  TubeGeometry: THREE.TubeGeometry, ExtrudeGeometry: THREE.ExtrudeGeometry, LatheGeometry: THREE.LatheGeometry, IcosahedronGeometry: THREE.IcosahedronGeometry,
  MeshPhysicalMaterial: THREE.MeshPhysicalMaterial, MeshStandardMaterial: THREE.MeshStandardMaterial, MeshBasicMaterial: THREE.MeshBasicMaterial, ShadowMaterial: THREE.ShadowMaterial,
  DirectionalLight: THREE.DirectionalLight, AmbientLight: THREE.AmbientLight, HemisphereLight: THREE.HemisphereLight, PointLight: THREE.PointLight, SpotLight: THREE.SpotLight,
  DoubleSide: THREE.DoubleSide, AdditiveBlending: THREE.AdditiveBlending,
};

let shared: {gl: THREE.WebGLRenderer; env: THREE.Texture} | null = null;
const renderer = () => {
  if (shared && shared.gl.getContext().isContextLost()) shared = null; // a lost context is made again
  if (!shared) {
    const gl = new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true});
    gl.setPixelRatio(1); gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
    const pm = new THREE.PMREMGenerator(gl), env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    shared = {gl, env};
  }
  return shared;
};

/** Studio light: a warm key from the upper left that casts soft shadows, a cool fill, a rim from behind, and a room reflected in every surface. */
export const studioLight = (scene: THREE.Scene, rim = '#FFFFFF', shadows = true) => {
  scene.environment = renderer().env;
  const key = new THREE.DirectionalLight('#FFF4E6', 2.2); key.position.set(-4, 6, 6);
  if (shadows) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; Object.assign(key.shadow.camera, {left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 40}); }
  const fill = new THREE.DirectionalLight('#BFD2FF', 0.7); fill.position.set(5, 2, 4);
  const back = new THREE.DirectionalLight(rim, 1.6); back.position.set(0, 3, -6);
  scene.add(key, fill, back);
  return {key, fill, back};
};
/** A floor that only shows the shadows on it, 25% dark. */
export const shadowFloor = (scene: THREE.Scene, y = 0, size = 30) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({opacity: 0.25})); g.rotation.x = -Math.PI / 2; g.position.y = y; g.receiveShadow = true; scene.add(g); return g; };
export const satin = (c: string) => new THREE.MeshPhysicalMaterial({color: new THREE.Color(c), roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3});
export const glass = (c: string) => new THREE.MeshPhysicalMaterial({color: new THREE.Color(c), transmission: 1, roughness: 0.15, thickness: 0.5, ior: 1.4, transparent: true, opacity: 0.92});
export const metal = (c: string) => new THREE.MeshPhysicalMaterial({color: new THREE.Color(c), metalness: 1, roughness: 0.3});
/** Casts and takes shadows. */
export const solid = <M extends THREE.Mesh>(m: M): M => { m.castShadow = true; m.receiveShadow = true; return m; };
/** Arrives over `long` frames from `at`: 0 before, 1 when settled, eased out. */
export const arrive = (frame: number, at: number, long = 18) => { const x = Math.min(1, Math.max(0, (frame - at) / long)); return 1 - (1 - x) ** 3; };

export type Built = {scene: THREE.Scene; camera: THREE.Camera; tick: (frame: number) => void};

/** Draws a 3D scene. `build(wide)` runs once (and again when `what` changes) and makes the scene, camera and lights;
 *  `tick(frame)` moves everything from the frame alone. The box is the whole frame unless `box` gives [x, y, w, h] in pixels. */
export const Studio3D: React.FC<{what: string; build: (wide: number) => Built; box?: [number, number, number, number]; style?: React.CSSProperties}> = ({what, build, box, style}) => {
  const frame = useCurrentFrame(), {width, height} = useVideoConfig(), [x, y, w0, h0] = box ?? [0, 0, width, height];
  const w = Math.max(8, Math.round(w0) || 8), h = Math.max(8, Math.round(h0) || 8), ref = useRef<HTMLCanvasElement>(null);
  const made = useMemo(() => build(w / h), [what, w, h]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => made.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((k) => k.dispose()); }), [made]);
  useLayoutEffect(() => {
    const {gl} = renderer(), g = ref.current!.getContext('2d')!;
    gl.setSize(w, h, false); gl.setClearColor(0, 0); made.tick(frame); gl.render(made.scene, made.camera);
    g.clearRect(0, 0, w, h); if (gl.domElement.width && gl.domElement.height) g.drawImage(gl.domElement, 0, 0, w, h, 0, 0, w, h);
  });
  return <canvas ref={ref} width={w} height={h} style={{position: 'absolute', left: x, top: y, width: w0, height: h0, ...style}} />;
};
