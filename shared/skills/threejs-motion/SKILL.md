---
name: threejs-motion
description: Make a 3D animation for a VEditor video with Three.js. Every movement is worked out from the video frame, so the preview and the export are the same, and the 3D sits in a track like any other animation.
---

# Three.js motion

You write a small Three.js scene: its objects, lights and camera. Every movement is a pure function of the video frame.
Remotion renders one frame at a time, so frame 240 rendered on its own must look exactly like frame 240 after playing from 0.

## Rules

1. **The frame is the only clock.** Read it with `useCurrentFrame()`, or `useFrame()` from `kits/base`. Never use
   `requestAnimationFrame`, `THREE.Clock`, `Date.now`, `performance.now`, or react-three-fiber's `useFrame`.
2. **No randomness when drawing.** Use the seeded `R(key)` from `kits/base`. Build any layout once, in `build`.
3. **Build once, move per frame.** Use `<Three what build now />` for a full-frame scene, or the `Model` pattern in
   `anim/studio3d.tsx`. `build(wide)` makes the scene, camera and lights once and returns `tick(now)`. `what` names
   everything the scene is built from, so it is rebuilt only when one of those changes.
4. **Dispose** geometries, materials and textures when the scene is rebuilt.
5. **Both shapes.** `wide = W / H`. In 9:16, widen the field of view about 1.4 times or move the camera back. Keep the
   safe zone: 8% from each edge in 16:9; 12% from the top and 18% from the bottom in 9:16.
6. **Transparent tracks.** Use `alpha: true` and `setClearColor(0, 0)`, with no `scene.background`. The studio world
   is a layer of its own.
7. **Text.** Put VEditor `Txt` (HTML) on top, placed with `vector.project(camera)`, or use a `CanvasTexture` for words
   printed on a surface. Never use `TextGeometry`.
8. **Final renders** use `chromiumOptions {gl: 'angle'}`. Never render while he is gaming.

## The look

- **Light.** A soft key light from the upper left, a cooler fill, and a rim light from behind. Use `RoomEnvironment`
  through `PMREMGenerator`, with ACES tone mapping at exposure 1.0 to 1.2.
- **Materials.** `MeshPhysicalMaterial`, in the palette colours only:
  - glass: transmission 1, roughness 0.15, thickness 0.5, ior 1.4
  - satin: roughness 0.45, clearcoat 0.6
  - brushed metal: metalness 1, roughness 0.3
- **Shapes.** `RoundedBoxGeometry`, capsules, tori, and `ExtrudeGeometry` with a bevel for icons. Use a few big, clean
  objects.
- **Floor and depth.** A `ShadowMaterial` ground at 25% opacity, gentle fog, and depth of field only in Busy.
- **Camera.** One slow, eased camera move per scene, never a whip.

## Moves, by how busy the video is

| Move    | Calm         | Normal       | Busy                    |
| ------- | ------------ | ------------ | ----------------------- |
| Arrive  | 18 frames    | 14 frames    | 10 frames               |
| Settle  | none         | small spring | spring                  |
| Float   | 1, slow      | 1            | 2, layered              |
| Stagger | 8 frames     | 6 frames     | 4 frames                |
| Camera  | 3% push      | 15° orbit    | 30° orbit plus push     |
| Leave   | 8 frames     | 6 frames     | 5 frames                |
| Objects | at most 3    | at most 5    | at most 8               |

Arrive means a scale from 0.85 to 1, plus a rise. Everything arrives on its word.

## Making a new 3D animation

1. In one sentence, write what the viewer must understand.
2. Find the smallest 3D idea that shows it.
3. Before writing code, list the pieces and the beats: palette slots, camera start and end, words, and both layouts.
4. Write `build` and `tick`. Reuse `mesh`, `matte` and the lights from `kits/game.tsx`, and the shapes from
   `anim/things.ts`.
5. Check frames 0, the middle, the last, and one random frame rendered on its own, in both shapes.

Check and fix runs after that.

## Don't

- spin things for no reason
- use rainbow colours, lens flares or heavy bloom
- put chrome on everything
- put text in the corners or use small-caps captions
- load models from the web at render time
