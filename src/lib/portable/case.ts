// A case that somebody has designed: its shell, its pages and what sits on them.
// Plain data, small enough to go along in a project, on the shelf and in a file.
// What a part turns is written as on a panel, with a range of its own.
import { cleanedDests, type Dest } from "../panel/panel";

export const VERSION = 1,
  MOST_PARTS = 160,
  MOST_PAGES = 8,
  MOST_LANES = 12;
export const shapes = { box: "Box", cut: "Cut corners", arch: "Round top", wedge: "Wedge", bite: "One round corner" } as const;
export const materials = { plastic: "Plastic", metal: "Brushed metal", wood: "Wood", glass: "Glass" } as const;
export const sides = { none: "None", wood: "Wood", metal: "Metal", rubber: "Rubber" } as const;
export const screws = { none: "None", slot: "Slotted", cross: "Cross", hex: "Hex", rivet: "Rivets" } as const;
/** The same two typefaces all through, set in ways that look like different makers. */
export const faces: Record<string, { title: string; css: string; more: string }> = {
  wide: { title: "Wide", css: "850 1em/1.05 var(--display)", more: "font-stretch:140%" },
  narrow: { title: "Narrow", css: "700 1em/1.05 var(--display)", more: "font-stretch:60%;letter-spacing:.02em" },
  capitals: { title: "Capitals", css: "650 .84em/1.1 var(--display)", more: "font-stretch:110%;text-transform:uppercase;letter-spacing:.16em" },
  mono: { title: "Machine", css: "600 .92em/1.15 var(--mono)", more: "letter-spacing:-.01em" },
  slant: { title: "Slanted", css: "800 1em/1.05 var(--display)", more: "font-stretch:105%;font-style:normal;display:inline-block;transform:skewX(-10deg)" },
};
export type Shape = keyof typeof shapes;
export type Material = keyof typeof materials;
export type Sides = keyof typeof sides;
export type Screws = keyof typeof screws;
export type Type = "knob" | "fader" | "button" | "switch" | "pads" | "keys" | "display" | "sequencer" | "label" | "socket" | "plate" | "sense" | "answer";
export const types: { type: Type; title: string; says: string; w: number; h: number; least: [number, number]; styles: Record<string, string> }[] = [
  { type: "knob", title: "Knob", says: "Turns one thing or many", w: 64, h: 84, least: [28, 28], styles: { cap: "Cap", metal: "Spun metal", pointer: "Pointer", ring: "Ring of light" } },
  { type: "fader", title: "Fader", says: "The same, on a long track. Lay it down by making it wide", w: 44, h: 150, least: [24, 24], styles: { cap: "Cap", block: "Block", slim: "Slim" } },
  { type: "button", title: "Button", says: "On while you hold it, or until you press again", w: 60, h: 44, least: [20, 20], styles: { soft: "Soft", round: "Round", lamp: "With a lamp", foot: "Foot switch" } },
  { type: "switch", title: "Switch", says: "Stands in two to five places", w: 44, h: 76, least: [24, 24], styles: { lever: "Lever", slide: "Slide", turn: "Selector" } },
  { type: "pads", title: "Pads", says: "Play drums, or the scale", w: 330, h: 100, least: [40, 40], styles: { rubber: "Rubber", glow: "Lit from below", tile: "Tiles" } },
  { type: "keys", title: "Keys", says: "Black and white keys", w: 480, h: 130, least: [160, 60], styles: { round: "Rounded", piano: "Piano", flat: "Flat" } },
  { type: "display", title: "Display", says: "A small screen", w: 220, h: 100, least: [40, 24], styles: { bezel: "In a frame", flush: "Flush", round: "Round" } },
  { type: "sequencer", title: "Sequencer", says: "Steps, in rows, in a ring or in a square", w: 560, h: 200, least: [150, 40], styles: { soft: "Rubber", lamp: "Lamps", flat: "Flat" } },
  { type: "label", title: "Label", says: "Printed words", w: 160, h: 34, least: [16, 10], styles: { print: "Printed", plate: "On a plate", tape: "On tape" } },
  { type: "socket", title: "Socket", says: "Where a cable goes in or out", w: 54, h: 66, least: [30, 30], styles: { jack: "Large", mini: "Small" } },
  { type: "plate", title: "Plate", says: "A field, a line or holes for a speaker", w: 200, h: 100, least: [4, 2], styles: { field: "Field", sunk: "Sunk", line: "Outline", stripes: "Stripes", holes: "Speaker holes" } },
];
/** What is only on the telephone of a role: one of its controls, and a place where the world answers. */
export const phoneTypes: typeof types = [
  { type: "sense", title: "Control", says: "What the player's hand does", w: 362, h: 260, least: [64, 48], styles: { soft: "Filled", line: "Outline", bare: "Nothing but the mark" } },
  { type: "answer", title: "Answer", says: "Lights up when the world answers, and says what came of it", w: 362, h: 54, least: [64, 24], styles: { line: "Words", light: "A light" } },
];
export const typeOf = (type: Type) => [...types, ...phoneTypes].find((k) => k.type === type)!;

