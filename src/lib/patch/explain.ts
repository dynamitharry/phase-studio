// What the Inspector says. What a value does, in the words of somebody who
// listens, and what decides over it right now. No screen and no engine in here:
// the facts are given, and tests can ask with facts of their own.
import type { Cable, Node, Patch } from "./graph";
import { MIXER, find, inputs, place, placed, title, turnsOf } from "./graph";
import { moduleOf, modules, shown, type Module, type Param } from "./modules";
import { wordsFor } from "../panel/words";

const says: Record<string, string> = {
  // Sound
  "filter/cutoff": "Where the filter begins to take away. Low is dark and round, high is open and bright.",
  "filter/bite": "Lifts what lies right at the edge of the filter. A little gives a voice, a lot whistles.",
  "filter/snap": "Opens the filter at the start of each note and lets it close again, like a pluck.",
  "filter/shape": "Which part of the sound stays: the low, the high or the middle.",
  "delay/time": "How long until the echo comes, counted in bars.", "delay/repeats": "How much of each echo comes back again. More goes on for longer.", "delay/amount": "How loud the echoes are beside the sound itself.",
  "space/size": "How big the room is, and how long it rings.", "space/amount": "How much of the room is heard beside the sound itself.",
  "drive/amount": "Pushes the sound until it gets warm, and then rough.", "drive/bits": "Makes the sound coarser, like an old sampler. Fewer bits are rougher.", "drive/trim": "How loud it leaves, so that more drive need not be louder.",
  "stereo/place": "Where it stands between left and right.", "stereo/twin": "A second voice beside the first, some steps up or down.", "stereo/width": "How far the two sides are apart.",
  "pump/push": "How far down the sound is pushed by each hit.", "pump/back": "How long it takes to come back up after a hit.",
  "chorus/drift": "How far the copy wanders from the pitch.", "chorus/rate": "How fast the copy wanders.", "chorus/amount": "How loud the second voice is.",
  "phaser/rate": "How fast the notch travels through the sound.", "phaser/centre": "Around which height it travels.", "phaser/depth": "How far it travels.",
  "tremolo/times": "How many times it swells in a bar.", "tremolo/depth": "How far down it goes between the swells.", "tremolo/shape": "How it goes down and up: softly, or cut off.",
  "bend/from": "How far from its pitch a note begins.", "bend/time": "How long it takes to arrive at the pitch.", "bend/wobble": "How much the pitch trembles.", "bend/rate": "How fast the pitch trembles.",
  "master/tone": "One filter over everything you hear.", "master/chop": "Cuts everything into pieces, in time.", "master/times": "How many pieces there are in a bar.", "master/level": "How loud everything is.",
  "synth/wave": "The raw sound before anything is done to it.", "synth/fm": "Adds a metallic edge, from bell to clang.", "synth/attack": "How long each note takes to come in.", "synth/release": "How long a note rings after it has ended.",
  "sampler/sound": "Which recorded instrument plays.", "sampler/ring": "How long a note is left to ring.",
  "drum/voice": "Which drum it is.", "drum/tune": "How high the drum is tuned.", "drum/length": "How long the drum sounds.",
  "drums/kit": "How the drum machine sounds.", "drums/swing": "Holds every second hit back a little, so that it leans.",
  "dub/level": "How loud the voice is in the song.",
  "pads/lead": "Which pad is played by what you connect to notes or rhythm.", "pads/octave": "In which octave the notes from a cable play that pad.", "pads/tune": "Moves all pads up or down together.",
  "chop/bars": "How many bars there are in the recording.", "chop/length": "How many pieces are played before it begins again.", "chop/tune": "Plays every piece higher or lower, and with that faster or slower.", "chop/ring": "How much of each piece is heard before it is cut off.",
  "own/bars": "How many bars the recording is stretched over.", "own/start": "Where in the recording it begins.", "own/speed": "How fast it is played, and with that how high.",
  level: "How loud it is when it leaves this module.", octave: "In which octave it plays.",
  // Notes and time
  "euclid/pulses": "How many hits there are, spread as evenly as they can be.", "euclid/steps": "How many steps the hits are spread over.", "euclid/turn": "Turns the pattern round, so that it begins somewhere else.",
  "chance/keep": "How many of the notes are let through.", "ratchet/chance": "How often a note is split into quick ones.", "ratchet/times": "How many quick ones a note becomes.",
  "transpose/amount": "How far the notes are moved up or down.", "transpose/unit": "Whether they are moved in steps of the scale, in semitones or in octaves.",
  "quantizer/root": "The note the scale stands on.", "quantizer/mode": "The scale that every note is moved into.", "scale/mode": "The scale that every note is moved into.",
  "humanize/time": "How far notes may come early or late.", "humanize/force": "How uneven the notes are in strength.", "humanize/pitch": "How far notes may drift from their pitch.",
  "arp/rate": "How many notes there are in a bar.", "arp/octaves": "Over how many octaves it climbs.", "arp/gate": "How much of its step each note fills.", "arp/swing": "Holds every second note back a little.", "arp/length": "How many steps there are before it begins again.",
  "steps/length": "How many steps there are before it begins again.", "steps/bars": "How many bars all the steps take.",
  "chords/count": "How many chords there are before it begins again.", "chords/voices": "How many notes each chord has.", "chords/bars": "How many bars all the chords take.", "chords/each": "How often each chord is struck.",
  "wander/walk": "Whether it goes step by step or leaps.", "wander/notes": "How many notes there are in a bar.", "wander/reach": "How far from the middle it may go.", "wander/loop": "How many bars it remembers before it repeats itself.",
  "twist/every": "How many bars there are between the changes.", "twist/twist": "What is done to the pattern then.", "speed/factor": "How fast the pattern plays beside the others.",
  "canon/time": "How long the second voice waits.", "canon/interval": "How far up or down the second voice sings.", "canon/soft": "How loud the second voice is.", "voice/take": "Which notes of each chord are let through.",
  "switch/bars": "How many bars until it changes to the other side.", "morph/bars": "How many bars the journey takes.", "morph/blend": "Where it is between the two: all A, all B, or on the way.", "morph/by": "What moves it from one to the other.", "freeze/bars": "How many bars are held and repeated.",
  "logic/op": "When a hit gets through: in both, in either, or in only one.", "logic/steps": "How finely the two are compared.",
  seed: "Another number gives another version of the same chance.",
  "rules/control": "A knob that the rules inside can ask about.", "cue/when": "Whether it hits every time, or only when the answer changes.",
  // Movement
  "lfo/shape": "How it moves: softly round, in straight lines, in jumps or by chance.", "lfo/bars": "How many bars one round takes.",
  "walk/bars": "How many bars the walk takes before it turns back.", "walk/stride": "How big each step may be.", "envelope/span": "How long the curve takes after each note.",
  "listen/to": "Which part of the sound it follows.", "listen/reach": "How strongly it answers.", "listen/calm": "How slowly it lets go.",
  "motion/what": "What it follows about the thing.", "motion/low": "The place that counts as nothing.", "motion/high": "The place that counts as all the way.", "motion/calm": "How slowly it follows.",
  "while/low": "Where it stands otherwise.", "while/high": "Where it stands while the answer is played.", "velocity/low": "Where the softest note puts it.", "velocity/high": "Where the hardest note puts it.",
  "macro/value": "One knob for many things. Everything it is patched into moves together.",
  "landings/gives": "Whether landings become hits or notes.", "landings/grid": "Which time landings are moved into.", "landings/least": "How hard something must land to count.", "landings/rest": "How long it waits before the next one.", "landings/apart": "How far apart the notes are.", "landings/wide": "How far out to the sides they are heard.",
  // Pictures
  "vShape/sides": "How many sides the shape has. Few are sharp, many are round.", "vPhoto/size": "How close the picture is.", "vNotes/stay": "How long a note is left on the screen.",
  "screen/hue": "Turns all the colours of the picture.", "screen/near": "How close you are to the picture.", "screen/force": "How strongly the picture answers to the music.", "screen/glow": "How much light there is in it.", "screen/speed": "How fast time goes in the picture.",
  "vWarp/amount": "How far the picture is bent.", "vBlend/amount": "How much of the upper picture there is over the lower one.", "vBlend/way": "How the two are laid together.", "vFeedback/keep": "How much of the last picture stays behind the new one.", "vMask/edge": "How bright it must be to let the other picture through.",
  "vCut/which": "Which picture is shown when you choose by hand.", "vCut/when": "What makes it change picture.", "vKaleido/slices": "How many mirrors there are.",
  "vNoise/kind": "What the clouds are made of.", "vSolid/melt": "How much it runs together.", "vSolid/twist": "How far it is wrung.", "vSolid/shine": "How much it mirrors.", "vBack/place": "Where the horizon lies.", "vLand/sound": "How much the ground rises with the sound.", "vLand/lines": "How clearly the lines are seen.", "vKaleido/look": "Which part of the picture the mirrors see.",
  "vRepeat/shift": "How far every other row is moved.", "vRepeat/turned": "Whether every other one is turned round.", "vRepeat/gap": "How much room there is between them.", "vColour/shift": "How far the colours are moved along.", "vColour/reach": "How many of the colours are used.", "vLight/reach": "How far the light spreads.", "vEdges/keep": "How much of the picture is left under the lines.", "vMask/side": "Which side of the edge is shown.", "vFeedback/rise": "Which way the old picture drifts.", "vFeedback/smear": "How much the old picture runs.",
  "gPlant/spread": "How far the branches lean away from each other.", "gPlant/thick": "How thick the branches become.", "gPlant/sway": "How much wind there is.",
  "gCrystal/thick": "How thick the spikes are.", "gCrystal/small": "How many small spikes grow at the foot of each one.", "gTowers/count": "How many houses there is room for. After that the first ones become taller.", "gTowers/gap": "How far it is between the houses.", "gRibbon/count": "How many notes it remembers. The oldest disappear at the other end.", "gRibbon/turn": "How far round it goes with every note.", "gRibbon/thick": "How thick the ribbon is.",
  "gCopies/way": "Where the copies stand.", "gCopies/turn": "How far each one is turned, or leans.", "gCopies/hue": "How far the colours are turned from one copy to the next.", "gBend/amount": "How much is done to it, and which way.", "gBend/fine": "How close together the turns or the waves are.",
  "gOnTop/share": "How many of the ends something is set on.", "gOnTop/size": "How big what is set there is.", "gOnTop/stand": "Whether it stands on the end or has it in its middle.", "gOnTop/hue": "How much the colours of what is set there differ.", "gJoin/way": "Whether both are seen, or one turns into the other.", "gJoin/apart": "How far apart they are, or how far the pieces fly on the way.",
  "gStudio/look": "What it is made of.", "gStudio/light": "Where the lamps are.", "gStudio/floor": "What it stands on.", "gStudio/high": "How far up the camera is.", "gStudio/speed": "How fast the camera goes round it.",
  again: "When it begins again from the ground. It always does when you press play.", reach: "How much of the colours the high notes are away from the low ones.", piece: "What the pieces look like.", thick: "How thick it is.", bloom: "How many flowers and leaves there are, and how large.", curl: "How much it winds.", small: "How many small ones there are.", beads: "How large the bead of each note is.", gap: "How far it is between them.", lift: "How far a note lifts them.", share: "How many there are.", less: "How much smaller each one is than the one before.", apart: "How far it is between them.", fine: "How fine it is.", stand: "Where it stands.", high: "How far up it is seen from.", near: "How close the camera is.", look: "What it looks like.", blend: "Where it is between the two.",
  "kept/grid": "Which time the notes are held to.", "pick/row": "Which drum is let through.", "trigger/row": "Which drum gives the hits.",
  pulse: "How far every strike makes it grow. At nothing it keeps its size.", size: "How big it is.", tone: "Which of the colours it has.", rest: "Where it stands when nothing strikes it.", soft: "How soft its edge is.", line: "How thick its line is. At nothing it is filled.",
  form: "Which kind it is.", count: "How many there are.", scale: "How fine or how big the pattern is.", contrast: "How far apart the light and the dark are.", light: "How bright it is.", tint: "How much of your own colours lies over it.",
  spread: "How far it is spread out.", turn: "How far it is turned.", width: "How wide it is.", height: "How high it reaches.", angle: "How far it leans.", wave: "How far it sways.", rows: "How many rows there are.", wind: "How hard the wind takes hold of them.", mist: "How much of the distance disappears.",
  zoom: "How close it is.", x: "How far to the side it is moved.", y: "How far up it is moved.", edge: "Where the edge goes.", hue: "How far its colours are turned.", split: "How far the colours slide apart.", fade: "How long one picture takes to become the next.", way: "How it is laid together.", fit: "Whether it fills the frame or is seen whole.", palette: "Which colours it is painted in.",
  speed: "How fast it moves by itself.", amount: "How much of it there is.", rate: "How fast it goes.", depth: "How far it goes.", bars: "How many bars it takes.", to: "What it goes towards.",
};
/** What a value does, in a sentence. */
export function purpose(n: Node, key: string): string {
  const own = says[n.type + "/" + key] ?? says[key];
  if (own) return own;
  const m = moduleOf(n),
    a = m.params.find((k) => k.key === key);
  // A module that brings its own knobs has given them their names.
  return a ? `${(a.full ?? a.label)[0].toUpperCase()}${(a.full ?? a.label).slice(1)} is a knob of ${title(n)}: ${m.blurb[0].toLowerCase()}${m.blurb.slice(1)}.` : "";
}
export const explained = (type: string, key: string) => !!(says[type + "/" + key] ?? says[key]);
export const longName = (a: Param) => a.full ?? a.label;
/** What the same thing is called on other instruments, where Phase calls it by how it sounds. */
const elsewhere: Record<string, string> = {
  "filter/shape": "filter type", "filter/cutoff": "cutoff frequency", "filter/bite": "resonance", "filter/snap": "envelope amount", "synth/wave": "waveform", "synth/fm": "FM amount",
  "delay/repeats": "feedback", "space/size": "reverb time", "drive/bits": "bitcrusher", "stereo/place": "pan", "tremolo/times": "rate", "bend/from": "glide", "bend/wobble": "vibrato",
  "pump/push": "sidechain depth", "pump/back": "sidechain release", "master/tone": "cutoff frequency", "sampler/ring": "release", "drum/length": "decay", "drums/swing": "shuffle",
};
export const formal = (n: Node, key: string) => elsewhere[n.type + "/" + key] ?? "";
export const range = (a: Param) => (a.options ? a.options.map((o) => shown(a, o)).join(", ") : `${shown(a, a.min)} to ${shown(a, a.max)}`);

