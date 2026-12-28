// A front panel made from what is in the case. What somebody would reach for first
// is on it, with a name and where it stands now, and each instrument has a page.
import { inputs, find, title, type Group, type Knob, type Patch } from "../patch/graph";
import { blankCase, part, type Case, type Part } from "./case";
import { lanesIn } from "./draft";
import { dialsIn, KNOBS, pedal, players, stepsOf, type Dial } from "./portable";
import { portsOf } from "./ports";
import { settings } from "./settings";
import { layers } from "./signal";
import { friendly, wired } from "./wires";

/** How gladly somebody would have it under their hand. */
const liked: Record<string, number> = {
  "macro/value": 120, "filter/cutoff": 110, "tone/m_1": 100, "tone/m_2": 92, "tone/m_3": 66, "filter/bite": 80, "delay/amount": 76, "space/amount": 75, "drive/amount": 74,
  "synth/release": 70, "synth/attack": 64, "synth/fm": 60, "sampler/ring": 60, "drum/tune": 60, "drum/length": 58, "own/speed": 58, "own/start": 50, "delay/repeats": 56, "chorus/amount": 54, "chorus/drift": 54, "phaser/depth": 54, "phaser/rate": 46, "tremolo/depth": 54,
  "bend/wobble": 48, "pump/push": 52, "drums/swing": 56, "stereo/place": 34, "drive/bits": 40, "space/size": 38, "synth/wave": 42, "filter/snap": 36, "lfo/bars": 30, "euclid/pulses": 44, "chance/keep": 42,
};
export const liking = (d: Dial) => liked[d.n.type + "/" + d.key] ?? (d.key === "level" ? 50 : d.param.mod ? 24 : 0);
/** What to have on the panel, at the most `most`, in the order the sound goes. */
export function suggested(p: Patch, g: Group, most = KNOBS, among: string[] = g.members): Dial[] {
  const order = layers(p, g).map((k) => k.id),
    all = dialsIn(p, g).filter((d) => among.includes(d.node) && liking(d) > 0 && !inputs(p, d.node, d.key).length);
  return all.sort((a, b) => liking(b) - liking(a)).slice(0, most).sort((a, b) => order.indexOf(a.node) - order.indexOf(b.node));
}
export const asKnobs = (list: Dial[]): Knob[] => list.map((d) => ({ node: d.node, key: d.key }));
export const withKnobs = (p: Patch, id: string): Patch => ({ ...p, groups: p.groups!.map((g) => (g.id === id ? { ...g, knobs: asKnobs(suggested(p, g)) } : g)) });

