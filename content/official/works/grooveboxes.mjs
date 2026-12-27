// D2. Six grooveboxes, all of them of the kind "portable": drums, bass and more in one case,
// with patterns to change between and controls that are meant to be played.
import { across, at, chord, drawn, held, kit, lane, lanes, machine, macro, marked, on, plays, routes, sine, steps, tone, voice } from "../kit.mjs";
import { grin, kiln, orbiting, throws } from "./screens.mjs";

const line = ["step", "note", "force", "length"], drum = ["step", "force", "chance", "ratchet"];
const work = (id, name, { make, ...more }) => ({ uid: "official-" + id, kind: "portable", group: "D2", name, version: "1.0", ...more, make: () => machine({ id, name, ...make() }) });
/** Something that can be let through or not. It is what a change of pattern turns. */
const gate = (keep) => ["chance", { keep, seed: 3 }];

export default [
  work("kiln", "Brick Kiln", {
    purpose: "Warehouse techno, fired at a thousand degrees.",
    about: "The kick is an instrument of its own and leaves a rumble behind it. Bass and stab burn in the same oven.",
    how: "The lever chooses between Coal and Ash, two patterns for everything at once. Door opens the filter over the whole oven. Hold Bellows for a roll before the drop, then let go. Rumble is the sound of the room under the kick. The three lamps take the drums, the bass or the stab away.",
    controls: ["Coal and Ash", "Door", "Rumble", "Soot", "Bellows", "Three mutes", "Five rows of drums", "Bass steps", "Stab steps", "Pads"],
    tags: ["groovebox", "techno", "drums", "bass"],
    make: () => ({
      key: ["F", "minor"], critter: "crab", level: 0.75,
      nodes: {
        kit: ["drums", { kit: "synth", level: 0.8, rows: kit("x... x... x... x...", ".... .... .... ...3", ".... x... .... x..4", "..x. ..x5 ..x. ..x.", "..5. ..x. ..5. ..x.") }],
        ash: ["drums", { kit: "synth", level: 0.8, rows: kit("x..x ..x. x..x ....", "...3 .... ..4. ....", ".... x... .... x...", "x.x. x.xx x.x. xxxx", ".... ..x. .... ..x.") }],
        coalIn: gate(1), ashIn: gate(0), kick: gate(1), oven: ["filter", { shape: "low", cutoff: 7000, bite: 4 }], bellows: ["ratchet", { times: 4, chance: 0 }], soot: ["drive", { amount: 0.6, bits: 16, trim: 0.9 }],
        boom: ["trigger", { row: "kick" }],
        brick: tone(voice("Kiln Kick", (v) => { v.a.wave = "sine"; Object.assign(v.b, { wave: "noise" }); Object.assign(v.base, { blend: 0.05, tone: 260, peak: 6, sweep: 1, fdecay: 0.05, attack: 0.001, decay: 0.24, sustain: 0, release: 0.1, level: 0.8 }); v.macros = [macro(1, "Length", 0.4)]; v.routes = routes("m_1 > decay 0.4"); }), 1, 1),
        rumble: ["space", { size: 4, amount: 0.6 }], under: ["filter", { shape: "low", cutoff: 150, bite: 3 }], duck: ["pump", { push: 0.9, back: 0.3 }],
        bass: steps(". . 0 0 . 0 . 0 . . 0 3 . 0 . 1", { force: marked([2, 11], 1, 0.6) }), bassB: steps("0 . . 0 . . 0 . 8 . . 7 . . 5 .", { force: marked([0, 8], 1, 0.7) }), swap: ["morph", { by: "by hand", blend: 0 }],
        coal: tone(voice("Coal", (v) => { v.a.wave = "square"; Object.assign(v.b, { wave: "sawtooth", cents: 9 }); Object.assign(v.base, { blend: 0.4, tone: 260, peak: 11, sweep: 1.8, fdecay: 0.13, attack: 0.002, decay: 0.16, sustain: 0.3, release: 0.06, level: 0.5 }); v.play.mono = true; v.macros = [macro(1, "Burn", 0.3)]; v.routes = routes("m_1 > tone 0.6", "m_1 > peak 0.3"); }), 2, 0.5), bassOn: gate(1),
        stab: steps(". . . 0 . . . . . . 0 . . . . .", { poly: chord({ 3: [2, 4, 6], 10: [2, 4, 6] }) }),
        flue: tone(voice("Flue", (v) => { v.a.wave = "supersaw"; Object.assign(v.base, { tone: 900, peak: 8, sweep: 1.5, fdecay: 0.16, attack: 0.002, decay: 0.2, sustain: 0.05, release: 0.12, level: 0.42 }); v.macros = [macro(1, "Draught", 0.35)]; v.routes = routes("m_1 > tone 0.6", "m_1 > decay 0.3"); }), 3, 0.42), stabOn: gate(1), chimney: ["delay", { time: 0.1875, repeats: 0.55, amount: 0.35 }],
      },
      cables: ["kit > coalIn > kick > bellows > soot > oven > mixer", "ash > ashIn > mixer", "kit > boom > brick.rhythm", "brick > rumble > under > duck > mixer", "boom > duck.key", "bass > swap > coal > bassOn > mixer", "bassB > swap.b", "stab > flue > stabOn > chimney > mixer"],
      plays: "coal", knobs: ["oven.cutoff", "coal.m_1", "flue.m_1", "soot.amount"], picture: kiln(),
      dress: (to, of) => ({
        w: 1200, h: 780, shape: "box", round: 8, material: "metal", sides: "none", screws: "hex", shell: "#8f2f1b", print: "#ffe5c2", light: "#ffb300", key: "#2a0d07", glass: "#0b0404", ink: "#ffb300", face: "capitals", seed: 1000, wear: 0.9,
        pages: [{ id: "drums", name: "Drums" }, { id: "lines", name: "Lines" }],
        parts: [
          at("display", 40, 36, 400, 220, { style: "bezel", screen: { shows: "shader", of: of("screen"), feeds: { heat: "level", draught: "note", row: "step" } } }),
          at("label", 466, 34, 460, 74, { label: "Brick Kiln", size: 66, face: "narrow" }), at("label", 470, 112, 400, 18, { label: "fire at 1060 C", size: 13 }),
          at("switch", 960, 40, 200, 90, { label: "coal / ash", style: "lever", stops: 2, size: 15, dests: [to("coalIn.keep", 1, 0), to("ashIn.keep"), to("swap.blend")] }),
          at("knob", 460, 140, 120, 144, { label: "Door", size: 17, style: "metal", dests: [to("oven.cutoff", 0.2, 1)] }),
          across("knob", 600, 156, 92, 118, 104, [{ label: "Rumble", dests: [to("under.cutoff", 0, 0.45), to("rumble.amount", 0, 0.9)] }, { label: "Soot", dests: [to("soot.amount", 0, 0.9)] }, { label: "Burn", dests: [to("coal.m_1")] }, { label: "Flue", dests: [to("flue.m_1"), to("chimney.repeats", 0.3, 0.75)] }], { style: "pointer", size: 14 }),
          at("button", 1030, 160, 130, 110, { label: "Bellows", style: "round", colour: "#ffb300", size: 16, dests: [to("bellows.chance", 0, 1), to("oven.cutoff", 0.9, 0.45)] }),
          across("button", 40, 280, 120, 52, 132, [{ label: "drums off", dests: [to("kick.keep", 1, 0), to("brick.level", 1, 0)] }, { label: "bass off", dests: [to("bassOn.keep", 1, 0)] }, { label: "stab off", dests: [to("stabOn.keep", 1, 0)] }], { style: "lamp", stays: true, size: 13 }),
          across("button", 900, 292, 124, 40, 136, [{ label: "drums", act: "page/drums" }, { label: "lines", act: "page/lines" }], { size: 13 }),
          on("drums", at("sequencer", 40, 350, 1120, 236, { style: "lamp", tools: drum, lanes: lanes(of("kit")) }), at("pads", 40, 606, 1120, 136, { style: "rubber", play: plays(of("kit"), 5) })),
          on("lines", at("label", 40, 356, 300, 20, { label: "bass, coal", size: 14 }), at("sequencer", 40, 380, 1120, 62, { style: "lamp", tools: line, lanes: lane(of("bass")) }), at("label", 40, 452, 300, 20, { label: "bass, ash", size: 14 }), at("sequencer", 40, 476, 1120, 62, { style: "lamp", tools: line, lanes: lane(of("bassB")) }), at("label", 40, 548, 300, 20, { label: "stab", size: 14 }), at("sequencer", 40, 572, 1120, 62, { style: "lamp", tools: line, lanes: lane(of("stab")) }), at("pads", 40, 654, 1120, 88, { style: "glow", play: plays("", 7) })),
        ],
      }),
    }),
  }),
  work("paperround", "Paper Round", {
    purpose: "Two-step for five in the morning.",
    about: "Swing, an organ bass that skips and a chord that is always a little late. Folded out of newsprint and red ink.",
    how: "Edition changes between Morning and Evening. Street moves the chord out of doors, Ink thins out the drums, Knock hardens the bass and Chop cuts the chord. Hold Fold and the whole page is torn into small pieces, Late throws the chord into the next street. Tap the tiles to add your own drums on top.",
    controls: ["Morning and Evening", "Street", "Ink", "Knock", "Chop", "Fold", "Late", "Drum rows", "Bass steps", "Chord steps", "Tiles"],
    tags: ["groovebox", "garage", "swing", "house"],
    make: () => ({
      key: ["G", "minor"], critter: "moth", level: 0.8,
      nodes: {
        am: ["drums", { kit: "synth", swing: 0.32, level: 0.8, rows: kit("x... .... ..x. ....", ".... x... .... x..2", ".... x... .... x...", "x.5x .5x. x.x5 .5x.", "..x. .... ..x. ..x."), pitch: [2, 5, 0, 4, 3] }],
        pm: ["drums", { kit: "synth", swing: 0.32, level: 0.8, rows: kit("x..x .... .x.. ..3.", ".... x.2. ...2 x...", ".... .... .... x...", "xx5x x5xx 5xx5 xx5x", "...x .... ..x. ...."), pitch: [2, 5, 0, 4, 3] }],
        amIn: gate(1), pmIn: gate(0), fold: ["twist", { every: 4, twist: "stutter" }], tear: ["tremolo", { times: 16, depth: 0, shape: "square" }], ink: ["filter", { shape: "high", cutoff: 60, bite: 2 }],
        bassA: steps("0 . . 0 . . 4 . . 3 . . 2 . . 1", { force: marked([0, 6, 12], 1, 0.7) }), bassB: steps("0 . 7 . . 0 . . 5 . . 4 . 2 . .", { force: marked([0, 8], 1, 0.7) }), pick: ["morph", { by: "by hand", blend: 0 }],
        organ: tone(voice("Paper Organ", (v) => { Object.assign(v.a, { wave: "drawn", drawn: drawn((t) => (sine(t) + 0.55 * sine(t * 2) + 0.35 * sine(t * 3)) / 1.6) }); v.b.wave = "sine"; Object.assign(v.base, { blend: 0.3, metal: 0.5, tone: 1500, peak: 3, sweep: 1, fdecay: 0.1, attack: 0.003, decay: 0.22, sustain: 0.35, release: 0.07, level: 0.65 }); v.macros = [macro(1, "Knock", 0.35)]; v.routes = routes("m_1 > metal 0.35", "m_1 > tone 0.3"); }), 2, 0.6),
        news: steps(". . 0 . . . . 0 . . . 3 . . . .", { poly: chord({ 2: [2, 4, 6, 8], 7: [2, 4, 6, 8], 11: [5, 7, 9] }), shift: marked([2, 7], 0.12, 0) }),
        chop: tone(voice("Headline", (v) => { v.a.wave = "sawtooth"; Object.assign(v.b, { wave: "square", semi: 12 }); Object.assign(v.base, { blend: 0.25, tone: 1400, peak: 4, sweep: 0.8, fdecay: 0.14, attack: 0.002, decay: 0.16, sustain: 0.05, release: 0.12, level: 0.4 }); v.filter.shape = "band"; v.macros = [macro(1, "Chop", 0.4)]; v.routes = routes("m_1 > decay 0.4", "m_1 > tone 0.4"); }), 4, 0.42),
        late: ["delay", { time: 0.375, repeats: 0.4, amount: 0.2 }], street: ["space", { size: 1.8, amount: 0.2 }],
      },
      cables: ["am > amIn > fold > tear > ink > mixer", "pm > pmIn > mixer", "bassA > pick > organ > mixer", "bassB > pick.b", "news > chop > late > street > mixer"],
      plays: "organ", knobs: ["organ.m_1", "chop.m_1", "ink.cutoff"],
      dress: (to, of) => ({
        w: 1000, h: 860, shape: "box", round: 0, material: "plastic", screws: "none", shell: "#efe9da", print: "#16130f", light: "#d6001c", key: "#ffffff", glass: "#16130f", ink: "#efe9da", face: "narrow", seed: 1896, wear: 0.35,
        parts: [
          at("label", 36, 24, 660, 96, { label: "THE PAPER ROUND", size: 104 }), at("plate", 36, 132, 928, 4, { style: "field", colour: "#16130f" }), at("label", 36, 142, 520, 18, { label: "No. 132   Dry, wind from the south   Price: one step", size: 16 }), at("plate", 36, 166, 928, 2, { style: "field", colour: "#16130f" }),
          at("display", 730, 30, 234, 90, { style: "flush", screen: { shows: "wave" } }),
          at("switch", 36, 186, 190, 88, { label: "MORNING / EVENING", style: "slide", stops: 2, size: 17, dests: [to("amIn.keep", 1, 0), to("pmIn.keep"), to("pick.blend")] }),
          across("knob", 252, 182, 92, 118, 108, [{ label: "STREET", dests: [to("street.amount", 0, 0.8), to("late.amount", 0.05, 0.4)] }, { label: "INK", dests: [to("ink.cutoff", 0, 0.75)] }, { label: "KNOCK", dests: [to("organ.m_1")] }, { label: "CHOP", dests: [to("chop.m_1")] }], { style: "cap", size: 18, colour: "#16130f" }),
          at("button", 700, 186, 124, 110, { label: "FOLD", style: "soft", colour: "#d6001c", size: 30, dests: [to("tear.depth", 0, 1), to("ink.cutoff", 0, 0.5)] }), at("button", 840, 186, 124, 110, { label: "LATE", style: "soft", colour: "#d6001c", size: 30, dests: [to("late.amount", 0.2, 0.95), to("late.repeats", 0.4, 0.9)] }),
          at("label", 36, 316, 200, 22, { label: "MORNING", size: 20 }), at("sequencer", 36, 340, 456, 184, { style: "flat", tools: drum, lanes: lanes(of("am")) }), at("label", 508, 316, 200, 22, { label: "EVENING", size: 20 }), at("sequencer", 508, 340, 456, 184, { style: "flat", tools: drum, lanes: lanes(of("pm")) }),
          at("label", 36, 540, 90, 22, { label: "BASS", size: 20 }), at("sequencer", 132, 536, 832, 52, { style: "flat", tools: line, lanes: lane(of("bassA")) }), at("label", 36, 604, 90, 22, { label: "CHORD", size: 20 }), at("sequencer", 132, 600, 832, 52, { style: "flat", tools: [...line, "time"], lanes: lane(of("news")) }),
          at("pads", 36, 676, 456, 150, { style: "tile", play: plays(of("am"), 5) }), at("keys", 508, 676, 456, 150, { style: "flat", play: plays("", 2) }),
        ],
      }),
    }),
  }),
  work("gutter", "Gutter Orchestra", {
    purpose: "Rain, pipes and lids, spread evenly around a circle.",
    about: "Five pieces of scrap metal and no grid. You say how many times each is struck, and the circle works out where. The sum of them never sounds planned.",
    how: "Give each piece a number of strikes with the upper knob. Size makes it larger and lower, and Dent knocks it out of tune. Downpour lets every strike through, and at Drizzle most of them miss. Hold Drain and everything runs into the sewer. The pads play the pipe that carries the tune.",
    controls: ["Strikes for five pieces", "Size and dent for five pieces", "Downpour", "Drain", "Pipe", "Sewer", "Six pads"],
    tags: ["groovebox", "polyrhythm", "metal", "euclid"],
    make: () => {
      const lid = (name, semi, metal, decay, tone_, wave = "sine") => voice(name, (v) => { v.a.wave = wave; Object.assign(v.b, { wave: "square", semi, cents: 37 }); Object.assign(v.base, { blend: 0.32, metal, tone: tone_, peak: 3, attack: 0.001, decay, sustain: 0, release: decay, level: 0.6, sway: 0 }); v.base.pitch = -12; v.macros = [macro(1, "Dent", 0.3), macro(2, "Size", 0.5)]; v.routes = routes("m_1 > metal 0.5", "m_2 > pitch 1"); });
      const five = [["lid", 5, 16, 0, lid("Lid", 13, 5.2, 0.09, 7000), 4, 0.4], ["pipe", 3, 8, 1, lid("Drainpipe", 7, 1.8, 0.4, 2600), 3, 0.55], ["can", 7, 12, 2, lid("Tin Can", 17, 3.4, 0.06, 5200, "triangle"), 5, 0.34], ["barrel", 4, 16, 0, lid("Barrel", 1, 0.8, 0.32, 420), 1, 0.85], ["drip", 11, 24, 3, lid("Drip", 24, 0.4, 0.03, 9000), 6, 0.26]];
      const nodes = {}, cables = [];
      for (const [n, pulses, count, turn, v, octave, level] of five) { nodes[n + "Ring"] = ["euclid", { pulses, steps: count, turn }]; nodes[n + "Luck"] = ["chance", { keep: 0.85, seed: pulses }]; nodes[n] = tone(v, octave, level); nodes[n + "Drain"] = ["filter", { shape: "band", cutoff: 2600, bite: 0 }]; nodes[n + "Sewer"] = ["space", { size: 5, amount: 0.25 }]; cables.push(`${n}Ring > ${n}Luck > ${n}.rhythm`, `${n} > ${n}Drain > ${n}Sewer > mixer`); }
      return {
        key: ["D", "minor pentatonic"], critter: "snail", level: 0.8,
        nodes: { ...nodes, tune: steps("0 . . 3 . 2 . . 4 . 1 . . . 5 .", { bars: 2, chance: marked([5, 10, 14], 0.6, 1) }),
          pipeline: tone(voice("Pipeline", (v) => { v.a.wave = "triangle"; Object.assign(v.b, { wave: "sine", semi: 31, cents: -20 }); Object.assign(v.base, { blend: 0.16, metal: 1.4, tone: 3000, peak: 2, attack: 0.002, decay: 0.6, sustain: 0.05, release: 0.6, level: 0.55 }); v.macros = [macro(1, "Pipe", 0.4)]; v.routes = routes("m_1 > decay 0.4", "m_1 > release 0.4", "m_1 > metal -0.2"); }), 4, 0.45),
          echo: ["delay", { time: 0.1875, repeats: 0.35, amount: 0.2 }] },
        cables: [...cables, "tune > pipeline > echo > mixer"], plays: "pipeline", knobs: ["pipeline.m_1", "echo.amount"],
        dress: (to) => ({
          w: 1100, h: 700, shape: "cut", round: 46, material: "metal", sides: "metal", screws: "rivet", shell: "#6f7f7c", print: "#f3f1e4", light: "#45ffb8", key: "#d9ddd2", glass: "#0b1a17", ink: "#45ffb8", face: "slant", seed: 743, wear: 1,
          parts: [
            at("label", 60, 34, 420, 66, { label: "Gutter", size: 68 }), at("label", 60, 98, 460, 52, { label: "Orchestra", size: 50 }),
            at("display", 560, 40, 300, 100, { style: "bezel", screen: { shows: "level" } }), at("button", 890, 40, 150, 100, { label: "Drain", style: "foot", size: 20, at: "in", dests: five.flatMap(([n]) => [to(n + "Drain.cutoff", 0.7, 0.15), to(n + "Sewer.amount", 0.25, 0.95)]).slice(0, 8) }),
            five.map(([n], i) => { const x = 60 + i * 146; return [at("plate", x, 172, 132, 300, { style: "sunk", colour: "#33413e" }), at("knob", x + 18, 182, 96, 116, { label: "strikes", size: 13, style: "metal", dests: [to(n + "Ring.pulses")] }), at("knob", x + 28, 304, 76, 94, { label: "size", size: 12, style: "pointer", dests: [to(n + ".m_2", 1, 0)] }), at("knob", x + 40, 402, 52, 62, { label: "dent", size: 11, style: "cap", dests: [to(n + ".m_1")] }), at("label", x + 6, 484, 120, 24, { label: n, size: 22, style: "tape", colour: "#f3d04e" })]; }),
            at("fader", 812, 176, 60, 296, { label: "Downpour", size: 15, style: "block", dests: five.map(([n]) => to(n + "Luck.keep", 0.15, 1)) }), across("knob", 900, 176, 130, 148, 0, [{ label: "Pipe", dests: [to("pipeline.m_1")], style: "metal", size: 16 }]), at("knob", 900, 330, 130, 148, { label: "Sewer", size: 16, style: "metal", dests: [...five.map(([n]) => to(n + "Sewer.amount", 0, 0.8)), to("echo.amount", 0, 0.5)] }),
            at("pads", 60, 534, 980, 126, { style: "rubber", play: plays("", 6) }),
          ],
        }),
      };
    },
  }),
  work("dentist", "Disco Dentist", {
    purpose: "Italo from a very clean waiting room.",
    about: "Octave bass, claps with too much air around them and a string machine that smiles. Mint on the walls and pink in the glass.",
    how: "Next patient, the round lever, changes the whole progression. Smile opens the strings, Floss filters the bass and Fluoride adds the echo. Hold Drill for sixteenths on everything. The keys play the lead.",
    controls: ["Next patient", "Smile", "Floss", "Fluoride", "Drill", "Pump", "Drum rows", "Bass steps", "Lead keys"],
    tags: ["groovebox", "disco", "italo", "strings"],
    make: () => ({
      key: ["A", "minor"], critter: "ghost", level: 0.78,
      nodes: {
        kit: ["drums", { kit: "synth", level: 0.8, rows: kit("x... x... x... x...", ".... x... .... x.3.", ".... x... .... x...", "x.4x x.4x x.4x x.4x", "..x. ..x. ..x. ..x."), pitch: [0, 2, 3, 2, 2] }], drill: ["ratchet", { times: 2, chance: 0 }], clinic: ["space", { size: 1.6, amount: 0.18 }],
        bassA: steps("0 7 0 7 0 7 0 7 5 c 5 c 4 b 4 b", { bars: 1, force: marked([0, 4, 8, 12], 1, 0.6) }), bassB: steps("3 a 3 a 3 a 3 a 4 b 4 b 6 6 7 8", { bars: 1, force: marked([0, 4, 8, 12], 1, 0.6) }), next: ["morph", { by: "by hand", blend: 0 }],
        floss: tone(voice("Floss", (v) => { v.a.wave = "sawtooth"; Object.assign(v.b, { wave: "square", cents: -8 }); Object.assign(v.base, { blend: 0.45, tone: 700, peak: 6, sweep: 1.5, fdecay: 0.1, attack: 0.002, decay: 0.12, sustain: 0.35, release: 0.05, level: 0.52 }); v.play.mono = true; v.macros = [macro(1, "Floss", 0.35)]; v.routes = routes("m_1 > tone 0.6", "m_1 > peak 0.2"); }), 2, 0.55),
        wallsA: ["chords", { count: 2, voices: 4, bars: 1, chords: [0, 5, 0, 5, 0, 5, 0, 5] }], wallsB: ["chords", { count: 2, voices: 4, bars: 1, chords: [3, 4, 3, 4, 3, 4, 3, 4] }], paint: ["morph", { by: "by hand", blend: 0 }],
        smile: tone(voice("String Smile", (v) => { v.a.wave = "supersaw"; Object.assign(v.b, { wave: "sawtooth", semi: 12, cents: -5 }); Object.assign(v.base, { blend: 0.3, tone: 1500, peak: 1, attack: 0.18, decay: 0.4, sustain: 0.8, release: 0.4, level: 0.3 }); v.macros = [macro(1, "Smile", 0.4)]; v.routes = routes("m_1 > tone 0.6", "m_1 > sway 0.3"); }), 4, 0.3), fan: ["chorus", { drift: 0.3, rate: 0.6, amount: 0.8 }], pump: ["pump", { push: 0.6, back: 0.22 }],
        tune: steps("4 . . 7 . . 9 . 8 . 7 . 4 . . .", { bars: 2, holds: held([1, 2], [4, 5], [13, 15]) }),
        gleam: tone(voice("Gleam", (v) => { v.a.wave = "square"; Object.assign(v.b, { wave: "sine", semi: 12 }); Object.assign(v.base, { blend: 0.4, tone: 3200, peak: 2, attack: 0.004, decay: 0.3, sustain: 0.4, release: 0.2, level: 0.34 }); Object.assign(v.lfo, { shape: "sine", sync: false, rate: 5.5 }); v.play = { mono: true, glide: 0.04, voices: 1 }; v.macros = [macro(1, "Gleam", 0.4)]; v.routes = routes("lfo > pitch 0.006", "m_1 > tone 0.4"); }), 4, 0.36), fluoride: ["delay", { time: 0.1875, repeats: 0.45, amount: 0.28 }],
      },
      cables: ["kit > drill > clinic > mixer", "bassA > next > floss > mixer", "bassB > next.b", "wallsA > paint > smile > fan > pump > mixer", "wallsB > paint.b", "kit > pump.key", "tune > gleam > fluoride > mixer"],
      plays: "gleam", knobs: ["smile.m_1", "floss.m_1", "gleam.m_1"], picture: grin(),
      dress: (to, of) => ({
        w: 1160, h: 720, shape: "bite", round: 50, material: "plastic", screws: "none", shell: "#a8e6d3", print: "#0f3f3a", light: "#ff4f9a", key: "#ffffff", glass: "#0a2a2b", ink: "#ff9ccb", face: "wide", seed: 32, wear: 0,
        parts: [
          at("plate", 14, 12, 1132, 18, { style: "field", colour: "#ff9ccb" }),
          at("display", 50, 50, 360, 190, { style: "bezel", screen: { shows: "shader", of: of("screen"), feeds: { smile: "note", place: "step", shine: "beat" } } }),
          at("label", 440, 48, 380, 62, { label: "Disco", size: 62 }), at("label", 440, 110, 420, 62, { label: "Dentist", size: 62, colour: "#ff4f9a" }), at("label", 444, 184, 360, 18, { label: "please rinse between songs", size: 14, face: "mono" }),
          at("switch", 860, 48, 150, 130, { label: "next patient", style: "turn", stops: 2, size: 14, dests: [to("next.blend"), to("paint.blend")] }),
          at("button", 1010, 196, 110, 110, { label: "Drill", style: "round", size: 20, colour: "#ff4f9a", dests: [to("drill.chance", 0, 1), to("floss.m_1", 0.35, 0.9)] }),
          across("knob", 440, 214, 98, 122, 112, [{ label: "Smile", dests: [to("smile.m_1")] }, { label: "Floss", dests: [to("floss.m_1")] }, { label: "Fluoride", dests: [to("fluoride.amount", 0, 0.75), to("fluoride.repeats", 0.2, 0.75)] }, { label: "Pump", dests: [to("pump.push")] }, { label: "Air", dests: [to("clinic.amount", 0, 0.7)] }], { style: "cap", size: 14 }),
          at("sequencer", 50, 258, 360, 200, { style: "soft", tools: drum, lanes: lanes(of("kit")) }), at("sequencer", 440, 356, 680, 48, { style: "soft", tools: line, lanes: lane(of("bassA")) }), at("sequencer", 440, 412, 680, 48, { style: "soft", tools: line, lanes: lane(of("tune")) }),
          at("pads", 50, 480, 360, 200, { style: "glow", play: plays(of("kit"), 5) }), at("keys", 440, 480, 680, 200, { style: "round", play: plays("", 2) }),
        ],
      }),
    }),
  }),
  work("feverdub", "Fever Dub", {
    purpose: "One chord, one bass, and an echo that will not go home.",
    about: "The mixing desk is the instrument. Everything in here is short, so that there is room to throw it.",
    how: "The three round buttons throw the drums, the skank or the horn into the echo for as long as you hold them. Heat is how long an echo lives, and above three quarters it begins to boil. Bass takes the floor away. The pads play the horn, with a hand on Heat.",
    controls: ["Three throws", "Heat", "Tide", "Bass", "One drop and Steppers", "Drum rows", "Bass steps", "Horn pads"],
    tags: ["groovebox", "dub", "echo", "bass"],
    make: () => ({
      key: ["C", "minor"], critter: "snail", level: 0.8,
      nodes: {
        drop: ["drums", { kit: "synth", swing: 0.14, level: 0.8, rows: kit(".... .... x... ....", ".... .... x... ...2", ".... .... .... ....", "x.5. x.5x x.5. x.x5", "...x .... ...x ...."), pitch: [-1, 3, 0, 4, 2] }], step: ["drums", { kit: "synth", swing: 0.14, level: 0.8, rows: kit("x... x... x... x...", ".... ..3. x... ....", "...x .... .... ..x.", "x.5x x.5. x.5x x5x.", ".... ..x. .... ..x."), pitch: [-1, 3, 0, 4, 2] }], dropIn: gate(1), stepIn: gate(0), throwDrums: ["delay", { time: 0.375, repeats: 0.6, amount: 0 }], tin: ["space", { size: 2.2, amount: 0.12 }],
        root: steps("0 . . 0 . . 4 . 2 . . 0 . . 6 .", { bars: 2, force: marked([0, 8], 1, 0.75), holds: held([1, 1], [9, 9]) }),
        floor: tone(voice("Fever Floor", (v) => { v.a.wave = "sine"; Object.assign(v.b, { wave: "triangle", semi: 12 }); Object.assign(v.base, { blend: 0.2, tone: 320, peak: 2, attack: 0.008, decay: 0.3, sustain: 0.7, release: 0.12, level: 0.85 }); v.play.mono = true; v.macros = [macro(1, "Round", 0.4)]; v.routes = routes("m_1 > tone 0.4"); }), 1, 0.75), floorOn: gate(1),
        up: steps(". . 0 . . . 0 . . . 0 . . . 0 .", { poly: chord({ 2: [2, 4], 6: [2, 4], 10: [2, 4], 14: [2, 4] }), force: marked([2, 10], 0.9, 0.6) }),
        skank: tone(voice("Skank", (v) => { Object.assign(v.a, { wave: "square" }); Object.assign(v.b, { wave: "triangle", semi: 12 }); Object.assign(v.base, { blend: 0.4, tone: 1300, peak: 5, attack: 0.002, decay: 0.07, sustain: 0.05, release: 0.05, level: 0.5 }); v.filter.shape = "band"; v.macros = [macro(1, "Tide", 0.4)]; v.routes = routes("m_1 > tone 0.5"); }), 4, 0.5), throwSkank: ["delay", { time: 0.1875, repeats: 0.6, amount: 0.12 }],
        call: steps("4 . 5 4 . . 2 . . . . . . . . .", { bars: 4, holds: held([4, 5], [7, 8]) }),
        horn: tone(voice("Fever Horn", (v) => { Object.assign(v.a, { wave: "drawn", drawn: drawn((t) => (sine(t) * 0.7 + sine(t * 2) * 0.5 + sine(t * 4) * 0.25) / 1.2) }); v.b.wave = "square"; Object.assign(v.base, { blend: 0.15, tone: 1500, peak: 2, sweep: 0.6, fattack: 0.06, fdecay: 0.3, attack: 0.03, decay: 0.2, sustain: 0.7, release: 0.12, level: 0.5 }); Object.assign(v.lfo, { shape: "sine", sync: false, rate: 5 }); v.play = { mono: true, glide: 0.05, voices: 1 }; v.macros = [macro(1, "Breath", 0.4)]; v.routes = routes("lfo > pitch 0.012", "m_1 > tone 0.4"); }), 4, 0.45), throwHorn: ["delay", { time: 0.375, repeats: 0.6, amount: 0.3 }],
      },
      cables: ["drop > dropIn > throwDrums > tin > mixer", "step > stepIn > mixer", "root > floor > floorOn > mixer", "up > skank > throwSkank > mixer", "call > horn > throwHorn > mixer"], plays: "horn", knobs: ["skank.m_1", "floor.m_1", "throwSkank.repeats"], picture: throws(),
      dress: (to, of) => ({
        w: 1140, h: 760, shape: "box", round: 24, material: "wood", sides: "none", screws: "slot", shell: "#1c4a38", print: "#ffde59", light: "#ff3b2f", key: "#f2e6c2", glass: "#04120d", ink: "#1fd1a0", face: "slant", seed: 1973, wear: 0.6,
        parts: [
          at("plate", 16, 12, 1108, 9, { style: "field", colour: "#ff3b2f" }), at("plate", 16, 21, 1108, 9, { style: "field", colour: "#ffde59" }),
          at("label", 44, 48, 440, 70, { label: "Fever Dub", size: 66 }),
          at("display", 700, 40, 396, 250, { style: "bezel", screen: { shows: "shader", of: of("screen"), feeds: { strike: "strike", where: "note", wet: "part/heat" } } }),
          across("button", 44, 146, 118, 144, 134, [{ label: "throw drums", dests: [to("throwDrums.amount", 0, 0.9)] }, { label: "throw skank", dests: [to("throwSkank.amount", 0.12, 1)] }, { label: "throw horn", dests: [to("throwHorn.amount", 0.3, 1)] }], { style: "round", at: "below", size: 15, colour: "#ff3b2f" }),
          at("knob", 460, 116, 200, 180, { name: "heat", label: "Heat", size: 20, style: "metal", dests: [to("throwDrums.repeats", 0.2, 0.98), to("throwSkank.repeats", 0.2, 0.98), to("throwHorn.repeats", 0.2, 0.98)] }),
          at("switch", 44, 312, 220, 80, { label: "one drop / steppers", style: "lever", stops: 2, size: 14, dests: [to("dropIn.keep", 1, 0), to("stepIn.keep")] }),
          across("knob", 290, 306, 84, 106, 98, [{ label: "Tide", dests: [to("skank.m_1")] }, { label: "Round", dests: [to("floor.m_1")] }, { label: "Breath", dests: [to("horn.m_1")] }, { label: "Tin", dests: [to("tin.amount", 0, 0.8)] }], { style: "pointer", size: 14 }), at("button", 700, 312, 180, 80, { label: "bass off", stays: true, style: "lamp", size: 16, dests: [to("floorOn.keep", 1, 0)] }), at("button", 900, 312, 196, 80, { label: "write the horn", act: "write", style: "lamp", size: 16 }),
          at("sequencer", 44, 430, 516, 200, { style: "lamp", tools: drum, lanes: lanes(of("drop")) }), at("sequencer", 580, 430, 516, 200, { style: "lamp", tools: drum, lanes: lanes(of("step")) }),
          at("sequencer", 44, 650, 516, 66, { style: "lamp", tools: line, lanes: lane(of("root")) }), at("pads", 580, 650, 516, 66, { style: "glow", play: plays("", 7) }),
        ],
      }),
    }),
  }),
  work("loworbit", "Low Orbit", {
    purpose: "Fast drums, seen from very far above.",
    about: "A recorded kit cut up and played in a hurry, over a bass made of two waves that never agree. The kit is free for anyone, from the library that Phase already uses.",
    how: "Burn and Coast are the two patterns. Re-entry is a long fader: at the top the kit is whole, at the bottom only a rumble is left. Stutter breaks the bar up while you hold it, Drift pulls the bass out of tune, and Dock mutes the drums so that you can come in again.",
    controls: ["Burn and Coast", "Re-entry", "Drift", "Weight", "Stutter", "Dock", "Drum rows", "Bass steps", "Keys"],
    tags: ["groovebox", "breaks", "fast", "recorded"],
    make: () => ({
      key: ["E", "phrygian"], critter: "jelly", level: 0.8,
      nodes: {
        burn: ["drums", { kit: "acoustic", level: 0.9, rows: kit("x.x. .... ..x. ....", ".... x..3 .3.. x...", ".... .... .... ....", "x.x. x.x. x.x. x.x.", ".... .... ..x. ....") }], coast: ["drums", { kit: "acoustic", level: 0.9, rows: kit("x... .... ..x. .3..", ".... .... x... ..3.", ".... .... .... ....", "x..x ..x. x..x ..x.", ".... ..x. .... ....") }], fast: ["speed", { factor: 2 }], burnIn: gate(1), coastIn: gate(0), dock: gate(1), stutter: ["ratchet", { times: 3, chance: 0 }], entry: ["filter", { shape: "low", cutoff: 12000, bite: 3 }], grit: ["drive", { amount: 0.8, bits: 12, trim: 1 }],
        low: steps("0 . . . . . 0 . 1 . . . . 5 . 4", { bars: 2, holds: held([1, 4], [9, 11]), slide: marked([8, 15]) }),
        reese: tone(voice("Low Orbit", (v) => { v.a.wave = "sawtooth"; Object.assign(v.b, { wave: "sawtooth", cents: 22 }); Object.assign(v.base, { blend: 0.5, tone: 420, peak: 3, attack: 0.01, decay: 0.3, sustain: 0.9, release: 0.12, level: 0.55, sway: 2 }); Object.assign(v.lfo, { shape: "sine", sync: true, every: 1 }); v.play = { mono: true, glide: 0.1, voices: 1 }; v.macros = [macro(1, "Drift", 0.3), macro(2, "Weight", 0.4)]; v.routes = routes("lfo > tone 0.2", "m_1 > sway 0.5", "m_2 > tone 0.5"); }), 1, 0.8),
        signal: steps("7 . . 8 . . . 4 . . . . 5 . . .", { bars: 4, chance: marked([7, 12], 0.6, 1) }),
        beacon: tone(voice("Beacon", (v) => { v.a.wave = "sine"; Object.assign(v.b, { wave: "sine", semi: 24 }); Object.assign(v.base, { blend: 0.2, metal: 0.8, tone: 5000, attack: 0.01, decay: 0.5, sustain: 0.1, release: 0.8, level: 0.4 }); v.macros = [macro(1, "Beacon", 0.4)]; v.routes = routes("m_1 > metal 0.4"); }), 4, 0.36), far: ["delay", { time: 0.375, repeats: 0.6, amount: 0.45 }], void: ["space", { size: 9, amount: 0.5 }],
      },
      cables: ["burn > fast > burnIn > dock > stutter > entry > grit > mixer", "coast > coastIn > mixer", "low > reese > mixer", "signal > beacon > far > void > mixer"], plays: "beacon", knobs: ["reese.m_1", "reese.m_2", "entry.cutoff"], picture: orbiting(),
      dress: (to, of) => ({
        w: 1280, h: 640, shape: "wedge", round: 60, material: "glass", screws: "none", shell: "#0c1424", print: "#dfe9ff", light: "#5fd0ff", key: "#e8eefc", glass: "#01030a", ink: "#5fd0ff", face: "mono", seed: 408, wear: 0,
        parts: [
          at("display", 40, 36, 620, 220, { style: "flush", screen: { shows: "shader", of: of("screen"), feeds: { lap: "bar", night: "level", kick: "on" } } }),
          at("label", 690, 32, 420, 60, { label: "LOW ORBIT", size: 54, face: "capitals" }), at("label", 692, 92, 360, 18, { label: "408 km / 92 min / 15.5 per day", size: 14 }),
          at("fader", 1150, 40, 80, 290, { label: "re-entry", size: 13, style: "block", dests: [to("entry.cutoff", 0.1, 1), to("entry.bite", 0.5, 0.1)] }),
          at("switch", 690, 128, 200, 72, { label: "burn / coast", style: "slide", stops: 2, size: 13, dests: [to("burnIn.keep", 1, 0), to("coastIn.keep")] }),
          across("knob", 910, 122, 96, 118, 110, [{ label: "drift", dests: [to("reese.m_1")] }, { label: "weight", dests: [to("reese.m_2")] }], { style: "ring", size: 14 }),
          across("button", 690, 216, 98, 66, 106, [{ label: "stutter", dests: [to("stutter.chance", 0, 1)] }, { label: "dock", stays: true, dests: [to("dock.keep", 1, 0)] }], { style: "lamp", size: 14 }), across("knob", 910, 244, 96, 96, 110, [{ label: "beacon", dests: [to("beacon.m_1")] }, { label: "void", dests: [to("void.amount", 0, 0.9), to("far.repeats", 0.2, 0.85)] }], { style: "ring", size: 14 }),
          at("sequencer", 40, 276, 620, 180, { style: "lamp", tools: drum, lanes: [0, 1, 3, 4].map((row) => ({ node: of("burn"), row })) }), at("sequencer", 690, 366, 540, 90, { style: "lamp", tools: line, lanes: [...lane(of("low")), ...lane(of("signal"))] }),
          at("pads", 40, 476, 620, 128, { style: "glow", play: plays(of("burn"), 5) }), at("keys", 690, 476, 540, 128, { style: "flat", play: plays("", 2) }),
        ],
      }),
    }),
  }),
];
