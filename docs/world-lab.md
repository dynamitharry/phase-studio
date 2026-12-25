# World Lab — 3D and physics in Phase Studio

## Handoff for the next agent

Give musicians a way to build a living 3D scene inside Patch, play it with individual instruments and send the resulting picture through the rest of Phase. Someone who has never written a shader should be able to make a distinctive world from an empty canvas. Keep the design open. The examples below describe the experience and the musical behaviour we want.

**The creative test** is a cloud of metallic dust held in space by an invisible force. A kick sends a spherical wave through it. A snare breaks the surface into sparks. The bass changes the pull towards the centre. When the music stops driving it, the dust has momentum and gradually settles. The camera can stay completely still. The beat should be visible in the matter itself.

## Relationship to Shader Lab

Start from the latest main and check the other agent’s Shader Lab v2 work before choosing an architecture. This brief was written against a8f6eea, which includes the first Shader Lab. Coordinate changes to shared files and reuse anything v2 already provides.

Shader Lab already has a Solid node for a lit sphere, torus or cube. Keep shader authoring there. World Lab adds a shared space where multiple objects have positions, materials, lights, a camera and physical state over time. A Shader Lab picture should work as a moving surface texture. A completed world should work as an input to Shader Lab and ordinary Patch effects. Use explicit previous-frame feedback if a picture feeds itself.

## What it should feel like

1. In Patch, add **World** under Pictures. Its face shows the actual scene. Open **Lab** or double-click the preview. Return with **← Patch** without losing the selection, zoom, playback position or cables.
2. Start empty or pick an editable example. Add a sphere, a light and a camera. Orbit the editing view, grab the sphere, change its material and duplicate it into a field of objects. Keep the performance camera independent of the editing view.
3. Add a force and see its direction, reach and falloff while editing. Give the user a clear way to inspect depth and scale. Hide guides and handles in the final picture.
4. Expose useful controls such as Pull, Burst, Roughness and Orbit as named Patch sockets. Connect an individual drum row, a melody, a Wave or a Macro. Keep the existing cable editor for response, depth, direction and decay.
5. Connect World to a picture effect and then to the screen. Save, reopen and keep performing. Allow two World modules with independent settings and simulation state.

Keep the interface as compact as Phase. Each control should explain itself visually. A field might show curved paths, a spring might stretch and rebound, and a material might show a lit test surface. Aim for direct manipulation and a large working picture. Let the implementing designer decide how to combine a graph, viewport and inspector.

## Five areas to explore

| Area | Creative possibilities | Musical example |
| --- | --- | --- |
| GPU particles | Emitters, attraction, repulsion, vortices, turbulence, drag, trails, collisions and particles sampled from a mesh | Hats shed fine sparks while kicks send shockwaves through a dense cloud |
| Soft bodies | Spring networks, cloth, membranes, elastic cells, pinning, stiffness and damping | A snare strikes one point on a suspended sheet. Ripples travel across it and die away |
| Rigid bodies | Gravity, mass, friction, restitution, colliders, joints, sleeping and impulses | A tower of ceramic blocks falls apart on a fill and reassembles at a section boundary |
| Raymarching | Distance fields, smooth unions, repetition, reflective surfaces, tunnels, caves and procedural architecture | Melody bends a chrome tunnel while the camera travels one segment every four bars |
| Scene building | Multiple meshes, instancing, transforms, hierarchy, cameras, lights, materials and local GLB import | Instances follow an imported sculpture while a Shader Lab texture moves across its skin |

A smooth union can make two forms appear to melt together. Use a deformable simulation when the user expects impact, inertia and rebound. Keep the distinction clear in the controls.

## Suggested building blocks

- **Geometry** — Plane, Sphere, Box, Torus, Mesh, Instance, Scatter and Transform.
- **Materials** — physically based shading, chrome, glass, emissive, wireframe, animated shader texture and environment reflections.
- **Forces and bodies** — Gravity, Attractor, Vortex, Wind, Noise Field, Spring, Collider, Impulse, Emitter and Lifetime.
- **Scene and camera** — perspective and orthographic cameras, target, orbit, paths, key and rim lighting, fog, shadows, depth of field and bloom. Reuse existing picture effects where practical.

