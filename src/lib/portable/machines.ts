// Four machines with cases of their own. They are made with the same parts as any
// other, and every one of them can be taken apart in Design.
import { dest, type Dest } from "../panel/panel";
import type { Group, Patch } from "../patch/graph";
import type { Look } from "./look";
import { blankCase, part, type Case, type Part } from "./case";
import { animations, withPicture } from "./draft";
import { settings } from "./settings";

type Of = (name: string) => string;
/** What turns the ready-made case into this one. */
export type Dressed = (p: Patch, g: Group, of: Of) => Patch;
const theme = (title: string) => settings.find((s) => s.title === title)!.more;
/** "tone.cutoff", and if wanted from where to where and how it bends. */
const to = (of: Of, at: string, from = 0, till = 1, more: Partial<Dest> = {}) => dest(`node/${of(at.split(".")[0])}/${at.split(".")[1]}`, "y", { from, till, smooth: 0, ...more });
const lanes = (id: string) => [0, 1, 2, 3, 4].map((row) => ({ node: id, row }));
const wear = (p: Patch, g: Group, critter: string, look: Case): Patch => ({ ...p, groups: p.groups!.map((k) => (k.id === g.id ? { ...k, look: { ...(k.look ?? { body: "bone" }), critter, case: look } as Look } : k)) });
const row = (list: Partial<Part>[], x: number, y: number, step: number): Part[] => list.map((k, i) => part(k.type ?? "knob", { x: x + i * step, y, ...k }));

