# Logic Lab — Compose musical behaviour

Handoff for Phase Studio · Companion brief [Sound Lab](sound-lab.md)

Let a musician teach one part to listen to another, remember what happened and choose how to answer. Every choice should be audible, visible and editable. Start with a useful musical rule that fits on one screen.

## Answering Machine

Play a drum loop and a chord progression. Feed a candidate bass phrase into Logic Lab. Listen to the kick and read the current chord.

- After a bar with four or more kicks, play only the root on the first beat of the next bar. Otherwise let the phrase answer in the gaps between kicks, using the current chord tones.
- After two sparse answers, allow a short fill on the next quiet bar. Clear the counter after a fill. A busy drum bar always wins.
- Send notes to **Copper** from [Sound Lab](sound-lab.md) and raise its Bite macro on fills. Include a stock Synth fallback so this example works independently.
- Tap any decision to see the evidence, such as “5 kicks last bar → leave space → root only”. Change the threshold while playing, pin a favourite answer and keep eight bars as an editable pattern.

## First release

Build around existing Patch patterns, Chance, Random Walk and Strudel timing. Let the user open a compact Logic module into a dedicated editor, wire named inputs, and return to Patch with a few meaningful controls exposed.

1. **Listen.** Accept triggers, notes, chords and control values. Count onsets or detect silence over a visible window. Distinguish a disconnected input from a connected quiet part.
2. **Remember.** Offer counters, previous choice, a short phrase buffer and reset rules. Show what survives a section change, pause and restart.
3. **Decide.** Combine comparisons, weighted branches, cooldowns and a small state machine. Set a starting state, minimum stay and transition boundary. Provide an explicit default when no condition matches.
4. **Play.** Select or transform an incoming phrase, emit a trigger or move a macro. Let the musician bypass a rule, force a state or audition a different seed without losing the graph.

## Make the reasoning visible

Design each rule as a little instrument. A counter fills with hits. A memory strip scrolls through recent bars. A probability tree shows weighted paths and lights the chosen route. A state map shows the current section and the earliest possible exit. Touch an edge to change its condition. Keep a short decision history available after Stop so a surprising result can be investigated.

## Next experiments

- **Markov melody** — edit transition weights by dragging paths between notes or motifs. Hear the current row, lock a route and define what happens at a dead end.
- **Evolution** — generate a small family of variations, audition them against the same backing, keep favourites and mutate rhythm, contour or density independently. Preserve the parent and allow undo.
- **Ensemble** — let a bass respond to drums while a lead remembers the bass motif and answers it two bars later. Require an explicit delay on feedback paths and bound event counts.

## Timing, export and proof

Use Strudel's musical clock. Looking ahead for the timeline, querying the same arc twice or opening the editor must never count a hit twice. Identical input, start state and seed should reproduce the same decisions. Clarify which choices use completed bars and which can use known pattern events. Never rely on future live input.

Save the rules and seed with the project. Export portable rules as standard Strudel where possible. For stateful or live behaviour, capture a chosen span as editable notes, rests and dynamics using the existing take workflow where practical. Label what is frozen and disclose any omitted macro movement or Phase-only instrument.

Test the demo with 3, 4 and 5 kicks, two successive sparse answers, a missing chord, silence, pause, Stop, tempo change, reload and repeated overlapping pattern queries. Compare the captured phrase with the played events and audition its stock version in strudel.cc. Check touch editing and playback under load on landscape iPad.

## What the first version has

The Answering Machine and everything under the first release. See *Logic Lab* in `GUIDE.md`. `logic-test.mjs` checks the decisions without a browser: three, four and five kicks, two sparse answers, a missing chord, silence, nothing connected, overlapping questions, memory and kept bars. `logic-lab-test.mjs` does the same by hand in a real one, with Stop and a reload.

Left for later:

- **Markov, Evolution and Ensemble.** One Logic Lab can already listen to another, as long as they do not listen in a ring.
- The ways in the map of answers are changed in the rules beside it, not by touching the lines.
- What a World plays live cannot be counted. A take can.
- Kept bars have the notes, not the movement from **While** or the hits from **Cue**.