/** What belongs to this instrument alone: what plays and moves it, and what it goes through. */
function chainOf(p: Patch, g: Group, voice: string): Set<string> {
  const mine = new Set([voice]),
    has = (id: string) => g.members.includes(id);
  for (const id of mine) for (const c of p.cables) if (c.from === id && c.port === "in" && has(c.to)) mine.add(c.to);
  for (const id of [...mine]) {
    const back = [id];
    for (const b of back) for (const c of inputs(p, b)) if (has(c.from) && !mine.has(c.from) && !players(p, g).some((n) => n.id === c.from)) (mine.add(c.from), back.push(c.from));
  }
  return mine;
}
const names = (list: Dial[]) => {
  const said = list.map(friendly);
  return list.map((d, i) => (said.filter((s) => s === said[i]).length > 1 ? `${title(d.n)} ${d.label}`.slice(0, 60) : said[i]));
};
/** A grid of knobs with their names. What stands for how loud it is gets a knob as well. */
function knobs(list: Dial[], x: number, y: number, across: number, size: number, page: string, wide = 20): Part[] {
  const said = names(list);
  return list.map((d, i) => part("knob", { x: x + (i % across) * (size + wide), y: y + Math.floor(i / across) * (size + 32), w: size, h: size + 20, label: said[i], page, dests: [wired(d)] }));
}
export function proposed(p: Patch, g: Group, theme = 0): Case {
  const { more } = settings[theme % settings.length],
    all = players(p, g);
  if (pedal(p, g)) {
    const list = suggested(p, g),
      [into, out] = (["in", "out"] as const).map((io) => portsOf(p, g).find((q) => q.io === io && q.kind === "sound")),
      across = Math.min(3, Math.max(1, list.length));
    return blankCase({ ...more, w: 340, h: 480, round: 22, parts: [
      ...knobs(list, (340 - across * 88 + 20) / 2, 40, across, 68, ""),
      part("label", { x: 30, y: 268, w: 280, h: 50, label: g.name, size: 32 }),
      ...(into ? [part("socket", { x: 262, y: 350, label: "in", port: { io: "in", node: into.node, key: into.key } })] : []),
      ...(out ? [part("socket", { x: 24, y: 350, label: "out", port: { io: "out", node: out.node, key: out.key } })] : []),
    ] });
  }
  const chains = all.map((n) => chainOf(p, g, n.id)),
    shared = g.members.filter((id) => chains.filter((c) => c.has(id)).length > 1),
    many = all.length > 1,
    pages = many ? [...all.slice(0, 7).map((n, i) => ({ id: "v" + i, name: title(n).slice(0, 20) })), { id: "mix", name: "Mix" }] : [{ id: "a", name: "1" }],
    top = many ? 74 : 34,
    parts: Part[] = [];
  let tall = 0;
  if (many) pages.forEach((q, i) => parts.push(part("button", { x: 34 + i * (712 / pages.length), y: 22, w: 712 / pages.length - 8, h: 38, act: "page/" + q.id, label: q.name, size: 13, style: "soft" })));
  const list = all.length ? all.slice(0, 7) : [undefined];
  list.forEach((n, i) => {
    const page = many ? pages[i].id : "",
      among = many ? [...chains[i]].filter((id) => !shared.includes(id)) : g.members,
      steps = n && stepsOf(p, g, n),
      drums = n?.type === "drums",
      dials = suggested(p, g, 8, among),
      act = (act: string, label: string, x: number, w: number) => part("button", { act, label, x, y: y - 46, w, h: 36, size: 11, page });
    parts.push(part("display", { x: 34, y: top, w: 250, h: 156, page, screen: { shows: drums ? "level" : "little" } }), ...knobs(dials, 318, top, 4, 54, page, 50));
    let y = top + 218;
    parts.push(part("label", { x: 34, y: y - 50, w: 330, h: 42, label: many && n ? title(n) : g.name, size: 28, page }));
    if (n) parts.push(...(steps ? [act("write", "write", 500, 64)] : []), ...(drums ? [] : [act("hold", "hold", 572, 64), act("down", "-", 644, 48), act("up", "+", 698, 48)]));
    if (steps) {
      const h = drums ? 176 : 62;
      parts.push(part("sequencer", { x: 34, y, w: 712, h, page, tools: drums ? ["step", "force"] : ["step", "note"], lanes: drums ? lanesIn(p, g).filter((l) => l.node === n!.id) : [{ node: steps.id, row: 0 }] }));
      y += h + 16;
    }
    if (n) {
      const h = drums ? 96 : 124;
      parts.push(drums ? part("pads", { x: 34, y, w: 712, h, page, play: { node: many ? n.id : "", steps: [0], row: 0, octave: 0, cols: 5, rows: 1 } }) : part("keys", { x: 34, y, w: 712, h, page, play: { node: many ? n.id : "", steps: [0], row: 0, octave: 0, cols: 2, rows: 1 } }));
      y += h;
    }
    tall = Math.max(tall, y + 32);
  });
  if (many) {
    const level = (id: string) => dialsIn(p, g).find((d) => d.node === id && d.key === "level");
    all.slice(0, 7).forEach((n, i) => { const d = level(n.id); if (d) parts.push(part("fader", { x: 44 + i * 82, y: top + 10, w: 54, h: tall - top - 60, label: title(n).slice(0, 16), page: "mix", dests: [wired(d)] })); });
    const x = 60 + all.length * 82;
    parts.push(part("display", { x, y: top, w: 746 - x, h: 150, page: "mix", screen: { shows: "wave" } }), ...knobs(suggested(p, g, 8, shared), x, top + 180, Math.max(1, Math.floor((746 - x) / 90)), 58, "mix", 32));
  }
  // Cheeks of wood or metal stand outside what is on the panel.
  const cheeks = more.sides && more.sides !== "none" ? 24 : 0;
  return blankCase({ ...more, w: 780 + cheeks * 2, h: Math.max(320, tall), pages, parts: parts.map((k) => ({ ...k, x: k.x + cheeks })) });
}
/** The panel is as Phase would have made it, so it can follow when something is added. */
export const untouched = (p: Patch, g: Group) => !g.look?.case && JSON.stringify(g.knobs) === JSON.stringify(asKnobs(suggested(p, g)));