A possible first patch, with names left to the designer:

```text
Shader Lab picture ──→ Material ─────┐
Sphere ──────────────→ Instances ────┼→ Scene → Camera → World picture → Patch effects
Bass ──→ Pull ───────→ Force field ──┤             ↑
Kick ──→ Impulse ────→ Particles ────┘             Wave
```

## Musical behaviour

- Distinguish an onset from a continuous value. A single snare hit should apply one impulse even if the display draws several frames during it. A long bass note can sustain a force. Do not retrigger hits on every frame or lose them when frames are skipped.
- Use the existing Strudel transport and audio timing for musical sync. Give physics bounded steps. Prevent a burst of catch-up work after backgrounding, seeking or switching tabs.
- Make pause, resume, stop, reset and section changes predictable. Provide a seed and an explicit reset so performers can return to a known starting point. Document which results can be reproduced across devices.
- Keep camera shake, zoom and automatic travel opt-in. Prefer motion in the world and a steady horizon by default.
- Keep exposed parameter IDs stable across renames and reordering. Preserve wiring, project import/export, undo, duplication and old projects. Document how local assets travel with a project. Keep music-only Strudel export usable.

## Suggested delivery order

**First playable world — Magnetic Dust.** Prove the entire path from an empty scene to a saved, playable instrument. Include particles, one primitive, an attractor, an impulse, a camera, lighting, exposed controls and a Patch picture output. Build the opening example entirely with tools available to users. Demonstrate a Shader Lab texture in the same scene.

**Physical studies — Resonant Skin and Collapse.** Build the suspended membrane and falling tower. Make the differences between a continuous force, a one-shot impulse and damping easy to hear and see. Include reset, adjustable simulation quality and an upper bound on active bodies.

**Larger worlds — Chrome Passage.** Explore instanced meshes, local GLB assets and a procedural environment. Reuse Shader Lab’s distance-field capabilities. If a raymarched picture is only a backdrop, explain that it cannot yet occlude or collide with meshes.

Treat this as a roadmap. Deliver a complete first instrument before adding more families. Keep each example editable and original.

## Engineering starting points

- Read GUIDE.md, docs/shader-lab.md and the actual implementation in src/lib/patch/lab/. Look at Lab.svelte for navigation, module.ts for the Patch boundary, kinds.ts for Solid, and src/lib/shaders.ts for how Phase keeps a working picture during shader changes.
- Trace src/lib/patch/pictures.ts, graph.ts, signals.ts, Wire.svelte and Patch.svelte for picture routing, saved data and per-instrument control. Review src/lib/cinema.ts and film.ts for WebGL resources, and forge.ts and worlds.ts for existing 3D rendering approaches.
- Compare reusing the existing WebGL 2 renderer with Three.js for scene management and GLB loading. Evaluate Rapier for rigid bodies and a separate spring solver for membranes. These are candidates. Check bundle size, licensing, lazy loading, graphics context ownership and static GitHub Pages deployment under /phase-studio/. Keep WebGPU optional.
- Protect live coding and audio. Avoid per-frame GPU readback, duplicate simulation in thumbnails and unbounded physics catch-up. Scale particle count, shadow resolution, pixel ratio and ray steps to the device. Lower graphics quality before sacrificing editor responsiveness. Dispose of GPU buffers, workers and physics worlds when deleted. Handle context loss and invalid assets gracefully.
- Landscape iPad is a primary target. Separate camera gestures from object dragging, keep hit targets generous and retain the fix for staggered pinch release. Profile on hardware before promising particle counts or frame rates.

## Evidence for review

Show the first scene being built from scratch, the outer audio cables and the clean performance output. Verify that only the selected drum row fires its impulse, that the camera can remain fixed, and that motion continues naturally after a hit. Test pause, resume, reset, undo, duplicate, save/reload, export/import, missing assets and repeated open/close cycles.

Compare frame times, input responsiveness and audio continuity with the world disabled, visible and fullscreen. Record device, resolution, quality and scene complexity. Run the existing check and production build plus relevant Patch, picture and Shader Lab tests. Add regression tests for impulse counting and saved scene wiring. Distinguish desktop WebKit results from physical iPad Safari testing.

This branch is a design handoff. No runtime changes or dependency choices have been made.
