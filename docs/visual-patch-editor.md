# Phase Studio – A Visual Generative Music Environment

## The vision

We want to take Phase Studio to the next level by introducing a completely visual, modular environment for generative music creation, experimentation and live performance, powered by Strudel.

Phase Studio already has a working Strudel integration, code editor, project management, audio analysis, timeline, mixer, live controls and an advanced WebGL visualization engine called Cinema.

Explore the existing application and understand its capabilities, architecture and visual identity before designing the new experience.

The ambition is to create an original musical instrument that combines the expressive power of generative live coding with the immediacy, discoverability and tactile experience of modular music hardware.

A user should be able to create an entire composition without writing a single line of code, understanding Strudel syntax or consulting external documentation.

Imagine a creative environment somewhere between modular synthesizers, Eurorack, TouchDesigner, Max/MSP, Teenage Engineering and sophisticated scientific instrumentation.

These are conceptual references. Develop an original visual identity and interaction model that belongs to Phase Studio.

**You have significant creative freedom. Surprise me.**

## 1. Three interconnected workspaces

Phase Studio should offer three complementary ways of working.

### CODE

The existing live-coding environment for users who want direct access to Strudel and JavaScript.

### PATCH

A fully visual, modular environment where users create music by connecting interactive machines, manipulating parameters and experimenting with generative systems.

### LIVE

A dedicated performance environment for controlling compositions through macros, scenes, transitions, MIDI and audiovisual interactions.

These workspaces should feel like different perspectives on the same creative project, sharing transport, playback, project management and musical state wherever applicable.

PATCH is the primary focus of this project.

## 2. The modular workspace

Create an expansive, zoomable and pannable workspace where users can build musical systems by placing and connecting modules.

The workspace should support:

- Freely positioned modules.
- Intuitive connections between compatible inputs and outputs.
- Dragging, selecting, duplicating and deleting modules.
- Multi-selection and grouping.
- Copy and paste.
- Undo and redo.
- Bypassing and disabling modules.
- Collapsing and expanding modules.
- Automatic organization and alignment where useful.
- Saving and restoring workspace layouts.
- Navigation and overview of large patches.
- Mouse, keyboard and touch interactions.
- Landscape iPad support.

The workspace itself should feel like a living musical instrument.

Users should be able to move naturally between a detailed view of an individual module and an overview of an entire composition.

Consider semantic zooming, where modules intelligently reveal more detail as the user zooms in and simplify as the user zooms out.

## 3. Living modules – every module is its own little machine

**This is one of the most important design principles of the entire project.**

Every module should have its own distinctive, purpose-built, interactive graphical representation.

Each module should visually communicate:

- What it does.
- How it works.
- Its current configuration.
- Its musical activity.
- How incoming signals influence it.
- How it affects the resulting composition.

Modules should feel like individually designed instruments, each with its own personality, while belonging to a coherent family of machines.

Avoid generic node cards filled with identical sliders, numerical inputs and dropdown menus.

Think carefully about the most intuitive and visually compelling representation of each musical concept.

### Examples

| Module | Visual experience |
|---|---|
| Filter | An interactive frequency response curve with manipulable cutoff and resonance. |
| Delay | Echoes propagating through time and gradually fading away. |
| Reverb | A spatial representation of reflections, diffusion and decay. |
| Arpeggiator | A moving path through the notes of a chord. |
| Euclidean rhythm | A circular distribution of rhythmic events with a synchronized playhead. |
| Probability | A living probability field showing the likelihood and outcome of events. |
| LFO | An animated waveform with a moving phase indicator. |
| Envelope | A directly manipulable ADSR curve with active envelope visualization. |
| Oscillator | A waveform that changes with the oscillator's character and parameters. |
| Sequencer | An interactive step grid with velocity, probability and playback position. |
| Piano roll | Editable notes, pitch, duration and musical relationships. |
| Chords | A visual representation of harmony, intervals and voice leading. |
| Scales | An interactive representation of available notes and tonal relationships. |
| Random | A changing distribution of generated values. |
| Perlin noise | A continuously evolving organic modulation curve. |
| Distortion | A representation of the signal's transfer function and deformation. |
| Compressor | An interactive compression curve with actual gain reduction where available. |
| Panning | A spatial representation of stereo movement. |
| Pattern transformations | A visual comparison of incoming and transformed musical events. |
| Arrangement | A living representation of sections, repetitions and transitions. |
| Mixer | Real-time channel activity, levels and routing. |
| Modulation | Visible movement of parameters influenced by incoming signals. |

