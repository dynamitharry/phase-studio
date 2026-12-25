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

## What was built

The interface is described in [the studio guide](../GUIDE.md#shader-lab-build-a-picture-from-nothing). Two projects show it: **Living Cell** (a graph from nothing, played by a wave, the bass, the tune and the snare) and **Molten Letters** (a picture from Patch through custom distortion and colour).

| | Patch | Graph | GLSL |
|---|---|---|---|
| Living Cell | ![](shader-lab/cell-patch.jpg) | ![](shader-lab/cell-graph.jpg) | ![](shader-lab/cell-code.jpg) |
| Molten Letters | ![](shader-lab/glass-patch.jpg) | ![](shader-lab/glass-graph.jpg) | ![](shader-lab/glass-code.jpg) |

### Where things are

- `lab/kinds.ts`: the nodes and the GLSL they need. `lab/shader.ts`: the saved format, connections and the generator. `lab/host.ts`: uniforms, export and compiler messages. `lab/starts.ts`: the shaders to begin with. `lab/module.ts`: a shader as a module with its own knobs.
- `lab/Lab.svelte`, `Num.svelte`, `Code.svelte`, `glsl.ts`: the interface and the editor.
- `shaders.ts`: compiling in the background, trials and limits. `weave.ts` paints the result and the previews.

### Decisions

- A graph becomes one fragment program. A colour or number that goes into a picture socket becomes a function that is called wherever the effect reads, so effects after each other multiply. The Lab estimates the cost and refuses a graph beyond a fixed limit, and names the node to change.
- Every value is a uniform while it runs and a constant in the text you read and export. Turning one compiles nothing. A speed is added up over time by the studio, so turning it does not make the picture jump.
- The previews share one program that stops at the chosen node. At most six are painted for each frame, and only those in sight.
- A new program is compiled in the background and tried on pictures from 8 × 5 to 320 × 180 before it takes over. One that is too slow is stopped and remembered in the browser, so that reloading does not run it again.
- Parameters are saved under a key that is also their name in GLSL. A new label never changes it.
- Code by hand is kept with the graph, with the last text that worked and the text that was put aside. Code from an imported file waits for **Run it**.
- Undo in the Lab is the undo of the patch, limited to steps that belong to the open shader.

### Measured

On an Apple M1 Max, headless, 1440 × 900, with the music playing:

| | Chrome | WebKit (Playwright) |
|---|---|---|
| Lab closed | 60 fps, p95 22 ms | 60 fps, p95 20 ms |
| Lab open, 20 nodes | 60 fps, p95 18 ms | 60 fps, p95 20 ms |
| Lab open, 120 nodes | 60 fps, p95 18 ms | 56 fps, p95 27 ms |
| 120 nodes, turning a knob | 60 fps, p95 23 ms | 51 fps, p95 28 ms |

`lab-test.mjs` and `shader-test.mjs` cover the generator, round trips, copies, limits, code, recovery, touch gestures, the camera (Chrome only) and that the snare alone reaches Pulse.

### Not verified, and what remains

- No physical iPad or iPad simulator was available. The layout was checked in WebKit at 1180 × 820, and touch with synthetic pointers.
- A shader that stalls the graphics card already on the smallest trial can still take every WebGL picture down with it. The browser may then refuse new ones until the page is reloaded.
- There are no vertex or compute shaders, and no groups of nodes.
- Export is GLSL for WebGL 2. There is no export to Shadertoy, TouchDesigner or other hosts.

## The second round

- **Buffer** gives a graph up to four passes with 16-bit floats, each up to 16 times a frame. They share one program and are chosen with `pass_`. Medium and small ones have a fixed height, so a simulation does not change with the size of the picture.
- **GLSL nodes** read their sockets from the signature of the last function. Each node has line numbers of its own, so that a mistake can be shown where it is. Their names get a suffix in the program, so two nodes can use the same words. A project from a file with such nodes waits for **Run it**.
- **Bodies** are a socket type of their own, a function of a place in space. **Render 3D** walks towards them in at most 64 steps.
- **Gallery** keeps up to 40 shaders in the browser. They are not synchronised or shared.
- **Shadertoy** code is wrapped, and names that are taken here are renamed around it. Several buffers, cube maps, sound and keyboard are not supported.
- Coral Garden (16 passes a frame) and Mercury (3D) ran at 60 fps in Chrome and 59 to 60 in WebKit on the same computer, in Patch and in the Lab. No other device was measured.
