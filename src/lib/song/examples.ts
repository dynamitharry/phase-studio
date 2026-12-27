// Garden, Transit and Afterglow, and Night Crossing, the song that is made of them. The
// song is put together with the same functions that the timeline uses, and a test makes
// it once more with a mouse.
import { build } from "../patch/examples";
import { find, MIXER, type Patch } from "../patch/graph";
import { metal, smoke } from "../patch/lab/starts";
import { presets } from "../patch/sound/presets";
import { chrome } from "../patch/world/starts";
import { added, changed, clip, empty, newId, put, songOf, withLane, type Arrange } from "./model";

const o = 0,
  none = Array(16).fill(0);
const named = (p: Patch, name: string) => p.nodes.find((n) => n.name === name)!.id;
/** The channel that a module ends up in. */
const channelOf = (p: Patch, name: string) => {
  let at = named(p, name);
  while (!p.cables.some((c) => c.from === at && c.to === MIXER)) at = p.cables.find((c) => c.from === at && c.to !== MIXER && find(p, c.to)!.type !== "vShader")!.to;
  return at;
};

/** Three tracks: a sky, bells played by hand, and a ground to stand on. */
export const garden = () =>
  build(
    ["D", "dorian"],
    {
      clouds: ["chords", { chords: [0, 3, 5, 4, 0, 0, 0, 0], count: 4, voices: 4, bars: 1 }, "Clouds"],
      sky: ["synth", { wave: "triangle", octave: 3, attack: 0.8, decay: 0.4, sustain: 0.8, release: 1.6, level: 0.3 }, "sky"],
      air: ["space", { size: 8, amount: 0.5 }],
      hands: ["arp", { direction: "Bounce", octaves: 2, length: 6, rate: 1, gate: 0.5, force: Array.from({ length: 32 }, (_, i) => [1, 0.5, 0.7, 0.45, 0.8, 0.55][i % 6]) }, "Hands"],
      bells: ["tone", { voice: presets.find((v) => v.name === "Thin Ice")!.make(), octave: 4, m_1: 0.3, m_2: 0.4, level: 0.34 }, "handchimes"],
      echo: ["delay", { time: 3 / 16, repeats: 0.5, amount: 0.3 }],
      roots: ["steps", { length: 16, bars: 2, notes: [0, null, null, null, null, null, 0, null, 4, null, null, null, null, null, 2, null] }, "Roots"],
      ground: ["synth", { wave: "sine", octave: 2, attack: 0.02, decay: 0.4, sustain: 0.6, release: 0.3, level: 0.62 }, "ground"],
      tide: ["lfo", { shape: "sine", bars: 8, low: 0.2, high: 0.8 }, "Tide"],
      mist: ["vShader", { lab: smoke() }, "Mist"],
      picture: ["screen", {}],
    },
    ["clouds > sky > air > mixer", "clouds > hands > bells > echo > mixer", "roots > ground > mixer", "mist > picture.image"],
    [{ name: "A", length: 8 }],
    { ground: { level: 0.85 } },
  );
export const transit = () =>
  build(
    ["D", "dorian"],
    {
      drums: ["drums", { rows: [
        [1, o, o, o, o, o, 0.6, o, 1, o, o, 0.4, o, o, o, o],
        [o, o, o, o, 0.9, o, o, o, o, o, o, o, 0.9, o, o, 0.25],
        none,
        [0.5, 0.15, 0.4, 0.15, 0.5, 0.15, 0.4, 0.2, 0.5, 0.15, 0.4, 0.15, 0.5, 0.2, 0.4, 0.3],
        none,
      ], level: 0.6 }, "wheels"],
      line: ["steps", { length: 16, bars: 1, notes: [0, null, 0, 0, null, 0, null, 0, 4, null, 0, null, 3, null, 2, null] }, "Rail"],
      engine: ["synth", { wave: "sawtooth", octave: 2, attack: 0.005, decay: 0.16, sustain: 0.3, release: 0.08, level: 0.46 }, "engine"],
      window: ["filter", { cutoff: 420, bite: 7, snap: 1.2 }],
      passing: ["chords", { chords: [0, 3, 0, 4, 0, 0, 0, 0], count: 4, voices: 3, bars: 2 }],
      lights: ["synth", { wave: "square", octave: 4, attack: 0.3, decay: 0.3, sustain: 0.4, release: 0.8, level: 0.13 }, "lights"],
      dim: ["filter", { cutoff: 1500, bite: 3 }],
      steel: ["vShader", { lab: metal() }, "Steel"],
      picture: ["screen", {}],
    },
    ["drums > mixer", "line > engine > window > mixer", "passing > lights > dim > mixer", "steel > picture.image"],
    [{ name: "A", length: 8 }],
    { drums: { level: 0.75 } },
  );
