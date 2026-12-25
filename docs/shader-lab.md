# Shader Lab — Phase Studio implementation handoff

Build a shader authoring environment inside **Patch**. A musician should be able to invent a visual instrument from a blank canvas, play it with individual drum hits and share it. A GLSL author should be able to see exactly what the graph generates, edit the source and keep performing. Both workflows belong to the same Shader module.

## The experience to aim for

1. Add **Shader** from Pictures. Connect it to the existing picture output. Open its face to enter **Shader Lab** without changing project, transport, selection or the outer canvas position. Leave the picture running while editing.
2. Start empty or open **Organic Cell**, an original example. In the graph, feed UV coordinates through a time-varying noise displacement into a circle distance field. Use smoothstep for a soft membrane and a colour ramp for its glow. Connect the result to Output. Every intermediate result should be understandable in its own preview, including coordinates and signed distances.
3. Expose **Growth**, **Distortion**, **Color** and **Pulse**. Choose a name, range, default and optional unit for each. The module now has playable controls and sockets. Give it a name and a live face of its own.
4. Back in Patch, connect Wave to Growth, bass to Distortion, a melody to Color using Pitch and the snare row to Pulse using Push. Tap the cable to adjust direction, depth and decay. Only the chosen hit should excite Pulse. Let a user choose whether a hit changes size, brightness or something else inside the shader.
5. Reopen the module, inspect the generated GLSL, change an expression live, then switch back to the untouched graph. Save, reload and continue editing both versions.

A second example should take an existing Image or Camera picture through a custom distortion and colour effect. Make it easy to start with a ready-made graph, open it and discover how it works. Keep camera permission explicit.

## Interaction and visual direction

Use a nested workspace with a clear way back to Patch, a large live result and a Graph / GLSL switch. Keep Phase’s typography, themes, compact controls, coloured sockets and touch gestures. Give the designer freedom over the layout. No extra permanent top-level tab is needed.

Each node should feel like a small instrument. Draw a manipulable gradient strip for a ramp, a coordinate grid for a warp, a real noise tile for noise and a contour for a distance field. Let users drag the centre or radius on a shape. Show the data travelling through the graph. Use actual intermediate results for thumbnails. Let users solo a stage in the large preview without rewiring Output.

Include searchable Add, sensible defaults, compatible socket suggestions, undo/redo, duplicate, delete, pan and pinch. Keep zoom steady when one finger lifts first. Editing code, dragging a cable and navigating the graph must never steal one another’s gestures or trigger transport shortcuts while typing.

## Two editable representations

- The visual graph authors the shader itself. It must support creating a new effect from primitives with no source editing. Use explicit scalar, vector, colour and texture types, documented conversions and clear errors for invalid connections. Reject ordinary cycles. Feedback reads a prior frame.
- Show readable, deterministic GLSL for the current graph. Offer **Edit as GLSL** to fork the generated text. Preserve independent graph and code drafts, their active mode and the last working result. Make regeneration explicit and reversible. Never silently overwrite hand edits or imply arbitrary GLSL can be reconstructed as nodes.
- Let a code-only author start directly in GLSL, with the same exposed-parameter editor, syntax highlighting, completion for available inputs, line diagnostics and live preview. Describe the shader entry point, coordinates, time, textures, audio inputs and uniforms in the editor. Distinguish invalid source from unsupported GPU features.
- Export GLSL with its required declarations, helper functions and documented host bindings. Include the editable graph, custom source and parameter definitions in project export. Keep the existing Strudel export valid music code. A standalone Strudel file cannot carry the visual project.
- Exposed parameters need stable identities independent of labels and order. Preserve existing cables across renames, undo, duplication, project import and reload. Explain the impact before removing a connected port.

## Delivery sequence

First prove the complete Organic Cell workflow from creation to reload, including both editors, real sound, live previews and export. Then prove picture input and feedback. Expand the palette incrementally. The following is the intended breadth, with advanced families suitable for later milestones.

| Family | Building blocks |
| --- | --- |
| Sources | UV, Time, Resolution, Pointer, Constant, Parameter, Image, Camera, incoming Patch picture |
| Audio | Bass, Mid, Treble, Beat, FFT, Waveform, exposed Patch controls for individual events |
| Fields | Circle, Box, Polygon, Line, Star, Voronoi, Perlin, Simplex, fractal and cellular noise |
| Math | Add, Subtract, Multiply, Divide, Sin, Cos, Power, Mix, Clamp, Smoothstep, vector split and combine |
| Coordinates | Rotate, Scale, Twist, Repeat, Mirror, Polar, Displacement |
| Colour | Gradient, Palette, Hue, Saturation, Contrast, alpha compositing |
| Effects | Glow, Blur, RGB Split, Pixelate, Dither, Kaleidoscope |
| Temporal | Previous Frame, Trails, Accumulate, explicit clear/reset |
| 3D | Sphere, Torus, lighting and bounded raymarching |

## Where to start in this repository

These pointers refer to main at 7454cdc. Check for changes before implementation.

- Read GUIDE.md and docs/visual-patch-editor.md. Trace an existing Shape through src/lib/patch/pictures.ts, modules.ts, graph.ts, Patch.svelte and faces.ts. The current Look.paint contract is `vec4 image(vec2 p)`, with the short axis spanning −1 to 1. Look also describes drag controls, sampling and feedback. Preserve aspect ratio in the face, editor, fullscreen and external output.
- Follow the render path through src/lib/cinema.ts and film.ts. Check program cache keys, texture ownership and resource cleanup before introducing editable programs. Two Shader instances must be able to show different source simultaneously.
- Reuse the outer cable behaviour in src/lib/patch/Wire.svelte and signals.ts. Inspect live.ts and compile.ts for real musical events, and src/lib/audio.ts for audio analysis. Keep a selected drum trigger distinct from master spectrum energy. Use existing transport timing for musical sync.
- Review graph.ts import validation and cloning carefully. Nested graphs and dynamic ports need explicit persistence tests. Keep old projects readable. Follow the existing Svelte 5, TypeScript, CodeMirror and static deployment conventions. Check source.mjs and license notices for new files and dependencies.

## Performance and failure behaviour

Compile reachable visual nodes into a shared fragment program where possible. Use separate passes only when needed, such as feedback. Parameter and cable changes should update uniforms without recompiling. Debounce edits, discard obsolete compile results and swap programs only after a successful link. Show the offending node or source line while the previous working picture stays visible.

Bound thumbnail resolution, update rate and simultaneous work. Skip hidden previews, adapt resolution under load and release programs, textures and framebuffers on replacement or teardown. Test WebGL context loss, resize, an unavailable camera and missing inputs. Treat imported source as untrusted. Never evaluate it as JavaScript. Avoid automatically running unknown expensive shaders. A bad GPU workload can stall the browser even when GLSL compilation succeeds.

## Evidence to include with the implementation

- Demonstrate both examples, one built entirely with nodes and one edited in code. Include screenshots of the graph, code view and outer Patch instrument.
- Test graph validation, deterministic generation, parameter identity, round trips, old projects, undo, duplicate instances and recovery after a deliberately broken shader.
- Verify a snare can drive Pulse while kick and hats leave it alone. Check that moving a control does not trigger a compilation or restart audio.
- Compare frame times and editor responsiveness with Lab closed, open and previewing a large graph. Exercise Chromium, WebKit and landscape iPad Safari where available. Report actual devices and outstanding gaps.
- Run the repository checks, production build and relevant Patch and picture tests. Document the shader interface, export requirements and what remains for later milestones.

This branch contains the design handoff only. Start from it, keep changes reviewable and report any scope decisions explicitly.
