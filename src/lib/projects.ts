import { sessions } from "./sessions";
export { sessions };
import { controls, clean, type Controls } from "./performance";
export type Scene = {
  name: string;
  code: string;
  bpm: number;
  master: number;
  mix: Record<string, Mix>;
  controls: Controls;
  patch?: Patch;
  space?: Space;
};
import { get, set } from "idb-keyval";
import { cleaned, held, placed, type Patch } from "./patch/graph";
import { moduleOf } from "./patch/modules";
import { compile } from "./patch/compile";
import { cleanedSurface, played, type Surface } from "./panel/panel";
import { cleanedTakes, keep, opened, type KeptTake } from "./takes/log";
import { cleanedSpace, type Space } from "./space/room";
import { cleanedShow, type Show } from "./player/show";
export type Mix = {
  mute: boolean;
  solo: boolean;
  volume: number;
  expanded: boolean;
};
export function project(name: string, code = "", bpm = 112) {
  return {
    id: crypto.randomUUID(),
    name,
    code,
    bpm,
    master: 75,
    zoom: 4,
    mode: "Piano roll",
    controls: controls(),
    scenes: [] as Scene[],
    mix: {} as Record<string, Mix>,
    /** The visual patch that writes this project's code, if it has one. */
    patch: undefined as Patch | undefined,
    /** The panel it is played on. */
    surface: undefined as Surface | undefined,
    /** The room it is heard in. Without one everything is as it was mixed. */
    space: undefined as Space | undefined,
    /** How it is shown to somebody else, in Player. */
    show: undefined as Show | undefined,
    /** What was played while it was recorded. The sound is not here, only what happened. */
    takes: undefined as KeptTake[] | undefined,
  };
}
export type Project = ReturnType<typeof project>;
export function examples() {
  return [
    project(
      "Midnight Drift",
      `// Midnight Drift
// D minor · 4/4

Kick: s("sbd*4")
  .gain(0.85)

Hats: s("white*8")
  .hpf(7200).decay(0.04).sustain(0)
  .gain("[0.12 0.28]*4")

Bass: note("d2 ~ d2 f2 a1 c2 ~ a1")
  .s("sawtooth").lpf(slider(650, 100, 4000, 10))
  .decay(0.18).sustain(0.3)
  .every(4, x => x.rev()).gain(0.42)

Chords: note("<[d3,f3,a3] [c3,e3,g3] [bb2,d3,f3] [a2,c3,e3]>")
  .s("triangle").attack(0.12)
  .release(0.5).gain(0.24)

Arp: note("d4 f4 a4 c5 a4 f4 e4 a4")
  .s("sine").fast(2)
  .sometimes(x => x.rev())
  .decay(0.1).sustain(0)
  .delay(slider(0.25)).gain(0.32)`,
    ),
    project(
      "Glass Garden",
      `Keys: note("<[c4,e4,g4] [f3,a3,c4]>").slow(2)
  .s("triangle").gain(.25).release(.4)

Bells: note("c5 [e5 g5] ~ <a5 d5>")
  .sometimes(x=>x.fast(2))
  .s("sine").gain(.3).delay(.3)

$: note("c2 <g2 f2>").s("sine").gain(.45)`,
      88,
    ),
    project(
      "Offset",
      `Pulse: s("sbd(3,8)").gain(.75)
Tick: s("pink(5,16)").decay(.05).sustain(0)
  .hpf(2000).gain(.4)
Line: note("a2 c3 e3 <g3 b3>")
  .s("square").lpf(850).gain(.18)
  .every(3, x=>x.fast(2))`,
      128,
    ),
  ];
}
export type Library = {
  sessionsV1?: boolean;
  stackLab?: boolean;
  arrangeLab?: boolean;
  stereoLab?: boolean;
  liveDemo?: boolean;
  list: Project[];
  id: string;
};
/** Nobody has been here before, as far as this browser knows. */
export let newcomer = false;
export async function restore(): Promise<Library> {
  const list = examples();
  const known: Library | undefined = await get("phase-v1");
  newcomer = !known;
  const db: Library = known ?? { list, id: list[0].id };
  if (!db.liveDemo) {
    if (!db.list.some((p) => p.name === "Night Signals"))
      db.list.push(performanceDemo());
    db.liveDemo = true;
  }
  if (!db.sessionsV1) {
    for (const demo of sessions())
      if (!db.list.some((p) => p.name === demo.name)) db.list.push(demo);
    db.sessionsV1 = true;
  }
  if (!db.stackLab) {
    if (!db.list.some((p) => p.name === "Stack Lab")) db.list.push(stackDemo());
    db.stackLab = true;
  }
  if (!db.arrangeLab) {
    if (!db.list.some((p) => p.name === "Arrange Lab"))
      db.list.push(arrangeDemo());
    db.arrangeLab = true;
  }
  if (!db.stereoLab) {
    if (!db.list.some((p) => p.name === "Stereo Lab"))
      db.list.push(stereoDemo());
    db.stereoLab = true;
  }
  for (const p of db.list) {
    p.controls ??= controls();
    p.scenes ??= [];
  }
  return db;
}
/** A project whose code is written by a patch. */
export function patched(name: string, bpm: number, patch: Patch, finish?: (p: Project, keep: typeof snapshot) => void) {
  const next = project(name, "", bpm);
  next.patch = { ...patch, code: compile(patch, name + " · patched in Phase").code };
  next.code = next.patch.code;
  finish?.(next, snapshot);
  if (next.surface) ready(next);
  return next;
}
export const save = (data: Library) => set("phase-v1", data);
export function imported(raw: any) {
  if (typeof raw.code !== "string") throw Error("Missing project code");
  const p = project(String(raw.name || "Imported"), raw.code);
  for (const key of ["bpm", "master", "zoom"] as const)
    if (Number.isFinite(raw[key])) p[key] = raw[key];
  if (
    p.bpm < 20 ||
    p.bpm > 400 ||
    p.master < 0 ||
    p.master > 100 ||
    ![1, 2, 4, 8, 16].includes(p.zoom)
  )
    throw Error("Invalid settings");
  if (["Steps", "Piano roll", "Waveform"].includes(raw.mode)) p.mode = raw.mode;
  for (const [id, m] of Object.entries<any>(raw.mix || {}))
    if (
      Number.isFinite(m.volume) &&
      m.volume >= 0 &&
      m.volume <= 100 &&
      id.startsWith("track:")
    )
      p.mix[id] = {
        volume: m.volume,
        solo: !!m.solo,
        mute: !!m.mute,
        expanded: !!m.expanded,
      };
  p.controls = clean(raw.controls);
  p.patch = cleaned(raw.patch);
  p.surface = cleanedSurface(raw.surface);
  p.space = cleanedSpace(raw.space);
  p.show = cleanedShow(raw.show);
  if (raw.takes) p.takes = cleanedTakes(raw.takes, (s) => snapshot(imported({ ...s, scenes: undefined, takes: undefined }), String(s.name ?? "")));
  if (Array.isArray(raw.scenes))
    p.scenes = raw.scenes.map((item: any) =>
      snapshot(imported({ ...item, scenes: undefined }), String(item.name)),
    );
  return p;
}

