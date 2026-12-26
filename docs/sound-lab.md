# Sound Lab — Design a playable instrument

Handoff for Phase Studio · Companion brief [Logic Lab](logic-lab.md)

Give sound design the same attention as Shader Lab and World Lab. A musician should be able to start with a single quiet note, sculpt its attack and colour by touch, then play the result from any Patch melody. No syntax knowledge required.

## First session

Connect Chords → Arp → Synth. Open Sound Lab from the voice while the phrase plays. Blend a second oscillator an octave below. Drag the filter envelope into a short pluck. Assign a single **Bite** knob to open the filter and shorten the decay. Compare with the original at matched loudness. Save as **Copper**, close the lab and patch velocity into Bite. The phrase keeps its place throughout.

## What to build first

- Start from the existing Synth, Instrument grouping and exposed knobs. Keep a familiar compact Patch face with named inputs, playable preview, a small live display and the musician's chosen controls. Preserve ordinary grouped instruments.
- Give each voice two tunable sources, blend, detune, amplitude and filter envelopes, resonance and an LFO with free and tempo-synced rates. Make mono, glide and bounded polyphony easy to audition. Support held notes, chords and a repeating test phrase with immediate silence on release or panic.
- Make modulation tangible. Drag a source onto a destination, set signed depth, see the base value and moving range, then tap the connection to edit or remove it. Let one macro control several destinations with different ranges and directions.
- Save, rename, duplicate and recall instruments across projects. Make edits local to an instance unless the musician explicitly updates a shared preset. Keep old projects playable even if a library entry disappears.

## Each part is a small machine

Draw a cycle for each oscillator and show the blend. Let musicians bend the envelope directly and watch a marker follow each note. Put cutoff and resonance on the response curve. Distinguish a calculated preview from a measured output scope. Give the sound room to breathe on landscape iPad. Every gesture needs a touch path, undo and a precise value entry. Keep audio responsive with the lab closed or graphics throttled.

## Further instruments to explore

1. **Wavetable** — draw one cycle, smooth the seam, create several frames and sweep between them with velocity or an LFO. Show exactly which shape is sounding.
2. **Sampler** — extend Sample with waveform trim, root pitch, loop crossfade, reversal, transient slicing and manual slice pads. Let Patch address individual slices.
3. **Granular** — turn a local recording into a playable cloud. Paint a region, then steer position, grain size, density, pitch spread and stereo width. Show active grains over the source and cap their number on mobile.

## Portability and acceptance

Use official Strudel voices, controls and scheduling wherever supported. Verify their actual behaviour before promising a feature. Clearly mark any Phase-only sound or local asset before export. Offer standard Strudel for supported voices and a self-contained Phase project with required user assets where permitted. Explain missing files and provide relinking. Freezing notes alone cannot preserve a custom timbre.

Ship **Copper** and a contrasting slow pad made with the same controls. Test changing presets during playback, stop with held notes, reload, duplicate and edit independently, and open the portable example in strudel.cc. Listen for clicks, stuck voices and level jumps on desktop and iPad. Document device limits and any unverified paths.

For the joint demo, expose Bite and accept pitched events from [Answering Machine](logic-lab.md#answering-machine).

## What the first version has

Everything under *Build first*, the two instruments of the finished slice and the demo with the Answering Machine. See *Sound Lab* in `GUIDE.md`. `sound-test.mjs` checks the code it writes without a browser, and `sound-lab-test.mjs` goes through the first session, held notes, silence, the library and touch in a real one.

Left for later:

- **Wavetable, Sampler and Granular.** Waves can be drawn by hand, which is a first step towards a wavetable: one cycle, 24 tones, no table to move through.
- A phrase of your own in the lab. **Phrase** is a fixed one.
- Loudness is matched by calculation, to within two or three decibels. FM is not counted.
- Not tried: real tablets, by hand and by ear. Touch is tested in a browser of the size of a tablet.