/** Drums in steel between two pieces of wood. */
export const tin: Dressed = (p, g, of) => {
  const kit = of("kit");
  return wear(p, g, "ghost", blankCase({
    ...theme("Workshop"), w: 900, h: 560, shape: "box", round: 12, seed: 4711, wear: 0.35,
    parts: [
      part("label", { x: 52, y: 26, w: 300, h: 54, label: "TIN SHED", size: 46 }),
      part("label", { x: 54, y: 82, w: 260, h: 18, label: "five drums, sixteen steps", size: 12, face: "mono" }),
      part("display", { x: 52, y: 110, w: 250, h: 92, screen: { shows: "level" } }),
      part("plate", { x: 322, y: 28, w: 526, h: 176, style: "sunk", colour: "#15161a" }),
      ...row([
        { label: "tone", dests: [to(of, "tone.cutoff", 0.08, 1)] },
        { label: "edge", dests: [to(of, "tone.bite")] },
        { label: "dirt", dests: [to(of, "dirt.amount", 0, 0.9)], colour: "#ffb02e" },
        { label: "swing", dests: [to(of, "kit.swing")] },
        { label: "volume", dests: [to(of, "kit.level")] },
      ].map((k) => ({ ...k, style: "pointer", w: 84, h: 112, size: 14 })), 340, 48, 98),
      part("sequencer", { x: 52, y: 222, w: 796, h: 196, lanes: lanes(kit), tools: ["step", "force", "chance", "ratchet", "length", "time"] }),
      part("pads", { x: 52, y: 434, w: 600, h: 92, style: "rubber", play: { node: kit, steps: [0], row: 0, octave: 0, cols: 5, rows: 1 } }),
      part("button", { x: 672, y: 438, w: 82, h: 84, act: "write", label: "write", style: "lamp", size: 14, colour: "#d9d5ca" }),
      part("button", { x: 766, y: 438, w: 82, h: 84, label: "choke", size: 14, colour: "#d9d5ca", dests: [to(of, "tone.cutoff", 1, 0.12), to(of, "tone.bite", 0.1, 0.8)] }),
    ],
  }));
};
/** A synth in blue glass, with its steps in a ring. */
export const eel: Dressed = (p, g, of) => {
  const orbit = animations.find((a) => a.name === "Orbit")!,
    made = withPicture(p, g, orbit.make()),
    open = part("knob", { x: 330, y: 40, w: 118, h: 142, label: "open", size: 17, style: "ring", dests: [to(of, "tone.cutoff", 0.06, 0.95, { curve: 0.2 }), to(of, "tone.bite", 0.7, 0.1), to(of, made.id + ".glowing", 0.1, 0.9)] });
  return wear(made.patch, g, "jelly", blankCase({
    ...theme("Aquarium"), w: 880, h: 580, shape: "arch", round: 70, seed: 208, wear: 0.05,
    parts: [
      part("display", { x: 60, y: 48, w: 236, h: 236, style: "round", screen: { shows: "shader", of: made.id, feeds: { strike: "strike", place: "step" } } }),
      open,
      ...row([{ label: "bite", dests: [to(of, "voice.m_1")] }, { label: "body", dests: [to(of, "voice.m_2")] }, { label: "sea", dests: [to(of, "room.amount", 0, 0.8), to(of, "wide.amount", 0.1, 1)] }].map((k) => ({ ...k, style: "ring", w: 72, h: 92, size: 14 })), 322, 196, 82),
      part("sequencer", { x: 584, y: 44, w: 244, h: 272, form: "ring", tools: ["step", "note", "force", "length"], lanes: [{ node: of("line"), row: 0 }] }),
      part("label", { x: 60, y: 312, w: 420, h: 58, label: "Glass Eel", size: 48 }),
      ...row([{ act: "hold", label: "hold" }, { act: "write", label: "write" }, { act: "down", label: "-" }, { act: "up", label: "+" }].map((k) => ({ ...k, type: "button" as const, style: "soft", w: 74, h: 42, size: 14 })), 492, 334, 84),
      part("keys", { x: 60, y: 396, w: 760, h: 150, style: "round", play: { node: "", steps: [0], row: 0, octave: 0, cols: 2, rows: 1 } }),
    ],
  }));
};
/** A pedal. It makes no sound of its own, and does something to that of others. */
export const rust: Dressed = (p, g, of) =>
  wear(p, g, "crab", blankCase({
    ...theme("Kiosk"), w: 330, h: 560, shape: "wedge", round: 18, material: "plastic", seed: 77, wear: 0.7, screws: "slot",
    parts: [
      part("plate", { x: 30, y: 226, w: 270, h: 74, style: "stripes", colour: "#e8361f" }),
      ...row([{ label: "dirt", dests: [to(of, "dirt.amount", 0, 0.95)] }, { label: "tone", dests: [to(of, "tone.cutoff", 0.15, 1)] }, { label: "echo", dests: [to(of, "echo.repeats", 0, 0.85)] }].map((k) => ({ ...k, style: "pointer", w: 78, h: 104, size: 16, colour: "#201505" })), 36, 34, 90),
      part("display", { x: 48, y: 150, w: 234, h: 58, style: "flush", screen: { shows: "wave" } }),
      part("label", { x: 58, y: 232, w: 214, h: 62, label: "RUST", size: 52, style: "plate", colour: "#201505" }),
      part("socket", { x: 246, y: 316, w: 62, h: 78, label: "in", size: 15, port: { io: "in", node: of("dirt"), key: "in" } }),
      part("socket", { x: 22, y: 316, w: 62, h: 78, label: "out", size: 15, port: { io: "out", node: of("echo"), key: "out" } }),
      part("button", { x: 100, y: 388, w: 130, h: 130, style: "foot", label: "", stays: true, at: "none", dests: [to(of, "echo.amount", 0, 0.45), to(of, "tone.bite", 0.05, 0.6)] }),
    ],
  }));