/** From a file. GLSL written by hand waits in its shader until someone says yes to it. */
export function visiting(p: Project): Project {
  for (const g of [p.patch, ...p.scenes.map((s) => s.patch)]) if (g) held(g);
  // What a take begins with is a patch as well.
  p.takes = p.takes?.map((k) => {
    const take = opened(k);
    if (!take?.start?.patch) return k;
    const patch = JSON.parse(JSON.stringify(take.start.patch)) as Patch;
    held(patch);
    return keep({ ...take, start: { ...take.start, patch } });
  });
  return p;
}

export function snapshot(p: Project, name: string): Scene {
  const { code, bpm, master, mix, controls, patch, space } = p;
  return JSON.parse(
    JSON.stringify({ name, code, bpm, master, mix, controls, patch, space }),
  );
}

/** Every slider that has a name, and what it is called while it is played. */
export function named(code: string) {
  const out: Record<string, { key: string; value: number }> = {};
  for (const m of code.matchAll(/^const (\w+) = slider\((-?[\d.]+)\)$/gm)) out[m[1]] = { key: `slider_${m.index + m[0].indexOf("(") + 1}:${+m[2]}`, value: +m[2] };
  return out;
}
/** Written from the start with the values that its panel plays left open, so that nothing has to be written again. */
export function ready(p: Project) {
  const open = played(p.surface);
  Object.assign(p, fitted(snapshot(p, p.name), open, p.name));
  p.scenes = p.scenes.map((s) => fitted(s, open, p.name));
}
/** A copy of the patch with every value where its slider in the code stands now. */
export function turned(patch: Patch, code: string, controls: Controls): Patch {
  const next: Patch = JSON.parse(JSON.stringify(patch)),
    made = compile(next),
    knobs = named(code),
    turnedTo = (constant: string) => knobs[constant] && controls.values[knobs[constant].key];
  for (const n of next.nodes) {
    const v = made.macros[n.id] && n.type === "macro" ? turnedTo(made.macros[n.id]) : undefined;
    if (v !== undefined) n.values.value = v;
    for (const a of moduleOf(n).params) {
      const u = made.open[n.id + "/" + a.key] && turnedTo(made.open[n.id + "/" + a.key]);
      if (typeof u === "number") n.values[a.key] = placed(a, u);
    }
  }
  return next;
}
/** A scene that leaves the same values open as the panel plays, so that they can be played in it too. */
export function fitted(scene: Scene, played: string[] | undefined, name: string): Scene {
  const { patch } = scene;
  if (!patch || patch.code !== scene.code || (patch.played ?? []).join(" ") === (played ?? []).join(" ")) return scene;
  const next = turned(patch, scene.code, scene.controls);
  next.played = played?.length ? played : undefined;
  next.code = compile(next, name + " · patched in Phase").code;
  const values = Object.fromEntries(Object.entries(scene.controls.values).filter(([k]) => k.startsWith("node/")));
  return { ...scene, code: next.code, patch: next, controls: { ...scene.controls, values } };
}