export const afterglow = () => {
  const p = build(
    ["D", "dorian"],
    {
      embers: ["chords", { chords: [0, 5, 3, 0, 0, 0, 0, 0], count: 4, voices: 4, bars: 2 }],
      glow: ["synth", { wave: "triangle", octave: 3, attack: 1.2, decay: 0.5, sustain: 0.7, release: 2.4, level: 0.34 }, "glow"],
      hall: ["space", { size: 9, amount: 0.6 }],
      far: ["steps", { length: 16, bars: 4, notes: [7, null, null, null, null, 9, null, null, 4, null, null, null, null, 6, null, null] }, "Far"],
      drops: ["tone", { voice: presets.find((v) => v.name === "Thin Ice")!.make(), octave: 5, level: 0.24 }, "drops"],
      echo: ["delay", { time: 3 / 8, repeats: 0.55, amount: 0.4 }],
      coast: ["vWorld", { world: chrome() }, "Coast"],
      mist: ["vShader", { lab: smoke() }, "Last mist"],
      over: ["vBlend", { way: "over", amount: 1 }, "Crossing"],
      picture: ["screen", {}],
    },
    ["embers > glow > hall > mixer", "far > drops > echo > mixer", "coast > over.in", "mist > over.b", "over > picture.image"],
    [{ name: "A", length: 8 }],
  );
  // The mist of the garden fades away over two cycles, and the world is behind it.
  return { ...p, arrange: put(empty(), named(p, "Last mist"), [clip(0, 2, { out: 2 })]) };
};

/** 32 cycles: Garden, Transit over its end, Garden again with fewer bells, and Afterglow. */
export function nightCrossing(): Patch {
  const first = garden(),
    bells = channelOf(first, "handchimes"),
    chimes = (from: number): Arrange => put(empty(), bells, [clip(from, 8 - from)]);
  let p = songOf(first, "Garden", 84);
  const home = p.song!.open;
  const one = clip(0, 8, { from: "here", out: 2, own: chimes(4) }),
    two = clip(16, 8, { from: "here", own: chimes(6) });
  p = { ...p, song: { ...withLane(p.song!, home, { clips: [one, two] }), open: home, sources: p.song!.sources } };
  const way = transit(),
    engine = channelOf(way, "engine");
  way.arrange = { ...empty(), curves: [{ id: newId(), to: engine + "/cutoff", points: [{ at: 0, v: 0.18 }, { at: 6, v: 0.62, ease: "soft" }, { at: 10, v: 0.3 }] }] };
  const t = added(p, { name: "Transit", bpm: 112, patch: way }, 6, 10)!;
  p = { ...t.next, song: { ...t.next.song!, ...changed(t.next.song!, [t.clip], (c) => ({ ...c, in: 2 })) } };
  const a = added(p, { name: "Afterglow", bpm: 72, patch: afterglow() }, 24, 8)!;
  p = a.next;
  const coast = p.song!.sources.find((s) => s.id === a.source)!.patch!.nodes.find((n) => n.name === "Coast")!;
  const wave = coast.values.world.things.find((k: any) => k.type === "burst").id;
  return {
    ...p,
    song: {
      ...p.song!,
      cues: [{ id: newId(), at: 24, node: coast.id, kind: "strike", thing: wave, force: 1 }],
      parts: [
        { id: newId(), name: "Garden", start: 0, length: 6 },
        { id: newId(), name: "Crossing", start: 6, length: 2 },
        { id: newId(), name: "Transit", start: 8, length: 8 },
        { id: newId(), name: "Return", start: 16, length: 8 },
        { id: newId(), name: "Afterglow", start: 24, length: 8 },
      ],
    },
  };
}