/** A whole band in one box, on four pages. */
export const caravan: Dressed = (p, g, of) => {
  const pond = animations.find((a) => a.name === "Pond")!,
    made = withPicture(p, g, pond.make()),
    [kit, bass, lead] = [of("kit"), of("low"), of("voice")],
    pages = [{ id: "drums", name: "drums" }, { id: "bass", name: "bass" }, { id: "lead", name: "lead" }, { id: "mix", name: "mix" }],
    on = (page: string, list: Part[]) => list.map((k) => ({ ...k, page })),
    knobs = (list: Partial<Part>[]) => row(list.map((k) => ({ style: "metal", w: 78, h: 102, size: 14, ...k })), 392, 56, 92),
    fader = (label: string, colour: string, at: string, x: number) => part("fader", { x, y: 196, w: 64, h: 274, label, colour, style: "block", size: 15, dests: [to(of, at)] });
  return wear(made.patch, g, "snail", blankCase({
    ...theme("Cabin"), w: 980, h: 600, shape: "bite", round: 40, seed: 1973, wear: 0.25, pages,
    parts: [
      part("label", { x: 44, y: 34, w: 330, h: 52, label: "Caravan", size: 44 }),
      ...pages.map((q, i) => part("button", { x: 44 + i * 82, y: 104, w: 74, h: 50, act: "page/" + q.id, label: q.name, style: "lamp", size: 14 })),
      part("button", { x: 868, y: 56, w: 68, h: 44, act: "write", label: "write", style: "soft", size: 13 }),
      part("button", { x: 868, y: 110, w: 68, h: 44, act: "hold", label: "hold", style: "soft", size: 13 }),
      ...on("drums", [
        ...knobs([{ label: "tone", dests: [to(of, "tone.cutoff", 0.1, 1)] }, { label: "dirt", dests: [to(of, "tape.amount")] }, { label: "swing", dests: [to(of, "kit.swing")] }, { label: "level", dests: [to(of, "kit.level")] }]),
        part("sequencer", { x: 44, y: 176, w: 892, h: 250, lanes: lanes(kit), colour: "#ffb84d" }),
        part("pads", { x: 44, y: 442, w: 800, h: 118, colour: "#ffb84d", play: { node: kit, steps: [0], row: 0, octave: 0, cols: 5, rows: 1 } }),
      ]),
      ...on("bass", [
        ...knobs([{ label: "open", dests: [to(of, "wah.cutoff", 0.02, 0.8, { curve: 0.3 }), to(of, "wah.bite", 0.6, 0.15)] }, { label: "metal", dests: [to(of, "low.fm")] }, { label: "tail", dests: [to(of, "low.release")] }, { label: "level", dests: [to(of, "low.level")] }]),
        part("sequencer", { x: 44, y: 176, w: 892, h: 250, form: "grid", cols: 8, colour: "#8ff0c9", tools: ["step", "note", "force", "chance", "ratchet", "length", "time"], lanes: [{ node: of("bassline"), row: 0 }, { node: of("tune"), row: 0 }] }),
        part("keys", { x: 44, y: 442, w: 800, h: 118, style: "piano", play: { node: bass, steps: [0], row: 0, octave: 0, cols: 2, rows: 1 } }),
      ]),
      ...on("lead", [
        ...knobs([{ label: "bite", dests: [to(of, "voice.m_1")] }, { label: "weight", dests: [to(of, "voice.m_2")] }, { label: "echo", dests: [to(of, "echo.amount", 0, 0.7), to(of, "echo.repeats", 0.2, 0.75)] }, { label: "level", dests: [to(of, "voice.level")] }]),
        part("sequencer", { x: 44, y: 176, w: 420, h: 384, form: "ring", colour: "#ff8f70", tools: ["step", "note", "force", "length"], lanes: [{ node: of("tune"), row: 0 }, { node: of("bassline"), row: 0 }] }),
        part("pads", { x: 490, y: 196, w: 420, h: 330, style: "glow", colour: "#ff8f70", play: { node: lead, steps: [0, 2, 4], row: 0, octave: 0, cols: 4, rows: 3 } }),
      ]),
      ...on("mix", [
        fader("drums", "#ffb84d", "kit.level", 60),
        fader("bass", "#8ff0c9", "low.level", 150),
        fader("lead", "#ff8f70", "voice.level", 240),
        part("display", { x: 392, y: 180, w: 540, h: 292, screen: { shows: "shader", of: made.id, feeds: pond.feeds } }),
        part("button", { x: 60, y: 496, w: 244, h: 60, label: "under water", size: 18, style: "soft", dests: [to(of, "tone.cutoff", 0.9, 0.12, { smooth: 0.4 }), to(of, "wah.cutoff", 0.5, 0.08, { smooth: 0.4 })], stays: true }),
        part("knob", { x: 420, y: 54, w: 80, h: 104, style: "metal", label: "detail", size: 14, dests: [to(of, made.id + ".detail")] }),
        part("switch", { x: 540, y: 60, w: 60, h: 96, style: "lever", label: "wide echo", size: 13, dests: [to(of, "echo.amount", 0.1, 0.6)] }),
      ]),
    ],
  }));
};