/** One row of steps: a Steps module, or one drum of a kit. */
export type Lane = { node: string; row: number };
export const forms = { rows: "Rows", ring: "Rings", grid: "Square" } as const;
export type Form = keyof typeof forms;
/** What a finger does to a step. */
export const tools = { step: "On", force: "Force", chance: "Chance", ratchet: "Ratchet", note: "Note", length: "Length", time: "Time" } as const;
export type Tool = keyof typeof tools;
export const pictures = { little: "Somebody who lives there", wave: "Wave", level: "Level", notes: "Notes", shader: "Animation from Shader Lab" } as const;
/** What a knob of an animation can follow. A control on the case is written as part/<id>. */
export const sources = { note: "Pitch of the last note", strike: "Every note", held: "While a key is down", step: "Which step", on: "A step that sounds", beat: "Through the beat", bar: "Through the bar", level: "How loud it is" } as const;
export type Screen = {
  shows: keyof typeof pictures;
  /** The Shader module that paints it. It is one of the modules in the case. */
  of?: string;
  /** What moves the knobs of the animation. The others stand where they stand in the module. */
  feeds?: Record<string, string>;
  /** Painted seldom and small, also when there is time for more. */
  saver?: boolean;
};
export type Fingers = { node: string; steps: number[]; row: number; octave: number; cols: number; rows: number };
export type Part = {
  id: string;
  type: Type;
  /** On which page. Without a name it is on all of them. */
  page: string;
  x: number;
  y: number;
  w: number;
  h: number;
  style: string;
  label: string;
  /** Where the label is printed. */
  at: "below" | "above" | "in" | "none";
  size: number;
  colour?: string;
  face?: string;
  turned?: number;
  dests: Dest[];
  stays?: boolean;
  home?: number;
  stops?: number;
  /** On the telephone of a role: which of its controls this is. */
  sense?: string;
  /** What a player reads here in each state of the role. Without it, it says what it says. */
  says?: { rest?: string; held?: string; paused?: string };
  /** A button that does something to the machine: page/<id>, hold, up, down, write, rest or silence. */
  act?: string;
  play?: Fingers;
  lanes?: Lane[];
  form?: Form;
  cols?: number;
  tools?: Tool[];
  screen?: Screen;
  port?: { io: "in" | "out"; node: string; key: string };
};
export type Case = {
  version: 1;
  w: number;
  h: number;
  shape: Shape;
  round: number;
  material: Material;
  sides: Sides;
  screws: Screws;
  /** Shell, print, light, key, and the glass and ink of the screens. */
  shell: string;
  print: string;
  light: string;
  key: string;
  glass: string;
  ink: string;
  face: string;
  /** The grain and the scratches. No two are the same. */
  seed: number;
  wear: number;
  pages: { id: string; name: string }[];
  /** In the order they lie on each other, the lowest first. */
  parts: Part[];
};
export const acts: Record<string, string> = { hold: "Hold the keys", up: "An octave up", down: "An octave down", write: "Write what is played", rest: "Leave a step empty", silence: "Silence" };
export const newId = () => "p" + Math.random().toString(36).slice(2, 8);
export const seeded = () => 1 + Math.floor(Math.random() * 99999);