These are examples, not prescribed designs. Explore more interesting representations wherever possible.

The graphics should be integral to the interaction.

A user should be able to grab points on a curve, manipulate shapes, paint patterns, move musical events and interact directly with the graphical representation.

The visual response should be immediate and musically meaningful.

**It should be just as enjoyable to watch the machine you have built as it is to listen to it.**

## 4. A comprehensive module library

Provide a searchable, categorized and highly discoverable library that makes Strudel's musical capabilities accessible through visual interaction.

The long-term ambition is to expose as much of Strudel's expressive power as possible.

### Instruments and sound sources

- Synthesizers
- Oscillators
- Samplers
- Drum machines
- Noise generators
- Sound and sample browsers
- Instrument presets

### Rhythm

- Step sequencers
- Euclidean rhythms
- Polyrhythms
- Percussion generators
- Ratchets
- Swing and groove
- Rhythmic variations

### Melody and harmony

- Piano rolls
- Note sequences
- Scales
- Chords
- Arpeggiators
- Transposition
- Harmonization
- Voicings
- Melodic generators

### Generative and algorithmic music

- Randomness
- Probability
- Weighted choices
- Pattern generators
- Perlin noise
- Generative melodies
- Evolving sequences
- Controlled mutation
- Conditional musical events

### Pattern transformations

Expose Strudel's powerful pattern manipulation capabilities through approachable visual modules.

Examples include:

- Fast
- Slow
- Reverse
- Every
- Sometimes
- Often
- Rarely
- Degrade
- Jux
- Iter
- Ply
- Pattern rotation
- Time shifting
- Pattern layering

Users should be able to understand and experiment with these concepts without knowing their corresponding Strudel function names.

### Modulation

- LFOs
- Envelopes
- Random modulation
- Noise modulation
- Time-based modulation
- Sample and hold
- Parameter mapping
- Range scaling

### Effects and processing

- Filters
- Delay
- Reverb
- Distortion
- Dynamics
- Stereo processing
- Bit reduction
- Waveshaping
- Other supported Strudel effects

### Logic and utilities

- Switches
- Conditions
- Comparators
- Mathematical operations
- Value mapping
- Clock divisions
- Triggers
- Counters
- Routing utilities

### Composition and arrangement

- Stack
- Arrange
- Cat
- Pattern combinations
- Song sections
- Scene sequencing
- Loops
- Transitions
- Pattern switching

### Mixing and output

- Channel strips
- Volume
- Panning
- Mute and solo
- Buses and routing where supported
- Master output
- Audio analysis
- Spectrum and waveform displays

### Control and performance

- Macro controls
- MIDI controls
- XY pads
- Performance buttons
- Scene controls
- Parameter automation
- Snapshots

### Visuals

Integration with Phase Studio's existing Cinema visualization engine.

## 5. Connections and signal flow

Connections should make the musical structure understandable at a glance.

Differentiate meaningfully between musical patterns, control values, modulation, triggers and audio signals.

The user should always understand what is being connected and what the connection accomplishes.

The connection experience should include:

- Clear and intuitive input and output ports.
- Visual feedback for compatible connections.
- Contextual suggestions.
- Easy rerouting and disconnection.
- Meaningful visual differentiation between signal types.
- Real-time visualization of activity.
- Clean and legible cable routing.
- Ability to follow a musical event through the system.

Dragging a connection onto empty space should suggest relevant compatible modules.

For example, dragging from a melody generator might suggest an instrument, an arpeggiator, a transposition module or a harmonic transformation.

Connections should feel alive during playback.

Musical events could travel along connections, modulation could visibly influence its destination, and audio connections could communicate actual signal activity.

The visualization must accurately represent the underlying musical behavior.

## 6. Discoverability and learning through experimentation

The user should never feel required to study documentation before making music.

Everything should be discoverable within the application.

Consider:

- Contextual help.
- Concise parameter descriptions.
- Interactive explanations.
- Musical terminology explained in plain language.
- Relevant suggestions based on the current patch.
- Module previews.
- Sound previews.
- Useful presets.
- Example instruments.
- Example patches.
- Guided starting points.