export function performanceDemo() {
  const synth = `// Night Signals · try Perform and switch scenes
Keys: note("<[e3,g3,b3] [c3,e3,g3] [g3,b3,d4] [d3,fs3,a3]>")
  .s("triangle").attack(.08).gain(.2)
  .room(slider(.22))

Lead: note("e4 ~ b4 g4 d5 b4 ~ g4")
  .s("sine").decay(.14).sustain(.03)
  .delay(slider(.2)).gain(slider(.3))`;
  const rhythm = `Kick: s("sbd*4").gain(.65)

Bass: note("<e2 c2 g1 d2>*1").struct("x ~ x [~ x]")
  .s("sawtooth").gain(.28)
  .lpf(slider(550, 80, 3200, 10))`;
  const hats = `Hats: s("white*8").decay(.04)
  .sustain(0).hpf(6400).gain("[.1 .2]*4")`;
  const verse = synth + "\n\n" + rhythm;
  const chorus =
    verse.replace(
      "e4 ~ b4 g4 d5 b4 ~ g4",
      "[e4 g4] b4 d5 [b4 g4] e5 b4 g4 d5",
    ) +
    "\n\n" +
    hats;
  const demo = project("Night Signals", verse, 116);
  for (const [name, code] of [
    ["Intro", synth],
    ["Verse", verse],
    ["Chorus", chorus],
    ["Break", synth + "\n\n" + hats],
  ]) {
    demo.scenes.push(snapshot(project(name, code, 116), name));
  }
  return demo;
}

export function stackDemo() {
  const pulse = 'Kick: s("sbd*4").gain(.65)';
  const bass = 'note("a1 ~ a2 e2 ~ g2 c2 e2").s("sawtooth").gain(.22)';
  const keys =
    'note("e4 a4 [c5 b4] ~ g4 e4 ~ b4").s("square")\n    .decay(.14).sustain(.04).gain(.11)';
  const filter = ".lpf(slider(800, 100, 5000, 10))";
  const layers = (inner: string) =>
    "Layers: stack(\n  " + bass + inner + ",\n  " + keys + "\n)";
  const base = pulse + "\n\n" + layers("");
  const demo = project(
    "Stack Lab",
    "// Live → + Slider → Layers → Cutoff filters both voices.\n// Kick stays dry. Compare the three scenes.\n\n" +
      base,
    108,
  );
  for (const [name, code] of [
    ["Dry", demo.code],
    ["Both", pulse + "\n\n" + layers("") + "\n  " + filter],
    ["Bass only", pulse + "\n\n" + layers("\n    " + filter)],
  ])
    demo.scenes.push(snapshot(project(name, code, 108), name));
  return demo;
}

export function arrangeDemo() {
  return project(
    "Arrange Lab",
    `// 2 + 4 + 2 cycles · repeats
// Live → + Slider → Part 2 › Voice 2 → Pan

Journey: arrange(
  // Intro
  [2, stack(
    s("sbd*4").gain(.65),
    note("d3 a3 f3 e3").s("triangle").gain(.28)
  )],

  // Drive
  [4, stack(
    s("sbd*4").gain(.65),
    note("d2 ~ d2 f2 a1 c2 ~ a1")
      .s("sawtooth").gain(.25).lpf(1100),
    note("a4 f4 e4 [d4 a4]").s("sine")
      .decay(.14).sustain(0).gain(.27),
    s("white*8").hpf(7100)
      .decay(.04).sustain(0).gain(.12)
  )],

  // Outro
  [2, stack(
    note("[d3,f3,a3] [c3,e3,g3]")
      .s("triangle").gain(.2).release(.4),
    note("a4 ~ e4 ~").s("sine")
      .delay(slider(.28)).gain(.25)
  )]
)`,
    116,
  );
}

export function stereoDemo() {
  return project(
    "Stereo Lab",
    `// Master output → XY Scope
// Live → move both pan dials to 0.5 for mono.

Left: note("<a2 f2 c3 g2>")
  .s("sine").pan(slider(.08))
  .attack(.04).release(.1).gain(.4)

Right: note("<e3 a2 g3 d3>")
  .s("sine").pan(slider(.92))
  .attack(.04).release(.1).gain(.4)

Pulse: s("sbd ~ sbd [~ sbd]").gain(.4)

Glass: note("a4 e5 ~ c5 e4 ~ <d5 g4> ~")
  .s("triangle").pan(.5)
  .decay(.12).sustain(0).gain(.16)`,
    100,
  );
}
