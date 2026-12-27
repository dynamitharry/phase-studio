// D1. Twelve small machines. Each has a case, a screen and a sound that no other has.
import { across, at, chord, drawn, held, kit, lane, lanes, machine, macro, marked, plays, routes, sine, steps, tone, voice } from "../kit.mjs";
import { comb, fish, horizon, moths, ribs, thorns, windows } from "./screens.mjs";

const line = ["step", "note", "force", "length"];
/** A pipe drawn by hand: which partials, and how strong. */
const pipes = (...of) => drawn((t) => (of.reduce((s, [n, a]) => s + a * sine(t * n), 0) / of.reduce((s, [, a]) => s + a, 0)) * 1.4);
const work = (id, name, { make, ...more }) => ({ uid: "official-" + id, kind: "portable", group: "D1", name, version: "1.0", ...more, make: () => machine({ id, name, ...make() }) });

export default [
  work("peat", "Peat", {
    purpose: "Bass lines that wade. Every slide leaves a print.",
    about: "A bass machine dug out of a bog. One heavy voice, a filter that chews, and accents that open its mouth.",
    how: "Press Play and draw in the row of steps. Hold a step and drag to choose its note. Depth opens the filter, Chew makes it bite, and Rust pushes it until it breaks. Sink takes everything down into the ground for as long as you hold it.",
    controls: ["Depth", "Chew", "Rust", "Wade", "Echo", "Sink", "Sixteen steps", "Keys"],
    tags: ["bass", "mono", "acid", "dark"],
    make: () => ({
      key: ["E", "minor"], critter: "snail",
      nodes: {
        line: steps("0 . 0 7 . 0 . 3 0 . a . 7 . 1 .", { slide: marked([3, 7, 12]), force: marked([0, 3, 10], 1, 0.55) }),
        bog: tone(voice("Peat", (v) => {
          v.a.wave = "sawtooth"; Object.assign(v.b, { wave: "square", semi: -12, cents: -7 });
          Object.assign(v.base, { blend: 0.42, tone: 320, peak: 13, sweep: 2.6, fdecay: 0.24, fsustain: 0.08, attack: 0.003, decay: 0.3, sustain: 0.6, release: 0.12 });
          v.filter.steep = true; v.play = { mono: true, glide: 0.09, voices: 1 };
          v.macros = [macro(1, "Depth", 0.4), macro(2, "Chew", 0.5)];
          v.routes = routes("m_1 > tone 0.7", "m_2 > peak 0.5", "m_2 > sweep 0.3", "velocity > tone 0.25");
        }), 2, 0.6),
        rust: ["drive", { amount: 1.1, bits: 16, trim: 0.5 }],
        echo: ["delay", { time: 3 / 16, repeats: 0.4, amount: 0.12 }],
      },
      cables: ["line > bog > rust > echo > mixer"], knobs: ["bog.m_1", "bog.m_2", "rust.amount"],
      dress: (to, of) => ({
        w: 1040, h: 430, shape: "cut", round: 34, material: "metal", sides: "wood", screws: "hex", shell: "#3b3a2c", print: "#e9dfb8", light: "#ff7a1a", key: "#cbbf94", glass: "#1b1206", ink: "#ffa23e", face: "wide", seed: 311, wear: 0.8,
        parts: [
          at("label", 60, 26, 300, 82, { label: "PEAT", size: 82 }), at("label", 66, 112, 300, 18, { label: "bog bass, one voice", size: 13, face: "mono" }),
          at("display", 60, 138, 268, 70, { style: "flush", screen: { shows: "wave" } }),
          at("plate", 372, 24, 610, 190, { style: "sunk", colour: "#22211a" }),
          at("knob", 392, 36, 142, 168, { label: "Depth", size: 17, style: "metal", dests: [to("bog.m_1")] }),
          across("knob", 552, 58, 92, 124, 104, [{ label: "Chew", dests: [to("bog.m_2")] }, { label: "Rust", colour: "#ff7a1a", dests: [to("rust.amount", 0, 0.9)] }, { label: "Wade", dests: [to("echo.repeats", 0, 0.85)] }, { label: "Echo", dests: [to("echo.amount", 0, 0.6)] }], { style: "pointer", size: 14 }),
          at("sequencer", 60, 232, 922, 74, { style: "lamp", tools: [...line, "chance", "time"], lanes: lane(of("line")) }),
          at("keys", 60, 322, 700, 84, { style: "flat", play: plays("", 2) }),
          at("button", 780, 322, 92, 84, { label: "Sink", style: "lamp", size: 16, dests: [to("bog.m_1", 0.4, 0), to("echo.amount", 0.12, 0.75)] }),
          at("button", 890, 322, 92, 84, { label: "write", style: "soft", act: "write", size: 14 }),
        ],
      }),
    }),
  }),
  work("matchbox", "Matchbox", {
    purpose: "Five dry sticks to strike with your fingers.",
    about: "A drum box the size of a pocket, printed in two colours on thin card. Everything it says is short.",
    how: "Tap the five tiles, or press Play and paint in the five rows. Snap lets only the edge of the sound through, Dry shrinks the room, and Crumb breaks the card into fewer and fewer pieces. Hold Strike for a cloud of repeats.",
    controls: ["Snap", "Dry", "Crumb", "Strike", "Five tiles", "Five rows of steps"],
    tags: ["drums", "pocket", "dry", "lo-fi"],
    make: () => ({
      key: ["C", "minor"], critter: "moth",
      nodes: {
        kit: ["drums", { kit: "synth", swing: 0.18, level: 0.85, rows: kit("x..5 ..x. x... .3..", ".... x..2 .... x...", ".... .... ...x ..6.", "x.5. x.5x .5x. x.55", "..x. .... ..x. ...4"), pitch: [5, 7, 4, 3, 2] }],
        snap: ["filter", { shape: "high", cutoff: 90, bite: 3 }],
        card: ["drive", { amount: 0.6, bits: 9, trim: 0.7 }],
        box: ["space", { size: 0.6, amount: 0.16 }],
        strike: ["delay", { time: 0.0625, repeats: 0.3, amount: 0 }],
      },
      cables: ["kit > snap > card > box > strike > mixer"], knobs: ["snap.cutoff", "card.bits"],
      dress: (to, of) => ({
        w: 470, h: 780, shape: "box", round: 6, material: "plastic", screws: "none", shell: "#e8dcc0", print: "#16337a", light: "#e2231a", key: "#fff8e6", glass: "#16337a", ink: "#ffe9c4", face: "capitals", seed: 64, wear: 0.55,
        parts: [
          at("plate", 8, 8, 454, 160, { style: "field", colour: "#e2231a" }), at("plate", 8, 168, 454, 10, { style: "field", colour: "#16337a" }),
          at("label", 30, 26, 300, 66, { label: "Match", size: 62, face: "wide", colour: "#fff4dc" }), at("label", 30, 88, 300, 66, { label: "box", size: 62, face: "wide", colour: "#fff4dc" }),
          at("display", 336, 32, 104, 104, { style: "round", screen: { shows: "little" } }),
          at("label", 30, 194, 410, 18, { label: "50 sticks. Keep dry.", size: 13 }),
          at("sequencer", 30, 222, 410, 204, { style: "flat", lanes: lanes(of("kit")), tools: ["step", "force", "ratchet", "chance"] }),
          [["Snap", "snap.cutoff", 0, 0.7], ["Dry", "box.amount", 0.7, 0], ["Crumb", "card.bits", 1, 0.15]].map(([label, to_, a, b], i) => [at("fader", 30, 446 + i * 46, 280, 34, { label, at: "none", style: "block", dests: [to(to_, a, b)] }), at("label", 326, 454 + i * 46, 114, 20, { label, size: 16 })]),
          at("pads", 30, 594, 300, 152, { style: "tile", play: plays(of("kit"), 5) }),
          at("button", 344, 594, 96, 152, { label: "Strike", style: "soft", colour: "#e2231a", size: 17, dests: [to("strike.amount", 0, 0.9), to("strike.repeats", 0.2, 0.9)] }),
        ],
      }),
    }),
  }),
  work("lantern", "Lantern Fish", {
    purpose: "Slow chords for the bottom of the sea.",
    about: "Something that carries its own light. Broad, soft chords that take a second to arrive, and a round window where the animal swims towards what you play.",
    how: "Hold two or three keys and wait. Tide decides how slowly a chord opens, Gleam lets the top through, and Current makes it drift out of tune. High notes lift the fish in the window and low ones let it sink. Hold keeps the chord while you let go.",
    controls: ["Tide", "Gleam", "Current", "Abyss", "Hold", "Octaves", "Keys"],
    tags: ["pad", "chords", "slow", "ambient"],
    make: () => ({
      key: ["F#", "minor"], critter: "jelly",
      nodes: {
        line: steps("0 . . . . . . . 5 . . . . . . .", { bars: 4, holds: held([1, 6], [9, 15]), poly: chord({ 0: [2, 4], 8: [7, 9] }) }),
        sea: tone(voice("Lantern", (v) => {
          v.a.wave = "supersaw"; Object.assign(v.b, { wave: "triangle", semi: 12, cents: 6 });
          Object.assign(v.base, { blend: 0.35, tone: 700, peak: 3, sweep: 1.4, fattack: 0.9, fdecay: 2, fsustain: 0.5, frelease: 1.4, attack: 0.3, decay: 1, sustain: 0.8, release: 1.6, level: 0.5 });
          Object.assign(v.lfo, { shape: "sine", sync: false, rate: 0.23 });
          v.macros = [macro(1, "Tide", 0.3), macro(2, "Gleam", 0.45), macro(3, "Current", 0.25)];
          v.routes = routes("m_1 > attack 0.5", "m_1 > release 0.4", "m_2 > tone 0.6", "m_3 > sway 0.5", "lfo > tone 0.12");
        }), 3, 0.75),
        fan: ["chorus", { drift: 0.4, rate: 0.35, amount: 0.7 }],
        abyss: ["space", { size: 7, amount: 0.45 }],
      },
      cables: ["line > sea > fan > abyss > mixer"], knobs: ["sea.m_1", "sea.m_2", "sea.m_3", "abyss.amount"],
      picture: fish(),
      dress: (to, of) => ({
        w: 820, h: 800, shape: "arch", round: 140, material: "glass", screws: "none", shell: "#071a2b", print: "#9fe4f2", light: "#ffd27a", key: "#cdeff2", glass: "#02080f", ink: "#57d5ff", face: "slant", seed: 902, wear: 0,
        parts: [
          at("display", 230, 46, 360, 360, { style: "round", screen: { shows: "shader", of: of("screen"), feeds: { depth: "note", awake: "held", flick: "strike" } } }),
          at("knob", 76, 190, 118, 142, { label: "Tide", size: 18, style: "ring", dests: [to("sea.m_1")] }), at("knob", 628, 190, 118, 142, { label: "Gleam", size: 18, style: "ring", dests: [to("sea.m_2")] }),
          at("knob", 120, 352, 96, 118, { label: "Current", size: 16, style: "ring", dests: [to("sea.m_3"), to("fan.amount", 0.2, 1)] }), at("knob", 606, 352, 96, 118, { label: "Abyss", size: 16, style: "ring", dests: [to("abyss.amount", 0, 0.85)] }),
          at("label", 212, 428, 410, 50, { label: "Lantern Fish", size: 44 }),
          across("button", 226, 500, 84, 40, 96, [{ act: "hold", label: "hold" }, { act: "down", label: "lower" }, { act: "up", label: "higher" }, { act: "write", label: "write" }], { size: 13 }),
          at("keys", 60, 566, 700, 190, { style: "round", play: plays("", 2) }),
        ],
      }),
    }),
  }),
  work("tooth", "Milk Tooth", {
    purpose: "A lead that bites and then grins about it.",
    about: "Pink gum, white keys and one bad habit: it closes its jaw on every note. Hard sync by hand, more or less, with a filter in the middle of the mouth.",
    how: "Play one note at a time, and slide into the next by holding the first. Jaw moves the filter, Gum softens the start, Nerve makes it tremble. Bite is a switch with three places: milk, molar and wisdom.",
    controls: ["Jaw", "Gum", "Nerve", "Bite", "Drill", "Keys", "Steps in a ring"],
    tags: ["lead", "distortion", "mono", "loud"],
    make: () => ({
      key: ["A", "minor pentatonic"], critter: "crab",
      nodes: {
        line: steps("5 . 5 7 . 9 . 7 5 . 4 . 2 4 . .", { slide: marked([3, 7]), roll: marked([12], 3, 1), force: marked([0, 5, 8], 1, 0.7) }),
        bite: tone(voice("Milk Tooth", (v) => {
          Object.assign(v.a, { wave: "drawn", drawn: drawn((t) => (t < 0.62 ? sine(t * 2.7) : -0.7 + t * 0.4)) }); Object.assign(v.b, { wave: "sawtooth", semi: 7, cents: 3 });
          Object.assign(v.base, { blend: 0.3, tone: 1100, peak: 11, sweep: 1.7, fattack: 0.01, fdecay: 0.18, fsustain: 0.3, attack: 0.004, decay: 0.2, sustain: 0.7, release: 0.1, level: 0.7 });
          v.play = { mono: true, glide: 0.06, voices: 1 }; Object.assign(v.lfo, { shape: "tri", sync: false, rate: 6.2 });
          v.macros = [macro(1, "Jaw", 0.5), macro(2, "Gum", 0.1), macro(3, "Nerve", 0)];
          v.routes = routes("m_1 > tone 0.6", "m_2 > attack 0.4", "m_2 > fattack 0.4", "m_3 > peak 0.3", "lfo > tone 0.08", "velocity > sweep 0.2");
        }), 3, 0.8),
        jaw: ["drive", { amount: 1.6, bits: 12, trim: 0.7 }],
        drill: ["tremolo", { times: 16, depth: 0, shape: "square" }],
        mouth: ["space", { size: 1.2, amount: 0.18 }],
      },
      cables: ["line > bite > jaw > drill > mouth > mixer"], knobs: ["bite.m_1", "bite.m_2", "bite.m_3", "jaw.amount"],
      dress: (to, of) => ({
        w: 760, h: 640, shape: "bite", round: 50, material: "plastic", screws: "none", shell: "#ff8fa8", print: "#7a0f2b", light: "#fff3d0", key: "#fffdf4", glass: "#7a0f2b", ink: "#ffd9df", face: "wide", seed: 32, wear: 0.05,
        parts: [
          at("label", 48, 36, 380, 60, { label: "milk", size: 66 }), at("label", 48, 100, 380, 64, { label: "tooth", size: 66 }),
          at("sequencer", 420, 40, 290, 300, { form: "ring", style: "soft", tools: [...line, "ratchet"], lanes: lane(of("line")) }),
          across("knob", 48, 186, 104, 128, 120, [{ label: "Jaw", dests: [to("bite.m_1")] }, { label: "Gum", dests: [to("bite.m_2")] }, { label: "Nerve", dests: [to("bite.m_3")], colour: "#7a0f2b" }], { style: "cap", size: 17 }),
          at("switch", 48, 338, 200, 62, { label: "Bite", style: "slide", stops: 3, size: 14, dests: [to("jaw.amount", 0.15, 1), to("jaw.bits", 1, 0.3)] }),
          at("button", 268, 338, 132, 62, { label: "Drill", style: "soft", colour: "#7a0f2b", size: 18, dests: [to("drill.depth", 0, 1), to("bite.m_1", 0.5, 0.9)] }),
          at("display", 420, 356, 290, 44, { style: "flush", screen: { shows: "level" } }),
          at("keys", 48, 424, 662, 176, { style: "round", play: plays("", 2) }),
        ],
      }),
    }),
  }),
  work("ribcage", "Ribcage Organ", {
    purpose: "A church for very small animals.",
    about: "Three hand-drawn pipes blown by one pair of lungs. It breathes in between the chords, and the bones on the screen are the partials you hear.",
    how: "Play with both hands on two rows of keys. The three drawbars mix the pipes: Flute, Reed and Twelfth. Lungs makes the wind uneven, Crypt opens the door to the room behind. Press Tremor to start the old fan.",
    controls: ["Flute", "Reed", "Twelfth", "Lungs", "Crypt", "Tremor", "Two rows of keys"],
    tags: ["organ", "chords", "additive", "wood"],
    make: () => ({
      key: ["G", "dorian"], critter: "ghost",
      nodes: {
        line: steps("0 . . 4 . . 2 . 1 . . 4 . . 3 .", { bars: 2, holds: held([1, 2], [4, 5], [7, 7], [9, 10], [12, 13], [15, 15]), poly: chord({ 0: [2, 7], 3: [6, 8], 6: [4, 9], 8: [3, 8], 11: [6, 8], 14: [5, 7] }) }),
        pipes: tone(voice("Ribcage", (v) => {
          Object.assign(v.a, { wave: "drawn", drawn: pipes([1, 1], [2, 0.5], [4, 0.24], [8, 0.12]) }); Object.assign(v.b, { wave: "drawn", drawn: pipes([1, 0.6], [3, 1], [5, 0.6], [7, 0.45], [9, 0.3]) });
          Object.assign(v.base, { blend: 0.25, tone: 2600, peak: 0, attack: 0.03, decay: 0.1, sustain: 0.95, release: 0.09, level: 0.42, sway: 0.5 });
          Object.assign(v.lfo, { shape: "sine", sync: false, rate: 0.6 });
          v.macros = [macro(1, "Reed", 0.3), macro(2, "Lungs", 0.25), macro(3, "Bright", 0.5)];
          v.routes = routes("m_1 > blend 0.75", "m_2 > sway 0.35", "m_3 > tone 0.5", "lfo > level 0.12");
        }), 4, 0.42),
        twelfth: ["synth", { wave: "sine", octave: 5, attack: 0.05, decay: 0.2, sustain: 0.8, release: 0.1, level: 0.12 }],
        fan: ["tremolo", { times: 24, depth: 0, shape: "sine" }], fan2: ["tremolo", { times: 24, depth: 0, shape: "sine" }],
        crypt: ["space", { size: 5, amount: 0.35 }], crypt2: ["space", { size: 5, amount: 0.35 }],
      },
      cables: ["line > pipes > fan > crypt > mixer", "line > twelfth > fan2 > crypt2 > mixer"], plays: "pipes", knobs: ["pipes.m_1", "pipes.m_2", "pipes.m_3", "twelfth.level"],
      picture: ribs(),
      dress: (to, of) => ({
        w: 980, h: 760, shape: "arch", round: 120, material: "wood", sides: "none", screws: "slot", shell: "#7d3f22", print: "#f7e3bd", light: "#ffcf70", key: "#fff6e0", glass: "#160a05", ink: "#ffb36b", face: "capitals", seed: 1605, wear: 0.4,
        parts: [
          at("display", 320, 40, 340, 250, { style: "bezel", screen: { shows: "shader", of: of("screen"), feeds: { breath: "level", lean: "note", bone: "strike" } } }),
          at("label", 330, 306, 320, 46, { label: "Ribcage", size: 46, face: "slant", colour: "#ffcf70" }), at("label", 376, 352, 240, 18, { label: "organ no. 3", size: 13 }),
          across("fader", 96, 150, 56, 218, 70, [{ label: "Flute", dests: [to("pipes.level", 0, 0.8)] }, { label: "Reed", dests: [to("pipes.m_1")] }, { label: "12th", dests: [to("twelfth.level", 0, 0.45)] }], { style: "slim", size: 13 }),
          at("knob", 688, 140, 92, 118, { label: "Lungs", size: 14, style: "pointer", dests: [to("pipes.m_2")] }), at("knob", 794, 140, 92, 118, { label: "Crypt", size: 14, style: "pointer", dests: [to("crypt.amount", 0, 0.8), to("crypt2.amount", 0, 0.8)] }),
          at("button", 688, 278, 92, 78, { label: "Tremor", style: "lamp", stays: true, size: 13, dests: [to("fan.depth", 0, 0.8), to("fan2.depth", 0, 0.8)] }), at("knob", 794, 266, 92, 106, { label: "Bright", size: 14, style: "pointer", dests: [to("pipes.m_3")] }),
          at("plate", 60, 392, 860, 324, { style: "sunk", colour: "#3a1b0d" }),
          at("keys", 120, 408, 740, 136, { style: "piano", play: plays("", 2, 1, { octave: 1 }) }), at("keys", 80, 560, 820, 142, { style: "piano", play: plays("", 2) }),
        ],
      }),
    }),
  }),
  work("ferro", "Ferro", {
    purpose: "Struck metal that remembers being liquid.",
    about: "Two sines ring each other until they turn into bells, plates and pipes. On the screen a drop of black oil grows thorns, one for every pitch you hear.",
    how: "Play the glowing pads. Alloy moves from glass to scrap iron, Ring decides how long it sounds, and Pull drops the pitch as it dies. The square holds sixteen steps, and each can roll.",
    controls: ["Alloy", "Ring", "Pull", "Hall", "Sixteen pads", "Sixteen steps in a square"],
    tags: ["bells", "metal", "percussion", "fm"],
    make: () => ({
      key: ["B", "phrygian"], critter: "crab",
      nodes: {
        line: steps("0 . 4 . . 7 . 1 . 0 . 8 . 4 . 5", { chance: marked([7, 11, 15], 0.5, 1), roll: marked([5], 2, 1), force: marked([0, 5, 9], 1, 0.6) }),
        iron: tone(voice("Ferro", (v) => {
          v.a.wave = "sine"; Object.assign(v.b, { wave: "sine", semi: 19, cents: -31 });
          Object.assign(v.base, { blend: 0.4, metal: 2.6, tone: 6000, peak: 0, attack: 0.001, decay: 0.7, sustain: 0, release: 0.7, level: 0.55, sway: 0 });
          v.macros = [macro(1, "Alloy", 0.35), macro(2, "Ring", 0.4), macro(3, "Pull", 0)];
          v.routes = routes("m_1 > metal 0.6", "m_1 > blend 0.3", "m_2 > decay 0.5", "m_2 > release 0.4", "velocity > metal 0.2", "m_3 > tone -0.5");
        }), 4, 0.5),
        pull: ["bend", { from: 0, time: 0.25, wobble: 0, rate: 5 }],
        hall: ["space", { size: 3.4, amount: 0.3 }],
      },
      cables: ["line > iron > pull > hall > mixer"], knobs: ["iron.m_1", "iron.m_2", "iron.m_3"],
      picture: thorns(),
      dress: (to, of) => ({
        w: 880, h: 620, shape: "box", round: 22, material: "metal", sides: "none", screws: "hex", shell: "#c3c8ce", print: "#0e1116", light: "#7f9dff", key: "#14171c", glass: "#000000", ink: "#dfe8ff", face: "narrow", seed: 26, wear: 0.3,
        parts: [
          at("display", 40, 40, 380, 380, { style: "round", screen: { shows: "shader", of: of("screen"), feeds: { pull: "level", where: "note", oil: "bar" } } }),
          at("label", 44, 452, 380, 100, { label: "FERRO", size: 128 }), at("label", 48, 566, 370, 16, { label: "26 / 55.845 / magnetic", size: 14, face: "mono" }),
          across("knob", 456, 40, 88, 116, 98, [{ label: "ALLOY", dests: [to("iron.m_1")] }, { label: "RING", dests: [to("iron.m_2")] }, { label: "PULL", dests: [to("pull.from", 0.5, 1), to("iron.m_3", 0, 0.5)] }, { label: "HALL", dests: [to("hall.amount", 0, 0.8)] }], { style: "metal", size: 17 }),
          at("sequencer", 456, 176, 180, 180, { form: "grid", cols: 4, style: "lamp", tools: [...line, "chance", "ratchet"], lanes: lane(of("line")) }),
          at("display", 654, 176, 186, 86, { style: "flush", screen: { shows: "notes" } }),
          across("button", 654, 280, 86, 76, 100, [{ act: "write", label: "WRITE" }, { act: "silence", label: "DAMP" }], { style: "soft", size: 17 }),
          at("pads", 456, 376, 384, 204, { style: "glow", play: plays("", 4, 4) }),
        ],
      }),
    }),
  }),
  work("nightbus", "Night Bus", {
    purpose: "Chords for the last seat on the upper deck.",
    about: "An electric piano with worn hammers and a fan behind the seat. The street goes by outside the windows in time with the bar.",
    how: "Press Play and let the bus go. Each step holds a chord: hold one and drag to change its note. Rain dulls the top, Heater adds wobble, Miles sends it further away. The four pads are the stops, chords that always fit.",
    controls: ["Rain", "Heater", "Miles", "Stop button", "Four chord pads", "Keys", "Steps"],
    tags: ["electric piano", "chords", "lo-fi", "night"],
    make: () => ({
      key: ["D#", "dorian"], critter: "ghost",
      nodes: {
        line: steps("0 . . . . 3 . . 4 . . . . 2 . 1", { bars: 2, holds: held([1, 3], [6, 7], [9, 11]), poly: chord({ 0: [2, 4, 6], 5: [5, 7, 9], 8: [6, 8, 10], 13: [4, 6], 15: [3, 5] }), force: marked([0, 8], 0.9, 0.6) }),
        keys: tone(voice("Night Bus", (v) => {
          v.a.wave = "sine"; Object.assign(v.b, { wave: "triangle", semi: 24, cents: 5 });
          Object.assign(v.base, { blend: 0.14, metal: 0.9, tone: 2400, peak: 1, sweep: 1, fdecay: 0.3, attack: 0.003, decay: 1.1, sustain: 0.25, release: 0.35, level: 0.5, sway: 1 });
          Object.assign(v.lfo, { shape: "sine", sync: false, rate: 4.1 });
          v.macros = [macro(1, "Rain", 0.3), macro(2, "Heater", 0.35)];
          v.routes = routes("m_1 > tone -0.4", "m_2 > sway 0.5", "lfo > level 0.12", "velocity > metal 0.3");
        }), 4, 0.75),
        tape: ["drive", { amount: 0.5, bits: 11, trim: 0.7 }],
        seat: ["chorus", { drift: 0.3, rate: 0.8, amount: 0.5 }],
        miles: ["delay", { time: 0.375, repeats: 0.35, amount: 0.2 }],
        room: ["space", { size: 2.4, amount: 0.2 }],
      },
      cables: ["line > keys > tape > seat > miles > room > mixer"], knobs: ["keys.m_1", "keys.m_2", "miles.amount"],
      picture: windows(),
      dress: (to, of) => ({
        w: 1320, h: 470, shape: "box", round: 54, material: "plastic", sides: "rubber", screws: "cross", shell: "#f3b81f", print: "#131a3a", light: "#ff4b2b", key: "#f6f1df", glass: "#0a0f24", ink: "#ffcf5a", face: "narrow", seed: 73, wear: 0.45,
        parts: [
          at("plate", 30, 214, 1260, 22, { style: "field", colour: "#131a3a" }), at("plate", 30, 242, 1260, 6, { style: "field", colour: "#fff4d0" }),
          at("display", 56, 32, 560, 166, { style: "bezel", screen: { shows: "shader", of: of("screen"), feeds: { road: "bar", inside: "level", who: "note" } } }),
          at("label", 644, 30, 220, 84, { label: "73 NIGHT", size: 62, colour: "#131a3a" }), at("label", 646, 104, 300, 30, { label: "to the end of the line", size: 21 }),
          at("sequencer", 644, 142, 300, 56, { style: "lamp", tools: line, lanes: lane(of("line")) }),
          across("knob", 966, 34, 98, 146, 106, [{ label: "RAIN", dests: [to("keys.m_1")] }, { label: "HEATER", dests: [to("keys.m_2"), to("seat.amount", 0.1, 1)] }, { label: "MILES", dests: [to("miles.amount", 0, 0.7), to("room.amount", 0.05, 0.7)] }], { style: "pointer", size: 19 }),
          at("keys", 56, 268, 820, 170, { style: "piano", play: plays("", 2) }),
          at("pads", 900, 268, 270, 170, { style: "rubber", play: plays("", 2, 2, { steps: [0, 2, 4, 6] }) }),
          at("button", 1190, 288, 92, 118, { label: "STOP", at: "below", style: "round", colour: "#ff4b2b", size: 20, dests: [to("keys.m_1", 0.3, 1), to("miles.repeats", 0.35, 0.95), to("miles.amount", 0.2, 0.9)] }),
        ],
      }),
    }),
  }),
  work("wasps", "Wasp Hotel", {
    purpose: "Arpeggios with a sting in them.",
    about: "Six rooms, eleven guests, and nobody sleeps. Hold a chord and the wasps fly it, one note after the other.",
    how: "Hold two or more keys, or press Play. Anger opens the filter, Swarm makes one wasp many, and Wing lets every note hang longer. Attic lets in a second flight an octave above, and Nest turns the whole nest faster. Smoke calms them for as long as you hold it.",
    controls: ["Anger", "Swarm", "Wing", "Attic", "Nest", "Smoke", "Hold", "Keys"],
    tags: ["arpeggio", "buzz", "fast", "synth"],
    make: () => ({
      key: ["C#", "harmonic minor"], critter: "moth",
      nodes: {
        line: steps("0 . . . 5 . . . 3 . . . 4 . 6 .", { bars: 2, holds: held([1, 3], [5, 7], [9, 11], [13, 13], [15, 15]), poly: chord({ 0: [2, 4], 4: [7, 9], 8: [5, 7], 12: [6, 8], 14: [8, 10] }) }),
        flight: ["arp", { length: 8, rate: 4, octaves: 2, gate: 0.55, swing: 0.08, order: [0, 2, 1, 3, 2, 4, 1, 5, 0, 2, 1, 3, 2, 4, 1, 5], force: [1, 0.5, 0.8, 0.5, 0.95, 0.5, 0.7, 0.4, 1, 0.5, 0.8, 0.5, 0.95, 0.5, 0.7, 0.4] }],
        wasp: tone(voice("Wasp Hotel", (v) => {
          Object.assign(v.a, { wave: "drawn", drawn: drawn((t) => (t < 0.18 ? 0.9 : t < 0.5 ? -0.15 : t < 0.6 ? 0.6 : -0.6)) }); Object.assign(v.b, { wave: "sawtooth", semi: 0, cents: 14 });
          Object.assign(v.base, { blend: 0.5, tone: 900, peak: 9, sweep: 1.8, fdecay: 0.12, attack: 0.002, decay: 0.14, sustain: 0.35, release: 0.09, level: 0.42 });
          v.macros = [macro(1, "Anger", 0.4), macro(2, "Swarm", 0.3), macro(3, "Wing", 0.25)];
          v.routes = routes("m_3 > decay 0.4", "m_3 > release 0.35", "m_1 > tone 0.7", "m_1 > peak 0.3", "m_2 > sway 0.6", "m_2 > release 0.2", "velocity > tone 0.25");
        }), 3, 0.75),
        attic: ["synth", { wave: "square", octave: 4, attack: 0.002, decay: 0.08, sustain: 0.1, release: 0.05, level: 0 }],
        nest: ["phaser", { rate: 0.3, centre: 1400, depth: 0.55 }],
        hall: ["delay", { time: 0.1875, repeats: 0.45, amount: 0.22 }],
      },
      cables: ["line > flight > wasp > nest > hall > mixer", "flight > attic > mixer"], plays: "wasp", knobs: ["wasp.m_1", "wasp.m_2", "wasp.m_3"],
      picture: comb(),
      dress: (to, of) => ({
        w: 780, h: 700, shape: "cut", round: 110, material: "plastic", screws: "rivet", shell: "#17130a", print: "#ffcb05", light: "#ff7b00", key: "#ffcb05", glass: "#120c00", ink: "#ffcb05", face: "narrow", seed: 611, wear: 0.15,
        parts: [
          at("plate", 110, 26, 560, 26, { style: "stripes", colour: "#ffcb05" }), at("plate", 110, 648, 560, 26, { style: "stripes", colour: "#ffcb05" }),
          at("label", 118, 66, 330, 74, { label: "WASP", size: 104 }), at("label", 118, 158, 330, 74, { label: "HOTEL", size: 104 }),
          at("display", 440, 72, 268, 268, { style: "round", screen: { shows: "shader", of: of("screen"), feeds: { place: "step", sting: "on", buzz: "level" } } }),
          at("label", 68, 262, 360, 20, { label: "6 rooms. 11 guests. No rest.", size: 19 }),
          at("knob", 60, 300, 108, 134, { label: "ANGER", size: 20, style: "cap", dests: [to("wasp.m_1")] }), at("knob", 182, 300, 108, 134, { label: "SWARM", size: 20, style: "cap", dests: [to("wasp.m_2"), to("nest.depth", 0.1, 1)] }), at("knob", 304, 300, 108, 134, { label: "WING", size: 20, style: "cap", dests: [to("wasp.m_3")] }),
          at("switch", 440, 360, 126, 74, { label: "ATTIC", style: "turn", stops: 3, size: 15, dests: [to("attic.level", 0, 0.3)] }), at("switch", 580, 360, 128, 74, { label: "NEST", style: "turn", stops: 4, size: 15, dests: [to("nest.rate", 0, 0.55)] }),
          at("keys", 60, 462, 520, 166, { style: "flat", play: plays("", 1) }),
          at("button", 600, 462, 120, 78, { label: "SMOKE", style: "soft", size: 20, dests: [to("wasp.m_1", 0.4, 0), to("wasp.m_3", 0.25, 0.9), to("hall.amount", 0.22, 0.7)] }), at("button", 600, 552, 120, 76, { label: "HOLD", act: "hold", style: "lamp", size: 17 }),
        ],
      }),
    }),
  }),
  work("saltline", "Salt Line", {
    purpose: "Weather you can play with one finger.",
    about: "No keys and no melody. Noise, a low hum and a line of horizon. It is meant to be left on while you do something else.",
    how: "Press the large pad to let the wind in, or press Play and it breathes by itself. Wind, Salt and Sun are long faders: strength, grain and height. Still stops everything, slowly.",
    controls: ["Wind", "Salt", "Sun", "Hum", "Still", "Four large pads"],
    tags: ["drone", "noise", "ambient", "minimal"],
    make: () => ({
      key: ["A", "minor pentatonic"], critter: "ghost",
      nodes: {
        line: steps("0 . . . 2 . . . 1 . . . 4 . 3 .", { bars: 8, holds: held([1, 3], [5, 7], [9, 11], [13, 13], [15, 15]) }),
        wind: tone(voice("Salt Wind", (v) => {
          v.a.wave = "noise"; Object.assign(v.b, { wave: "sine", semi: 0 });
          Object.assign(v.base, { blend: 0.32, tone: 520, peak: 12, sweep: 1.2, fattack: 1.6, fdecay: 1.6, fsustain: 0.4, frelease: 2, attack: 0.9, decay: 1, sustain: 0.85, release: 2.2, level: 0.55 });
          v.filter.shape = "band"; Object.assign(v.lfo, { shape: "tri", sync: false, rate: 0.11 });
          v.macros = [macro(1, "Wind", 0.45), macro(2, "Salt", 0.3), macro(3, "Sun", 0.4)];
          v.routes = routes("m_1 > sweep 0.4", "m_2 > peak 0.4", "m_3 > tone 0.6", "lfo > tone 0.2");
        }), 3, 0.95),
        hum: ["synth", { wave: "sine", octave: 2, fm: 0.4, attack: 1.2, decay: 1, sustain: 0.8, release: 2.4, level: 0.6 }],
        far: ["space", { size: 10, amount: 0.5 }], under: ["filter", { shape: "low", cutoff: 420, bite: 1 }],
      },
      cables: ["line > wind > far > mixer", "line > hum > under > mixer"], plays: "wind", knobs: ["wind.m_1", "wind.m_2", "wind.m_3"],
      picture: horizon(),
      dress: (to, of) => ({
        w: 1160, h: 520, shape: "box", round: 0, material: "plastic", screws: "none", shell: "#f1f2ee", print: "#16211f", light: "#d9482b", key: "#ffffff", glass: "#e9ece6", ink: "#16211f", face: "mono", seed: 5, wear: 0,
        parts: [
          at("display", 12, 12, 1136, 190, { style: "flush", screen: { shows: "shader", of: of("screen"), feeds: { wind: "level", salt: "bar", sun: "note" } } }),
          at("label", 40, 222, 300, 24, { label: "salt line", size: 22 }), at("label", 860, 222, 260, 24, { label: "56.9N 16.6E 0 m", size: 15 }),
          [["wind", "wind.m_1"], ["salt", "wind.m_2"], ["sun", "wind.m_3"], ["hum", "hum.level"]].map(([label, d], i) => [at("label", 40, 276 + i * 54, 70, 20, { label, size: 16 }), at("fader", 118, 268 + i * 54, 460, 34, { label, at: "none", style: "slim", dests: [to(d)] })]),
          at("pads", 620, 264, 380, 214, { style: "tile", play: plays("", 2, 2) }),
          at("button", 1020, 264, 100, 100, { label: "still", act: "silence", style: "round", size: 15 }), at("button", 1020, 378, 100, 100, { label: "hold", act: "hold", style: "round", size: 15 }),
        ],
      }),
    }),
  }),
  work("rubberchoir", "Rubber Choir", {
    purpose: "Voices for those who cannot sing.",
    about: "Two narrow bands of sound shaped like a throat. Turn Mouth and it goes from oo to ee. Nobody was recorded, it is all rubber.",
    how: "Hold a chord. Mouth moves between the vowels, Chest adds the floor below, and Crowd turns one singer into many. The lever swaps between men, women and mice.",
    controls: ["Mouth", "Chest", "Crowd", "Lever with three places", "Gasp", "Keys"],
    tags: ["choir", "vowels", "chords", "odd"],
    make: () => ({
      key: ["C", "lydian"], critter: "jelly",
      nodes: {
        line: steps("0 . 0 1 . . 4 . 2 . 2 1 . . 6 .", { bars: 2, holds: held([4, 5], [7, 7], [12, 13], [15, 15]), poly: chord({ 0: [4], 2: [4], 3: [5, 8], 6: [8, 11], 8: [6], 10: [6], 11: [5, 8], 14: [8, 10] }) }),
        low: tone(voice("Throat", (v) => {
          Object.assign(v.a, { wave: "drawn", drawn: drawn((t) => (t < 0.34 ? Math.sin(t / 0.34 * Math.PI) : -0.32)) }); Object.assign(v.b, { wave: "sawtooth", semi: 0, cents: -9 });
          Object.assign(v.base, { blend: 0.35, tone: 480, peak: 3, attack: 0.06, decay: 0.2, sustain: 0.9, release: 0.2, level: 0.75, sway: 1.5 });
          v.filter.steep = true; v.base.peak = 9; Object.assign(v.lfo, { shape: "sine", sync: false, rate: 5.4 });
          v.macros = [macro(1, "Mouth", 0.35), macro(2, "Crowd", 0.4), macro(3, "Size", 0.5)]; v.base.pitch = -12; v.routes = routes("m_3 > pitch 1", "m_1 > tone 0.25", "m_2 > sway 0.6", "lfo > pitch 0.008");
        }), 3, 1),
        high: tone(voice("Palate", (v) => {
          Object.assign(v.a, { wave: "drawn", drawn: drawn((t) => (t < 0.2 ? Math.sin(t / 0.2 * Math.PI) : -0.2)) });
          Object.assign(v.base, { tone: 900, peak: 5, attack: 0.08, decay: 0.2, sustain: 0.8, release: 0.18, level: 0.6, sway: 1.5 });
          v.filter.shape = "band"; Object.assign(v.lfo, { shape: "sine", sync: false, rate: 5.1 });
          v.macros = [macro(1, "Mouth", 0.35), macro(2, "Crowd", 0.4), macro(3, "Size", 0.5)]; v.base.pitch = -12; v.routes = routes("m_3 > pitch 1", "m_1 > tone 0.5", "m_2 > sway 0.6", "lfo > pitch 0.008");
        }), 3, 1),
        chest: ["synth", { wave: "triangle", octave: 2, attack: 0.08, decay: 0.3, sustain: 0.7, release: 0.2, level: 0.18 }],
        nave: ["space", { size: 3.2, amount: 0.35 }], nave2: ["space", { size: 3.2, amount: 0.35 }],
      },
      cables: ["line > low > nave > mixer", "line > high > nave2 > mixer", "line > chest > mixer"], plays: "low", knobs: ["low.m_1", "high.m_1", "low.m_2", "chest.level"],
      dress: (to, of) => ({
        w: 860, h: 640, shape: "box", round: 140, material: "plastic", sides: "none", screws: "none", shell: "#7b3ff2", print: "#fce9ff", light: "#ff5fd2", key: "#ffd3f4", glass: "#2a0a63", ink: "#ff9be6", face: "slant", seed: 88, wear: 0,
        parts: [
          at("display", 70, 60, 230, 230, { style: "round", screen: { shows: "little" } }),
          at("knob", 330, 54, 196, 226, { label: "Mouth", size: 24, style: "ring", dests: [to("low.m_1"), to("high.m_1")] }),
          at("label", 548, 60, 250, 52, { label: "Rubber", size: 50 }), at("label", 562, 112, 230, 52, { label: "Choir", size: 50 }),
          across("knob", 552, 182, 100, 124, 116, [{ label: "Chest", dests: [to("chest.level", 0, 0.6)] }, { label: "Crowd", dests: [to("low.m_2"), to("high.m_2")] }], { style: "cap", size: 17 }),
          at("switch", 76, 322, 240, 76, { label: "men, women, mice", style: "slide", stops: 3, size: 15, dests: [to("low.m_3"), to("high.m_3")] }),
          at("display", 340, 330, 200, 60, { style: "flush", screen: { shows: "wave" } }),
          across("button", 560, 326, 104, 68, 118, [{ label: "Gasp", dests: [to("low.m_1", 0.35, 1), to("high.m_1", 0.35, 1), to("nave.amount", 0.35, 0.9)] }, { label: "hold", act: "hold" }], { style: "round", size: 15 }),
          at("keys", 90, 424, 680, 164, { style: "round", play: plays("", 2) }),
        ],
      }),
    }),
  }),
  work("slowtape", "Slow Tape", {
    purpose: "Wooden bars on a tape that has been in the sun.",
    about: "A recorded balafon, played back by a machine that cannot hold its speed. The recording is free for anyone, from the library that Phase already uses.",
    how: "Tap the pads or press Play. Warp bends each note into place, Wow makes the reel uneven, and Dust takes away detail. The two reels are the loop: how loud it is and how long it goes on. Every fourth bar the tape is spliced to half speed.",
    controls: ["Warp", "Wow", "Dust", "Two reels", "Loop", "Pads", "Steps"],
    tags: ["recorded", "tape", "wood", "lo-fi"],
    make: () => ({
      key: ["D", "major pentatonic"], critter: "snail",
      nodes: {
        line: steps("0 2 . 4 . 2 5 . 0 . 7 4 . 5 . 2", { force: marked([0, 6, 10], 0.95, 0.6), chance: marked([5, 11, 13], 0.6, 1) }),
        splice: ["twist", { every: 4, twist: "half" }],
        bars: ["sampler", { sound: "balafon", octave: 4, ring: 1.6, level: 1 }],
        warp: ["bend", { from: -2, time: 0.09, wobble: 0.25, rate: 2 }],
        dust: ["filter", { shape: "low", cutoff: 3200, bite: 2 }],
        grit: ["drive", { amount: 1.6, bits: 10, trim: 1 }],
        loop: ["delay", { time: 0.375, repeats: 0.5, amount: 0.3 }],
      },
      cables: ["line > splice > bars > warp > dust > grit > loop > mixer"], knobs: ["warp.wobble", "dust.cutoff", "loop.repeats"],
      dress: (to, of) => ({
        w: 700, h: 760, shape: "box", round: 30, material: "plastic", sides: "none", screws: "cross", shell: "#cfe0c8", print: "#20382f", light: "#ef5b3c", key: "#f7f4e4", glass: "#20382f", ink: "#cfe0c8", face: "wide", seed: 419, wear: 0.65,
        parts: [
          at("plate", 36, 34, 628, 262, { style: "field", colour: "#f7f4e4" }), at("plate", 36, 218, 628, 26, { style: "field", colour: "#ef5b3c" }), at("plate", 36, 248, 628, 14, { style: "field", colour: "#f0a93b" }), at("plate", 36, 266, 628, 8, { style: "field", colour: "#20382f" }),
          at("label", 62, 50, 430, 48, { label: "slow tape", size: 46 }), at("label", 520, 60, 130, 18, { label: "side B, 7 1/2", size: 14, face: "mono" }),
          at("plate", 160, 112, 380, 96, { style: "sunk", colour: "#20382f" }), at("knob", 176, 118, 84, 84, { label: "", at: "none", style: "metal", dests: [to("loop.amount", 0, 0.7)] }), at("display", 276, 126, 148, 68, { style: "flush", screen: { shows: "wave" } }), at("knob", 440, 118, 84, 84, { label: "", at: "none", style: "metal", dests: [to("loop.repeats", 0, 0.9)] }),
          across("knob", 44, 316, 110, 134, 126, [{ label: "Warp", dests: [to("warp.from", 0.5, 0)] }, { label: "Wow", dests: [to("warp.wobble", 0, 0.8), to("warp.rate", 0.05, 0.3)] }, { label: "Dust", dests: [to("dust.cutoff", 1, 0.35), to("grit.bits", 0.9, 0.35)] }], { style: "cap", size: 18 }),
          at("button", 440, 330, 104, 96, { label: "Loop", style: "soft", size: 18, colour: "#ef5b3c", dests: [to("loop.repeats", 0.5, 1), to("loop.amount", 0.3, 0.9)] }), at("button", 560, 330, 104, 96, { label: "write", act: "write", style: "soft", size: 16 }),
          at("sequencer", 36, 468, 628, 78, { style: "soft", tools: [...line, "chance"], lanes: lane(of("line")) }),
          at("pads", 36, 566, 628, 158, { style: "rubber", play: plays("", 6, 2) }),
        ],
      }),
    }),
  }),
  work("twomoths", "Two Moths", {
    purpose: "One melody, and somebody who answers.",
    about: "Whatever you play is sung back a moment later by a second voice, higher up. On the screen two moths circle a lamp, and they meet when the voices do.",
    how: "Play single notes and leave gaps. Porch is an echo close by and Night is the garden behind it. Wings makes both of them flutter, and Lamp opens the sound up. The first page plays, the second holds the melody as steps.",
    controls: ["Porch", "Night", "Wings", "Lamp", "Two pages", "Pads", "Steps"],
    tags: ["duet", "canon", "melody", "soft"],
    make: () => ({
      key: ["E", "dorian"], critter: "moth",
      nodes: {
        line: steps("0 . 2 . 4 . . 3 . 1 . . 4 . 5 .", { bars: 2, holds: held([6, 6], [11, 11]), force: marked([0, 4, 12], 1, 0.7) }),
        answer: ["canon", { time: 0.1875, interval: 4, soft: 0.8 }],
        moth: tone(voice("Moth", (v) => {
          v.a.wave = "triangle"; Object.assign(v.b, { wave: "sine", semi: 12, cents: 4 });
          Object.assign(v.base, { blend: 0.4, metal: 0.3, tone: 3000, peak: 1, attack: 0.012, decay: 0.35, sustain: 0.25, release: 0.45, level: 0.55 });
          Object.assign(v.lfo, { shape: "sine", sync: false, rate: 9 });
          v.macros = [macro(1, "Wings", 0.3), macro(2, "Lamp", 0.5)];
          v.routes = routes("m_1 > sway 0.4", "m_1 > metal 0.2", "m_2 > tone 0.5", "m_2 > decay 0.3", "lfo > level 0.18");
        }), 4, 0.8),
        porch: ["delay", { time: 0.25, repeats: 0.3, amount: 0.18 }],
        night: ["space", { size: 4.5, amount: 0.35 }],
      },
      cables: ["line > answer > moth > porch > night > mixer"], knobs: ["porch.amount", "moth.m_1", "moth.m_2"],
      picture: moths(),
      dress: (to, of) => ({
        w: 620, h: 820, shape: "wedge", round: 40, material: "wood", sides: "none", screws: "none", shell: "#c9a27a", print: "#2c1c33", light: "#ff7f50", key: "#fbeedd", glass: "#170d22", ink: "#ffe9a8", face: "slant", seed: 2202, wear: 0.25,
        pages: [{ id: "play", name: "Play" }, { id: "line", name: "Line" }],
        parts: [
          at("display", 50, 44, 520, 330, { style: "bezel", screen: { shows: "shader", of: of("screen"), feeds: { one: "step", two: "bar", wing: "strike" } } }),
          at("label", 50, 392, 330, 52, { label: "Two Moths", size: 50 }),
          across("button", 396, 398, 82, 42, 92, [{ label: "play", act: "page/play" }, { label: "line", act: "page/line" }], { size: 14 }),
          across("knob", 50, 462, 112, 138, 136, [{ label: "Porch", dests: [to("porch.amount", 0, 0.7), to("porch.repeats", 0.2, 0.75)] }, { label: "Night", dests: [to("night.amount", 0, 0.8)] }, { label: "Wings", dests: [to("moth.m_1")] }, { label: "Lamp", dests: [to("moth.m_2")] }], { style: "ring", size: 17 }),
          at("pads", 50, 622, 520, 154, { page: "play", style: "tile", play: plays("", 5, 2) }),
          at("sequencer", 50, 622, 400, 154, { page: "line", form: "grid", cols: 8, style: "soft", tools: line, lanes: lane(of("line")) }), at("button", 466, 622, 104, 70, { page: "line", label: "write", act: "write", size: 15 }), at("button", 466, 706, 104, 70, { page: "line", label: "rest", act: "rest", size: 15 }),
        ],
      }),
    }),
  }),
];