// --- what somebody may call it ----------------------------------------------------------
const aka: Record<string, string> = {
  gPlant: "3d procedural tree flower branch grow l-system geometry mesh", gCrystal: "3d procedural ice snow flake spike grow geometry mesh", gTowers: "3d procedural city buildings houses blocks grow geometry mesh bars", gRibbon: "3d procedural tube trail line spline path grow geometry mesh shell snail", gField: "3d procedural grid lattice instances displacement ripple geometry mesh",
  gCopies: "3d clone cloner array repeat instance radial duplicate mograph", gBend: "3d deform twist displace noise explode bulge modifier", gOnTop: "3d scatter instance on points surface leaves", gJoin: "3d morph merge combine boolean", gStudio: "3d render material light camera shadow reflection floor scene",
  filter: "cutoff cut off lpf hpf bpf low pass high pass lowpass highpass band pass frequency freq resonance eq equalizer wah vcf", delay: "echo repeat tape ping pong", space: "reverb hall room plate ambience", drive: "distortion overdrive saturation fuzz bitcrusher crush",
  stereo: "pan panning haas width", pump: "sidechain side chain compressor ducking duck", chorus: "ensemble detune unison", tremolo: "volume lfo swell gate", bend: "vibrato glide portamento pitch", master: "bus main output", lfo: "lfo oscillator low frequency modulation modulator sine triangle", envelope: "adsr env attack decay contour", walk: "random drift noise sample hold",
  macro: "knob control dial", velocity: "dynamics force accent", listen: "audio reactive analyser follower fft envelope follower", synth: "oscillator osc vco subtractive waveform", tone: "synth fm designer patch", sampler: "sample piano acoustic instrument soundfont", drums: "drum machine beat kit kick snare hat 808 909 sequencer", drum: "kick snare hat percussion one shot",
  dub: "record voice vocal vocals sing singing microphone mic overdub take takes comp comping guitar audio track karaoke song", pads: "sampler mpc drum pads akai sp404 maschine finger drumming slice chop record own sounds resample one shot kit", euclid: "euclidean polyrhythm", steps: "sequencer melody pattern notes", chords: "harmony progression", arp: "arpeggio arpeggiator", chance: "probability random", ratchet: "roll stutter", trigger: "gate drum hit", pick: "split separate drum stem", quantizer: "scale tune key", code: "strudel javascript script", own: "sample audio file loop wav recording", chop: "slice sampler mpc flip break beat cut loop sample rearrange", screen: "output visual display", vShape: "circle polygon triangle square geometry", vShader: "glsl code gpu", vWorld: "3d physics scene", vFeedback: "trails echo", vBlend: "mix composite", vPhoto: "photo picture video film", vDust: "particles stars",
};
const cache = new Map<string, string>();
/** Everything somebody could look for a module by. */
export function wordsOf(m: Module): string {
  let text = cache.get(m.type);
  if (!text) cache.set(m.type, (text = [m.title, m.group, m.blurb, m.type, aka[m.type] ?? "", ...m.params.map((a) => [a.label, a.full ?? "", (a.options ?? []).join(" "), wordsFor({ id: "", type: m.type, x: 0, y: 0, values: m.defaults }, a.key)].join(" "))].join(" ").toLowerCase()));
  return text;
}
/** The word that made it fit, when that is not in its own name. */
export function because(m: Module, words: string[]): string {
  if (!words.length || words.every((w) => m.title.toLowerCase().includes(w))) return "";
  const a = m.params.find((a) => words.every((w) => [a.label, a.full ?? "", (a.options ?? []).join(" "), wordsFor({ id: "", type: m.type, x: 0, y: 0, values: m.defaults }, a.key)].join(" ").toLowerCase().includes(w)));
  if (a) return `has ${longName(a)}`;
  return words.some((w) => (aka[m.type] ?? "").includes(w)) && !words.every((w) => (m.title + m.blurb).toLowerCase().includes(w)) ? `also called ${words.join(" ")}` : "";
}
/** The words somebody wrote. Many are looked for as one. */
export const asked = (text: string) => text.toLowerCase().split(/\s+/).filter(Boolean).map((w) => (w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w));
export type Found = { kind: "module" | "value" | "group"; id: string; key?: string; name: string; of: string; at: number };
/** Modules, values and groups in a patch, by any of their names. */
export function search(p: Patch, text: string): Found[] {
  const words = asked(text),
    all = (s: string) => words.every((w) => s.toLowerCase().includes(w)),
    begins = (s: string) => words.some((w) => s.toLowerCase().split(/\s+/).some((k) => k.startsWith(w)));
  if (!words.length) return [];
  const list: Found[] = [];
  for (const a of [...(p.areas ?? []), ...(p.groups ?? [])]) if (all(a.name + " " + ("note" in a ? (a.note ?? "") : ""))) list.push({ kind: "group", id: a.id, name: a.name, of: `${a.members.length} modules`, at: 0 });
  for (const n of p.nodes) {
    const m = moduleOf(n),
      name = title(n),
      home = p.areas?.find((a) => a.members.includes(n.id)) ?? p.groups?.find((g) => g.members.includes(n.id)),
      inside = home ? " in " + home.name : "";
    if (all(name + " " + m.title)) list.push({ kind: "module", id: n.id, name, of: (name === m.title ? m.group : m.title) + inside, at: begins(name) ? 0 : 1 });
    else if (all(aka[n.type] ?? "") || all(m.group)) list.push({ kind: "module", id: n.id, name, of: m.title + inside, at: 3 });
    for (const a of m.params) {
      const called = longName(a) + " " + a.label;
      if (all(called) || all(called + " " + name)) list.push({ kind: "value", id: n.id, key: a.key, name: longName(a), of: name + inside, at: all(called) && begins(called) ? 1 : 2 });
      else if (all(wordsFor(n, a.key))) list.push({ kind: "value", id: n.id, key: a.key, name: longName(a), of: name + inside, at: 2.5 });
    }
  }
  return list.map((f, i) => ({ f, i })).sort((a, b) => a.f.at - b.f.at || a.i - b.i).map((k) => k.f);
}