An empty workspace should feel inviting and full of possibilities.

A beginner should be able to make something musically interesting within minutes, while an experienced musician should be able to create deeply complex generative systems.

## 7. Randomization, experimentation and happy accidents

Generative music should be playful.

Give users powerful ways to explore possibilities without losing control of their work.

Consider:

- Randomizing individual parameters.
- Randomizing entire modules.
- Locking selected parameters.
- Randomizing selected groups of modules.
- Subtle mutation.
- Adjustable randomness intensity.
- Musical constraints.
- Deterministic random seeds where supported.
- Saving interesting variations.
- Comparing variations.
- Returning to previous states.

Make experimentation feel safe and rewarding.

A user should be able to discover unexpected musical ideas and immediately capture them.

## 8. Reusable instruments and modular compositions

Users should be able to combine multiple modules into larger reusable instruments.

For example, a user might combine a sequencer, generative melody source, synthesizer, envelope and effect chain into a single instrument.

They should then be able to:

- Give the instrument a name.
- Choose which parameters are exposed.
- Create custom macro controls.
- Design a simplified control surface.
- Save it to a personal library.
- Reuse it across projects.
- Duplicate and modify it.
- Share it with other users.

Large compositions should remain manageable through meaningful grouping and abstraction.

## 9. Arrangement and musical structure

The visual environment must support complete compositions, including musical development over time.

Users should be able to build arrangements consisting of sections such as:

- Intro
- Verse
- Groove
- Build
- Break
- Drop
- Outro

Each section may contain different combinations of patterns, instruments, transformations and parameter states.

Support both predetermined arrangements and evolving generative structures.

Users should be able to:

- Arrange sections visually.
- Define durations in musical units.
- Repeat and reorder sections.
- Trigger sections during playback.
- Schedule changes at musical boundaries.
- Create variations.
- Transition between states.
- Combine structured arrangements with continuously evolving patterns.

A composition should be able to run indefinitely or follow a defined musical structure.

## 10. Live performance and macros

The LIVE workspace should allow users to perform their compositions through a curated set of controls.

Users should be able to map multiple parameters across different modules to a single control.

Examples of musical macros:

| Macro | Possible influence |
|---|---|
| Energy | Density, intensity, filter frequency and rhythmic activity |
| Chaos | Randomness, probability and pattern mutation |
| Space | Reverb, delay and spatial effects |
| Darkness | Timbre, filtering and harmonic character |
| Movement | Modulation speed and pattern evolution |
| Tension | Harmony, density and rhythmic complexity |

Users should be able to define their own mappings, ranges, relationships and control behavior.

Consider support for:

- Custom performance layouts.
- Scene launching.
- Snapshots.
- Morphing between states.
- Quantized transitions.
- MIDI mapping.
- XY controls.
- Momentary performance effects.

The experience should encourage playing the system as an instrument.

## 11. Audiovisual integration

Phase Studio already contains a sophisticated visualization engine called Cinema.

Explore how visuals can become a first-class part of the musical patch.

Users should be able to establish meaningful relationships between musical events and visual parameters.

Examples:

- Bass energy controls the intensity of a galaxy.
- Drum triggers cause electrical discharges.
- An LFO changes a color palette.
- A melody influences particle movement.
- A generative sequence controls a virtual camera.
- A synthesizer controls the growth of an organic structure.
- Scene transitions change the visual environment.

Allow users to compose relationships between sound and image.

The long-term vision is a unified audiovisual instrument where music and visuals can be designed, manipulated and performed together.

## 12. Strudel compatibility and ownership

**A fundamental principle is that users must never be locked into Phase Studio.**

The musical composition created through the visual environment should be expressible as genuine, readable and editable Strudel code.

Users should be able to:

- Inspect the generated Strudel code at any time.
- Understand the relationship between modules and generated code.
- Copy the generated code.
- Export a standalone `.strudel` file.
- Open the exported composition directly in strudel.cc.
- Continue developing the composition outside Phase Studio.

Exported music should work without Phase-specific dependencies wherever standard Strudel supports the functionality.

The generated code should be thoughtfully organized, human-readable and useful for learning Strudel.

Take advantage of native Strudel functionality rather than unnecessarily reinventing it.

Functionality that cannot be represented in standard Strudel must be clearly identified, and export limitations must be communicated before export.

