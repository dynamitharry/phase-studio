// D3. Ten instruments from Sound Lab. No two make their sound the same way, and no two are played the same way.
import { drawn, macro, routes, sine, voice } from "../kit.mjs";

const of = (...list) => drawn((t) => (list.reduce((s, [n, a, by = 0]) => s + a * sine(t * n + by), 0) / list.reduce((s, [, a]) => s + Math.abs(a), 0)) * 2.2);
/** `poster` is how its picture is drawn: see posters.mjs. `play` is what the preview plays. */
const work = (id, name, { make, ...more }) => ({ uid: "official-" + id, kind: "instrument", group: "D3", name, version: "1.0", ...more, make: () => voice(name, make) });

export default [
  work("lumen", "Lumen", {
    technique: "Drawn waves, slowly crossfaded", poster: { scheme: "halo", colours: ["#f6e7c1", "#ef8354", "#2d3142"] },
    purpose: "Bowed glass for long, open chords.",
    about: "Two waves drawn by hand, one with only the odd partials and one with a few high ones. A slow tide carries the sound from the first to the second and back.",
    how: "Hold wide chords and let them ring into each other. Rim brings in the high wave, Bow makes the start softer, and Tide decides how much the sound travels by itself. Best from C3 to C6.",
    controls: ["Rim", "Bow", "Tide"], tags: ["glass", "pad", "drawn wave", "slow"],
    make: (v) => {
      Object.assign(v.a, { wave: "drawn", drawn: of([1, 1], [3, 0.3], [5, 0.12]) }); Object.assign(v.b, { wave: "drawn", semi: 12, cents: 3, drawn: of([1, 0.5], [4, 0.6], [7, 0.4], [11, 0.25]) });
      Object.assign(v.base, { blend: 0.2, tone: 4200, peak: 1, attack: 0.35, decay: 0.8, sustain: 0.85, release: 1.4, level: 0.95, sway: 0.4 }); Object.assign(v.lfo, { shape: "sine", sync: false, rate: 0.35 });
      v.macros = [macro(1, "Rim", 0.35), macro(2, "Bow", 0.4), macro(3, "Tide", 0.4)]; v.routes = routes("m_1 > blend 0.6", "m_2 > attack 0.4", "m_2 > release 0.3", "m_3 > sway 0.5", "lfo > tone 0.15");
    },
  }),
  work("undertow", "Undertow", {
    technique: "A sine pushed from below, one voice with glide", poster: { scheme: "strata", colours: ["#081c15", "#2d6a4f", "#d8f3dc"] },
    purpose: "A bass you feel in the floor before you hear it.",
    about: "A pure sine with a little triangle an octave up, so that it can be heard on small speakers as well. Each note leans on the one before.",
    how: "One note at a time, from C1 to C3. Overlap the keys and it slides. Drag makes the pull on every strike stronger, Grain adds the part that small speakers can hear, and Length is how long it stays.",
    controls: ["Drag", "Grain", "Length"], tags: ["bass", "sub", "mono", "glide"],
    make: (v) => {
      v.a.wave = "sine"; Object.assign(v.b, { wave: "triangle", semi: 12, cents: 2 }); v.play = { mono: true, glide: 0.12, voices: 1 };
      Object.assign(v.base, { blend: 0.15, metal: 0.2, tone: 500, peak: 3, sweep: 1, fdecay: 0.2, attack: 0.006, decay: 0.5, sustain: 0.6, release: 0.18, level: 0.8 });
      v.macros = [macro(1, "Drag", 0.35), macro(2, "Grain", 0.3), macro(3, "Length", 0.4)]; v.routes = routes("m_1 > sweep 0.4", "m_1 > metal 0.2", "m_2 > blend 0.5", "m_2 > tone 0.3", "m_3 > decay 0.4", "m_3 > sustain 0.3");
    },
  }),
  work("kettle", "Kettle", {
    technique: "FM with an uneven ratio, struck", poster: { scheme: "shards", colours: ["#fefae0", "#bc6c25", "#283618"] },
    purpose: "Dented tin that knows a tune.",
    about: "The second wave sits a little wrong against the first, and that is where the metal comes from. Hit it hard and it gets angrier rather than louder.",
    how: "Play it short and with different force: soft strikes are almost wood, hard ones are scrap. Boil adds more metal, Lid damps it, and Dent moves the second wave off its place. Good for patterns with many rests.",
    controls: ["Boil", "Lid", "Dent"], tags: ["fm", "percussion", "metal", "force"],
    make: (v) => {
      v.a.wave = "sine"; Object.assign(v.b, { wave: "sine", semi: 17, cents: 41 });
      Object.assign(v.base, { blend: 0.35, metal: 1.2, tone: 7000, peak: 0, attack: 0.001, decay: 0.35, sustain: 0, release: 0.35, level: 0.85, sway: 0 });
      v.macros = [macro(1, "Boil", 0.3), macro(2, "Lid", 0.3), macro(3, "Dent", 0.3)]; v.routes = routes("velocity > metal 0.45", "velocity > tone 0.2", "m_1 > metal 0.5", "m_2 > decay -0.35", "m_2 > tone -0.3", "m_3 > blend 0.4");
    },
  }),
  work("reedbed", "Reed Bed", {
    technique: "A narrow pulse through a throat, with breath", poster: { scheme: "reeds", colours: ["#fff1e6", "#5f0f40", "#fb8b24"] },
    purpose: "A lead that has to breathe.",
    about: "A thin pulse in a narrow band, like something blown rather than struck. The trembling comes slowly, as it does when somebody is nearly out of air.",
    how: "One note at a time, tied together. Reach for the next key before you leave the last. Throat moves the vowel, Air lets noise in, and Tremble is the vibrato.",
    controls: ["Throat", "Air", "Tremble"], tags: ["lead", "reed", "breath", "mono"],
    make: (v) => {
      Object.assign(v.a, { wave: "drawn", drawn: drawn((t) => (t < 0.16 ? Math.sin((t / 0.16) * Math.PI) : -0.18 - 0.1 * sine(t * 3))) }); v.b.wave = "noise"; v.filter.steep = true; v.play = { mono: true, glide: 0.05, voices: 1 };
      Object.assign(v.base, { blend: 0.05, tone: 620, peak: 9, sweep: 0.5, fattack: 0.08, fdecay: 0.4, fsustain: 0.4, attack: 0.05, decay: 0.2, sustain: 0.85, release: 0.12, level: 1 }); Object.assign(v.lfo, { shape: "sine", sync: false, rate: 5.3 });
      v.macros = [macro(1, "Throat", 0.35), macro(2, "Air", 0.2), macro(3, "Tremble", 0.4)]; v.routes = routes("m_1 > tone 0.4", "m_1 > peak 0.2", "m_2 > blend 0.35", "m_3 > sway 0.3", "lfo > pitch 0.014", "lfo > level 0.08");
    },
  }),
  work("staticgarden", "Static Garden", {
    technique: "Noise tuned by its filter", poster: { scheme: "pollen", colours: ["#f1faee", "#1d3557", "#e63946"] },
    purpose: "Hiss with petals.",
    about: "There is hardly any tone in it, only noise squeezed so hard that a pitch comes out. Wind chimes made of radio.",
    how: "Play short notes far apart, or a fast row of steps with different force. Squeeze narrows the noise until it sings, Height moves it up, and Wilt makes it fall as it dies.",
    controls: ["Squeeze", "Height", "Wilt"], tags: ["noise", "chimes", "texture", "short"],
    make: (v) => {
      v.a.wave = "noise"; Object.assign(v.b, { wave: "sine", semi: 24 }); v.filter.steep = true;
      Object.assign(v.base, { blend: 0.18, tone: 420, peak: 7, sweep: 1.4, fattack: 0.002, fdecay: 0.3, attack: 0.002, decay: 0.45, sustain: 0, release: 0.5, level: 0.5 });
      v.macros = [macro(1, "Squeeze", 0.4), macro(2, "Height", 0.4), macro(3, "Wilt", 0.4)]; v.routes = routes("m_1 > peak 0.25", "m_2 > tone 0.4", "m_3 > sweep 0.4", "velocity > tone 0.25", "velocity > decay 0.2");
    },
  }),
  work("hinge", "Hinge", {
    technique: "Wobble locked to the bar", poster: { scheme: "hinges", colours: ["#ffbe0b", "#fb5607", "#1a0033"] },
    purpose: "Bass that opens and shuts in time.",
    about: "Two saws and a door. The door is a filter that swings with the bar, so that one long note becomes a rhythm.",
    how: "Hold a low note and turn Swing: the door opens wider. Oil makes it squeak, and Weight brings in the lower saw. Change the time of the swing in Sound Lab, under Movement.",
    controls: ["Swing", "Oil", "Weight"], tags: ["bass", "wobble", "tempo", "saw"],
    make: (v) => {
      v.a.wave = "sawtooth"; Object.assign(v.b, { wave: "square", semi: -12, cents: 8 }); v.filter.steep = true; v.play = { mono: true, glide: 0.04, voices: 1 };
      Object.assign(v.base, { blend: 0.3, tone: 380, peak: 7, attack: 0.004, decay: 0.2, sustain: 0.9, release: 0.08, level: 0.6 }); Object.assign(v.lfo, { shape: "saw", sync: true, every: 0.25 });
      v.macros = [macro(1, "Swing", 0.4), macro(2, "Oil", 0.35), macro(3, "Weight", 0.4)]; v.routes = routes("lfo > tone 0.45", "m_1 > tone 0.35", "m_2 > peak 0.45", "m_3 > blend 0.5");
    },
  }),
  work("confetti", "Confetti Cannon", {
    technique: "Seven saws and a very short envelope", poster: { scheme: "confetti", colours: ["#ff006e", "#8338ec", "#ffbe0b"] },
    purpose: "Stabs that land before you have decided to play them.",
    about: "A wide stack of saws that is over almost at once. What is left is paper in the air: a small bright tail an octave up.",
    how: "Four or five notes at the same time, and then your hands off. Bang sharpens the start, Paper is the tail, and Crowd spreads the saws apart. Send it through an echo.",
    controls: ["Bang", "Paper", "Crowd"], tags: ["stab", "chords", "supersaw", "bright"],
    make: (v) => {
      Object.assign(v.a, { wave: "supersaw" }); Object.assign(v.b, { wave: "square", semi: 12, cents: 7 });
      Object.assign(v.base, { blend: 0.18, tone: 1600, peak: 5, sweep: 2.2, fdecay: 0.12, attack: 0.001, decay: 0.18, sustain: 0.06, release: 0.3, level: 0.85 });
      v.macros = [macro(1, "Bang", 0.45), macro(2, "Paper", 0.25), macro(3, "Crowd", 0.5)]; v.routes = routes("m_1 > sweep 0.3", "m_1 > tone 0.3", "m_2 > release 0.35", "m_2 > blend 0.4", "m_3 > sway 0.7", "velocity > tone 0.2");
    },
  }),
  work("sleepwalker", "Sleepwalker", {
    technique: "Slow swells that open backwards", poster: { scheme: "steps", colours: ["#e0fbfc", "#3d5a80", "#ee6c4d"] },
    purpose: "Notes that arrive after you have left.",
    about: "Everything in it is slower than your hands. The sound is dark when it starts, and at its brightest just after you let go.",
    how: "Press a key, wait, let go, and listen to it come. Doze is how late it arrives, Lamp how bright it gets, and Stairs adds a ramp that climbs in time with the bar.",
    controls: ["Doze", "Lamp", "Stairs"], tags: ["swell", "ambient", "reverse", "soft"],
    make: (v) => {
      v.a.wave = "triangle"; Object.assign(v.b, { wave: "sawtooth", semi: 7, cents: -6 });
      Object.assign(v.base, { blend: 0.3, tone: 520, peak: 3, sweep: 2.4, fattack: 0.5, fdecay: 0.7, fsustain: 0.3, frelease: 1.8, attack: 0.12, decay: 0.6, sustain: 0.8, release: 1.6, level: 1 }); Object.assign(v.lfo, { shape: "ramp", sync: true, every: 0.5 });
      v.macros = [macro(1, "Doze", 0.3), macro(2, "Lamp", 0.45), macro(3, "Stairs", 0.3)]; v.routes = routes("m_1 > attack 0.4", "m_1 > fattack 0.3", "m_2 > tone 0.45", "lfo > level 0.25", "m_3 > sweep 0.25");
    },
  }),
  work("nailviolin", "Nail Violin", {
    technique: "Resonance that is bowed, not plucked", poster: { scheme: "strings", colours: ["#edf2f4", "#8d99ae", "#d90429"] },
    purpose: "A thin line drawn over the top of everything.",
    about: "A row of nails in a piece of wood, played with a bow. Nearly whistling, and never quite still.",
    how: "High and alone, from C4 to C7. Slide between the notes by holding on. Pressure moves from whistle to scrape, Shake is the hand on the string, and Rosin roughens it.",
    controls: ["Pressure", "Shake", "Rosin"], tags: ["strings", "lead", "high", "glide"],
    make: (v) => {
      Object.assign(v.a, { wave: "drawn", drawn: of([1, 1], [2, 0.5, 0.1], [3, 0.3], [6, 0.22]) }); Object.assign(v.b, { wave: "sawtooth", semi: 0, cents: 11 }); v.play = { mono: true, glide: 0.16, voices: 1 };
      Object.assign(v.base, { blend: 0.12, metal: 0.15, tone: 2600, peak: 9, sweep: 0.4, attack: 0.14, decay: 0.2, sustain: 0.9, release: 0.25, level: 0.75 }); Object.assign(v.lfo, { shape: "tri", sync: false, rate: 6.1 });
      v.macros = [macro(1, "Pressure", 0.3), macro(2, "Shake", 0.4), macro(3, "Rosin", 0.2)]; v.routes = routes("m_1 > peak 0.3", "m_1 > metal 0.25", "m_2 > sway 0.3", "lfo > pitch 0.018", "m_3 > blend 0.6", "velocity > tone 0.2");
    },
  }),
  work("wirezither", "Wire Zither", {
    technique: "Plucked saw, damped by its own filter", poster: { scheme: "wires", colours: ["#f4f1de", "#3d405b", "#e07a5f"] },
    purpose: "Fast fingers on thin wire.",
    about: "The top of the sound dies much sooner than the rest, which is what makes a string a string. A second wire a fifth up rings along.",
    how: "Run up and down with small steps, or give it an Arpeggio. Pick is how hard the wire is struck, Ring how long it goes on, and Fifth is the wire beside it.",
    controls: ["Pick", "Ring", "Fifth"], tags: ["plucked", "string", "arpeggio", "bright"],
    make: (v) => {
      v.a.wave = "sawtooth"; Object.assign(v.b, { wave: "triangle", semi: 19, cents: -2 });
      Object.assign(v.base, { blend: 0.2, tone: 420, peak: 2, sweep: 4, fattack: 0.001, fdecay: 0.32, attack: 0.001, decay: 0.7, sustain: 0, release: 0.5, level: 0.7 });
      v.macros = [macro(1, "Pick", 0.45), macro(2, "Ring", 0.4), macro(3, "Fifth", 0.3)]; v.routes = routes("m_1 > tone 0.3", "velocity > tone 0.25", "m_2 > decay 0.35", "m_2 > release 0.3", "m_2 > fdecay 0.2", "m_3 > blend 0.5");
    },
  }),
];