// --- what decides -----------------------------------------------------------------------
export type Facts = {
  /** Somebody holds it on a panel, on LIVE or on a MIDI controller. */
  hand?: number;
  /** What the arrangement says now, and whether it is a line or one value for a clip. */
  curve?: number;
  /** A line in Arrange that a hand has taken over from. */
  held?: boolean;
  /** Director in a World. */
  led?: number;
  playing: boolean;
  /** Which section it is, and what it makes of the value. */
  section?: { name: string; value: number };
  /** Where the movement in the cable stands, 0 to 1. Nothing when it cannot be known. */
  level?: number;
};
/** `now`: it decides. `adds`: it pushes from where the others put it. `under`: something
 *  else decides. `idle`: nothing comes from it at the moment. `paused`: switched off. */
export type State = "now" | "adds" | "under" | "idle" | "paused";
export type Layer = { by: "cable" | "hand" | "curve" | "director" | "sections" | "set"; state: State; name: string; text: string; value?: number; cable?: Cable };
/** Everything that has a say over a value, the strongest first. The order is that of the
 *  code that is written and of the values that are painted: a movement in a cable takes the
 *  whole value over, then comes a hand, then Arrange, then the sections, and last what was
 *  set. A sound in a cable to a picture does not take over. It pushes from where the value stands. */