The complete visual project should also be independently saveable and shareable, preserving module positions, connections, settings, macros, arrangements and visual relationships.

The visual editing experience should remain accessible to users who never intend to look at the generated code.

## 13. Freeform code integration

Advanced users should be able to incorporate custom Strudel logic and JavaScript into their visual compositions.

Consider dedicated code modules that can coexist with visually configured modules.

Preserve the expressive freedom of live coding without making code a requirement.

Avoid promising lossless conversion of arbitrary JavaScript into visual modules unless that capability can genuinely be supported.

The relationship between visual editing and freeform code editing should be clear, predictable and safe.

## 14. Visual design and art direction

This is a major creative opportunity.

The interface should feel like a sophisticated piece of purpose-built musical hardware translated into a digital environment.

Explore an aesthetic combining:

- High-end modular synthesizers.
- Scientific instrumentation.
- Industrial control systems.
- Professional audio equipment.
- Generative art.
- Experimental audiovisual environments.
- The playful precision of Teenage Engineering.
- The living graphical systems of TouchDesigner.

Desired visual qualities:

- Dark, atmospheric backgrounds.
- Carefully considered typography.
- Monospace elements.
- Restrained, purposeful colors.
- Fine lines and subtle grids.
- Precise graphical controls.
- High information density with excellent readability.
- Elegant signal routing.
- Meaningful animation.
- Distinctive module identities.
- Exceptional attention to detail.
- Consistency with Phase Studio's existing identity and themes.

Avoid:

- Generic SaaS dashboard aesthetics.
- Excessive rounded cards.
- Unnecessary whitespace.
- Generic component-library appearances.
- Decorative gradients without purpose.
- Identical controls repeated across every module.
- Visual clutter that makes complex patches difficult to understand.

Every detail should feel intentional.

Think of the interface as an instrument that someone might spend hundreds of hours exploring and developing a personal relationship with.

**Do not feel constrained by conventional node-editor design. If you have a better idea for how a visual generative music environment should work, explore it.**

## 15. Performance and reliability

Musical timing, responsiveness and audio quality are critical.

- Changes should be possible during playback without unnecessary restarts.
- Visual complexity must not compromise audio performance.
- Large patches should remain responsive.
- Graphical feedback must remain synchronized with actual musical events.
- Avoid fake or decorative data presented as real musical information.
- Support modern desktop browsers and landscape iPads.
- Preserve the existing application's functionality.
- Maintain local-first project management.
- Respect existing licensing obligations.

Performance optimizations should be considered throughout development.

## 16. Example experiences

Include thoughtfully designed example patches that demonstrate the creative potential of the environment.

Examples could include:

- A generative ambient soundscape.
- An evolving techno composition.
- A probabilistic drum machine.
- A generative melodic synthesizer.
- A polyrhythmic percussion system.
- A composition with multiple arranged sections.
- An audiovisual performance connected to Cinema.

Examples should be musically coherent, visually compelling and educational.

Users should be able to open them, understand them, modify them and learn from them.

## 17. Definition of success

The experience should allow someone to:

1. Open Phase Studio on an iPad.
2. Enter the visual workspace.
3. Create a rhythmic pattern.
4. Add an instrument.
5. Introduce melody and harmony.
6. Connect modulation and generative transformations.
7. Shape the sound through effects.
8. Build an arrangement.
9. Create performance macros.
10. Connect music to visualizations.
11. Perform and manipulate the composition in real time.
12. Export the resulting music as standard Strudel code.
13. Open it in strudel.cc and continue working.

All without having to write code during the visual creation process.

## 18. Creative direction and expectations

Treat this as a serious creative product with the ambition to become an exceptional tool for generative music creation.

Take ownership of the design.

Think deeply about interaction, discoverability, musical expression, visual communication and the emotional experience of creating music.

Make independent design decisions where appropriate. Challenge assumptions and improve upon these ideas when you see opportunities.

Prioritize depth, usability and quality over superficial feature completeness. A smaller collection of extraordinary, fully functional modules is preferable to a large collection of unfinished generic modules.

Build a real, working musical environment. Avoid mock functionality, placeholder controls and purely decorative interfaces.

Maintain a strong relationship between what the user sees, what the user manipulates and what the user hears.

**The ultimate ambition is to make the power of generative music programming accessible through an interface that is itself an extraordinary creative experience.**

**Make the machine come alive.**