export const blankCase = (more: Partial<Case> = {}): Case => ({
  version: 1, w: 780, h: 460, shape: "box", round: 26, material: "plastic", sides: "none", screws: "cross",
  shell: "#d9d3c4", print: "#26241f", light: "#ff5b2e", key: "#f7f3e8", glass: "#16190f", ink: "#c9f26b", face: "wide", seed: seeded(), wear: 0.2,
  pages: [{ id: "a", name: "1" }], parts: [], ...more,
});
export function part(type: Type, more: Partial<Part> = {}): Part {
  const k = typeOf(type);
  return {
    id: newId(), type, page: "", x: 0, y: 0, w: k.w, h: k.h, style: Object.keys(k.styles)[0], label: "", at: ["label", "plate", "display", "sequencer", "keys", "pads"].includes(type) ? "none" : type === "button" ? "in" : "below", size: type === "label" ? 18 : 12, dests: [],
    ...(type === "display" ? { screen: { shows: "little" as const } } : {}),
    ...(type === "sequencer" ? { lanes: [], form: "rows" as const, cols: 16, tools: Object.keys(tools) as Tool[] } : {}),
    ...(type === "pads" || type === "keys" ? { play: { node: "", steps: [0], row: 0, octave: 0, cols: type === "pads" ? 5 : 2, rows: 1 } } : {}),
    ...(type === "switch" ? { stops: 2 } : {}),
    ...more,
  };
}
export const onPage = (c: Case, page: string) => c.parts.filter((k) => !k.page || k.page === page);

/** The same case for modules with other names, as in a copy. What has no new name is kept, and shown as lost. */
export function rewired(c: Case, ids: Map<string, string>): Case {
  const of = (id: string) => ids.get(id) ?? id;
  return {
    ...c,
    parts: c.parts.map((k) => ({
      ...k,
      dests: k.dests.map((d) => {
        const [kind, id, ...key] = d.to.split("/");
        return kind === "node" ? { ...d, to: ["node", of(id), ...key].join("/") } : { ...d };
      }),
      ...(k.play ? { play: { ...k.play, node: of(k.play.node) } } : {}),
      ...(k.lanes ? { lanes: k.lanes.map((l) => ({ ...l, node: of(l.node) })) } : {}),
      ...(k.screen?.of ? { screen: { ...k.screen, of: of(k.screen.of) } } : {}),
      ...(k.port ? { port: { ...k.port, node: of(k.port.node) } } : {}),
    })),
  };
}

// --- from a file ----------------------------------------------------------------
const num = (v: any, a: number, b: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : or),
  whole = (v: any, a: number, b: number, or: number) => Math.round(num(v, a, b, or)),
  word = (v: any, most: number) => (typeof v === "string" ? v.slice(0, most) : ""),
  hex = (v: any, or: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : or),
  one = <T extends string>(v: any, of: Record<T, unknown>, or: T): T => (typeof v === "string" && Object.hasOwn(of, v) ? (v as T) : or),
  name = (v: any) => (typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? v : ""),
  list = (v: any): any[] => (Array.isArray(v) ? v : []);