export function layersOf(p: Patch, n: Node, a: Param, f: Facts): Layer[] {
  const list: Layer[] = [],
    c = inputs(p, n.id, a.key)[0],
    from = c && find(p, c.from),
    turns = !!turnsOf(p, n, a.key) && !!a.mod && !a.options;
  let decided = false;
  const say = (on: boolean): State => {
    if (!on) return "idle";
    if (decided) return "under";
    decided = true;
    return "now";
  };
  if (c && from) {
    const name = title(from) + (c.rows ? ` (${c.rows.join(", ")})` : "");
    if (c.off) list.push({ by: "cable", state: "paused", name, cable: c, text: "The cable is paused. Its settings are kept." });
    else if (from.off) list.push({ by: "cable", state: "paused", name, cable: c, text: `${title(from)} is bypassed, so nothing comes from it.` });
    else if (c.how) list.push({ by: "cable", state: f.playing ? "adds" : "idle", name, cable: c, text: f.playing ? "Pushes from where the value stands, and lets it fall back." : "Nothing plays, so nothing pushes." });
    else {
      const known = f.level !== undefined,
        lo = c.least ?? 0,
        value = known ? placed(a, lo + f.level! * ((c.depth ?? 1) - lo)) : undefined;
      list.push({ by: "cable", state: say(true), name, cable: c, value, text: known ? "Moves the value all the time. While it is connected, nothing below has an effect." : "It has not said anything yet." });
    }
  }
  if (f.hand !== undefined) list.push({ by: "hand", state: say(true), name: "Played by hand", value: placed(a, f.hand), text: "On Panel, LIVE or a MIDI controller. It counts until you turn the value here." });
  if (f.curve !== undefined) list.push({ by: "curve", state: say(true), name: "Arrange", value: f.curve, text: "A line or a clip in Arrange says what it is here." });
  else if (f.held) list.push({ by: "curve", state: "paused", name: "Arrange", text: "You turned it by hand, so its line in Arrange waits until you give it back there." });
  if (f.led !== undefined) list.push({ by: "director", state: say(true), name: "Director", value: f.led, text: "Director in the World moves it through the song." });
  if (turns) list.push({ by: "sections", state: say(f.playing), name: f.section ? `Section ${f.section.name}` : "Sections", value: f.section?.value, text: f.playing ? "Each section has a place of its own, counted from what you set." : "Begins to count when it plays." });
  list.push({ by: "set", state: say(true), name: "Set by you", value: typeof n.values[a.key] === "number" ? n.values[a.key] : undefined, text: turns ? "The sections are counted from here." : "Where it stands by itself." });
  return list;
}
/** What happens when it is turned here, said before it is done. */
export function effectOf(list: Layer[], a: Param): string {
  const top = list.find((l) => l.state === "now"),
    turns = list.some((l) => l.by === "sections");
  if (top?.by === "cable") return `${top.name} decides now, so you will not hear this change until the cable is paused or taken away.`;
  if (top?.by === "curve") return "Turning it takes over from the line in Arrange for now. The line is kept, and Arrange can have it back.";
  if (top?.by === "director") return "Director decides while it plays. This is where the value stands otherwise.";
  if (turns) return "This moves the whole curve. Every section keeps its distance from it.";
  if (list.some((l) => l.state === "adds")) return "This is where it rests between the pushes.";
  return a.options ? "It changes at once." : "It changes everywhere, at once.";
}
/** Some values say with a word which side of the middle they are on: "L 30", "dark 20%". */
const side = (a: Param, s: string) => {
  const word = /^[a-z]+(?=\d)/i.exec(s)?.[0].toLowerCase();
  if (!word || a.min === undefined || a.max === undefined) return s;
  const says = (v: number) => shown(a, v).replace(/\s/g, "").toLowerCase().startsWith(word);
  return (says(a.min) && !says(a.max) ? "-" : "") + s.slice(word.length);
};
const plain = (a: Param, s: string) => side(a, s.replace(/\s/g, ""));
/** What to call a number that somebody writes, whatever unit it is written in. */
export function written(a: Param, text: string): number | undefined {
  // A word that stands for one end of it, like "filled".
  if (a.min !== undefined && a.max !== undefined) for (const v of [a.min, a.max, 0]) if (v >= a.min && v <= a.max && !/\d/.test(text) && shown(a, v).trim().toLowerCase() === text.trim().toLowerCase()) return v;
  const m = /^\s*[×]?\s*([−+-]?)\s*[×]?\s*(\d*[.,]?\d+)\s*(k)?/i.exec(plain(a, text));
  if (!m || a.options || a.min === undefined || a.max === undefined) return;
  const x = (m[1] === "-" || m[1] === "−" ? -1 : 1) * +m[2].replace(",", ".") * (m[3] ? 1000 : 1);
  if (!Number.isFinite(x)) return;
  // What is shown may be counted in another way than what is kept. Ask how each would be shown.
  const read = (v: number) => { const k = /([−-]?)\s*(\d*\.?\d+)\s*(k)?/i.exec(plain(a, shown(a, v))); return k ? (k[1] ? -1 : 1) * +k[2] * (k[3] ? 1000 : 1) : NaN; };
  const near = [x, x / 100, x / 1000, x / 360, x / 50].map((v) => Math.max(a.min!, Math.min(a.max!, v))).find((v) => Math.abs(read(v) - x) <= Math.max(0.51 * 10 ** -((m[2].split(/[.,]/)[1] ?? "").length), Math.abs(x) * 0.002));
  const v = near ?? Math.max(a.min, Math.min(a.max, x)),
    step = a.step ?? 0.01;
  return +(a.log ? v : a.min + Math.round((v - a.min) / step) * step).toFixed(5);
}
/** The way the sound goes from here, as names. */
export function wayOut(p: Patch, id: string): string[] {
  const list: string[] = [],
    seen = new Set([id]);
  for (let at = id; ; ) {
    const next = p.cables.filter((c) => c.from === at && !seen.has(c.to)),
      c = next.find((k) => k.port === "in") ?? next[0];
    if (!c) return list;
    seen.add(c.to);
    list.push(title(find(p, c.to)!));
    if (c.to === MIXER) return list;
    at = c.to;
  }
}
export { modules, place };