export function cleanedCase(raw: any): Case | undefined {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.parts) || (raw.version !== undefined && !(raw.version >= 1))) return;
  const b = blankCase({ seed: 7 }),
    w = whole(raw.w, 160, 1400, b.w),
    h = whole(raw.h, 120, 1200, b.h),
    seen = new Set<string>(),
    fresh = (id: string) => id !== "" && !seen.has(id) && !!seen.add(id);
  const pages = list(raw.pages).filter((k) => fresh(name(k?.id))).slice(0, MOST_PAGES).map((k, i) => ({ id: k.id as string, name: word(k.name, 20) || String(i + 1) }));
  if (!pages.length) pages.push({ id: "a", name: "1" });
  seen.clear();
  return {
    version: 1, w, h,
    shape: one(raw.shape, shapes, "box"),
    round: whole(raw.round, 0, 140, b.round),
    material: one(raw.material, materials, "plastic"),
    sides: one(raw.sides, sides, "none"),
    screws: one(raw.screws, screws, "none"),
    shell: hex(raw.shell, b.shell), print: hex(raw.print, b.print), light: hex(raw.light, b.light), key: hex(raw.key, b.key), glass: hex(raw.glass, b.glass), ink: hex(raw.ink, b.ink),
    face: one(raw.face, faces, "wide"),
    seed: whole(raw.seed, 1, 99999, 7),
    wear: num(raw.wear, 0, 1, 0),
    pages,
    parts: list(raw.parts).filter((k) => [...types, ...phoneTypes].some((t) => t.type === k?.type) && fresh(name(k.id))).slice(0, MOST_PARTS).map((k) => cleanedPart(k, w, h, pages)),
  };
}
function cleanedPart(k: any, W: number, H: number, pages: Case["pages"]): Part {
  const t = typeOf(k.type),
    base = part(k.type),
    w = num(k.w, t.least[0], W, Math.min(W, t.w)),
    h = num(k.h, t.least[1], H, Math.min(H, t.h)),
    out: Part = {
      id: k.id, type: k.type,
      page: pages.some((q) => q.id === k.page) ? k.page : "",
      x: num(k.x, 0, W - w, 0), y: num(k.y, 0, H - h, 0), w, h,
      style: one(k.style, t.styles, base.style),
      label: word(k.label, 60),
      at: ["below", "above", "in", "none"].includes(k.at) ? k.at : base.at,
      size: num(k.size, 6, 160, base.size),
      dests: cleanedDests(k.dests).filter((d) => d.to.startsWith("node/")),
    };
  if (hex(k.colour, "")) out.colour = hex(k.colour, "");
  if (typeof k.face === "string" && Object.hasOwn(faces, k.face)) out.face = k.face;
  if (num(k.turned, -180, 180, 0)) out.turned = whole(k.turned, -180, 180, 0);
  if (k.stays) out.stays = true;
  if (typeof k.home === "number") out.home = num(k.home, 0, 1, 0.5);
  if (k.type === "switch") out.stops = whole(k.stops, 2, 5, 2);
  if (k.type === "button" && typeof k.act === "string" && (Object.hasOwn(acts, k.act) || pages.some((q) => k.act === "page/" + q.id))) out.act = k.act;
  if (k.type === "pads" || k.type === "keys") {
    const p = k.play ?? {},
      steps = list(p.steps).filter(Number.isFinite).slice(0, 6).map((v) => whole(v, -28, 28, 0));
    out.play = { node: name(p.node), steps: steps.length ? steps : [0], row: whole(p.row, 0, 4, 0), octave: whole(p.octave, -3, 3, 0), cols: whole(p.cols, 1, 8, base.play!.cols), rows: whole(p.rows, 1, 8, 1) };
  }
  if (k.type === "sequencer") {
    out.lanes = list(k.lanes).filter((l) => name(l?.node)).slice(0, MOST_LANES).map((l) => ({ node: l.node, row: whole(l.row, 0, 4, 0) }));
    out.form = one(k.form, forms, "rows");
    out.cols = whole(k.cols, 2, 64, 16);
    out.tools = Array.isArray(k.tools) ? [...new Set<Tool>(["step", ...k.tools.filter((q: any) => typeof q === "string" && Object.hasOwn(tools, q))])] : (Object.keys(tools) as Tool[]);
  }
  if (k.type === "display") {
    const s = k.screen ?? {},
      feeds = Object.entries(s.feeds && typeof s.feeds === "object" ? s.feeds : {}).filter(([a, v]) => /^[a-zA-Z]\w{0,23}$/.test(a) && typeof v === "string" && (Object.hasOwn(sources, v) || /^part\/[\w-]{1,40}$/.test(v))).slice(0, 12) as [string, string][];
    out.screen = { shows: one(s.shows, pictures, "little"), ...(name(s.of) ? { of: s.of } : {}), ...(feeds.length ? { feeds: Object.fromEntries(feeds) } : {}), ...(s.saver ? { saver: true } : {}) };
  }
  if (k.type === "sense") out.sense = /^[a-z][a-z0-9]{0,11}$/.test(k.sense) ? k.sense : "";
  if (k.says && typeof k.says === "object") { const says = Object.fromEntries((["rest", "held", "paused"] as const).flatMap((q) => (word(k.says[q], 60) ? [[q, word(k.says[q], 60)]] : []))); if (Object.keys(says).length) out.says = says; }
  if (k.type === "socket" && k.port && name(k.port.node) && name(k.port.key)) out.port = { io: k.port.io === "out" ? "out" : "in", node: k.port.node, key: k.port.key };
  return out;
}
