// What the timeline shows: a row for everything that can be placed, what is in it, what
// can move by itself, and why something is silent. Nothing in here changes anything.
import { events } from "../events";
import { colors } from "../tracks";
import { MIXER, channel, find, inputs, knob, placeIn, reaches, title, type Patch } from "../patch/graph";
import { groupsOf, origin } from "../patch/compile";
import { moduleOf, type Param } from "../patch/modules";
import { triggers } from "../patch/world/world";
import { endOf, laneOf, moves, patchesIn, sourceName, type Arrange, type Clip, type Cue } from "./model";

export type Row = {
  of: string;
  name: string;
  kind: "sound" | "picture" | "group" | "source";
  color: string;
  depth: number;
  /** What a group holds that has a row of its own. */
  inside: string[];
  /** The tracks that are heard from it, by the name they have in the studio's mixer. */
  labels: string[];
};
export type Labels = { source?: string; channel: string; label: string }[];
const hueOf = (labels: Labels, label?: string) => {
  const i = labels.findIndex((l) => l.label === label);
  return colors[i] ?? (i < 0 ? "#ff5d8f" : `hsl(${i * 137.5} 68% 71%)`);
};
/** The rows of a patch: its groups with what is in them, its channels and its pictures. */
export function rowsOf(p: Patch, labels: Labels, source?: string): Row[] {
  const mine = labels.filter((l) => l.source === source),
    channels = inputs(p, MIXER).map((c) => c.from),
    images = p.nodes.filter((n) => moduleOf(n).out === "image").map((n) => n.id),
    out: Row[] = [],
    used = new Set<string>();
  const one = (id: string, depth: number): Row => {
    used.add(id);
    const label = mine.find((l) => l.channel === id)?.label,
      sound = channels.includes(id);
    return { of: id, name: title(sound ? (find(p, id)!.name ? find(p, id)! : origin(p, id)) : find(p, id)!), kind: sound ? "sound" : "picture", color: hueOf(labels, label), depth, inside: [], labels: label ? [label] : [] };
  };
  for (const id of [...channels, ...images]) {
    if (used.has(id)) continue;
    const g = groupsOf(p, id)[0];
    if (!g) {
      out.push(one(id, 0));
      continue;
    }
    const inside = [...channels, ...images].filter((k) => !used.has(k) && groupsOf(p, k)[0] === g).map((k) => one(k, 1));
    out.push({ of: g.id, name: g.name, kind: "group", color: inside[0].color, depth: 0, inside: inside.map((r) => r.of), labels: inside.flatMap((r) => r.labels) }, ...inside);
  }
  return out;
}
/** The rows of a song: its patches. */
export const sourceRows = (p: Patch, labels: Labels): Row[] =>
  (p.song?.sources ?? []).map((s) => {
    const mine = labels.filter((l) => l.source === s.id).map((l) => l.label);
    return { of: s.id, name: sourceName(p.song!, s.id), kind: "source", color: hueOf(labels, mine[0]), depth: 0, inside: [], labels: mine };
  });

// --- values that can move ------------------------------------------------------------
export type Target = { to: string; label: string; param?: Param };
export function targetOf(p: Patch, to: string): Target | undefined {
  const [node, key] = to.split("/");
  if (["level", "pan"].includes(node)) return { to, label: node };
  const n = find(p, node),
    param = n && knob(p, { node, key });
  return n && param && { to, label: `${title(n)} · ${n.type === "macro" ? "amount" : (param.full ?? param.label)}`, param };
}
/** Everything in the chain of a row that has a value between two ends. */
export function targetsOf(p: Patch, row: Row): Target[] {
  const ends = row.kind === "group" ? row.inside : [row.of],
    out: Target[] = row.kind === "sound" ? [{ to: "level/" + row.of, label: "level" }, { to: "pan/" + row.of, label: "pan" }] : [];
  for (const n of p.nodes) {
    if (n.id === MIXER || n.type === "master" || !ends.some((e) => reaches(p, n.id, e))) continue;
    if (n.type === "macro") out.push(targetOf(p, n.id + "/value")!);
    else for (const a of moduleOf(n).params) if (!a.options && a.mod && a.min !== undefined) out.push(targetOf(p, n.id + "/" + a.key)!);
  }
  return out;
}
/** What cannot be moved from here, and what to do instead. */
export function outOfReach(p: Patch, row: Row): string[] {
  const list: string[] = [];
  const ends = row.kind === "group" ? row.inside : [row.of],
    near = p.nodes.filter((n) => ends.some((e) => reaches(p, n.id, e)));
  if (near.some((n) => moduleOf(n).params.some((a) => a.options && a.mod))) list.push("Values with named steps are set for a clip, under Different here.");
  if (p.nodes.some((n) => n.type === "master")) list.push("Master works on everything at once, and has no row.");
  if (near.some((n) => n.type === "vWorld")) list.push("Things and cameras inside a World move in its Director, which follows the sections.");
  if (near.some((n) => n.type === "landings" && n.values.from !== "take")) list.push("What lands in a World is played live, and is not known beforehand.");
  return list;
}

// --- cues ----------------------------------------------------------------------------
export type Cued = { label: string; make: Omit<Cue, "id" | "at"> };
export const cuesFor = (p: Patch): Cued[] =>
  p.nodes.flatMap((n): Cued[] => {
    if (n.type === "vWorld") return triggers(n.values.world).map((t) => ({ label: `${t.label} in ${title(n)}`, make: { node: n.id, kind: "strike", thing: t.port === "hit" ? "hit" : t.port.slice(4), force: 1 } }));
    if (n.type === "rules") return n.values.rules.states.map((s: any) => ({ label: `${title(n)} plays ${s.name}`, make: { node: n.id, kind: "state", state: s.id, length: 4 } }));
    if (moduleOf(n).out === "image" && moduleOf(n).inputs.some((i) => i.port === "hit")) return [{ label: `Strike ${title(n)}`, make: { node: n.id, kind: "strike", thing: "hit", force: 1 } }];
    return [];
  });
export function cueName(p: Patch, c: Cue): string {
  for (const one of patchesIn(p)) {
    const k = cuesFor(one).find(({ make }) => make.node === c.node && make.kind === c.kind && (c.kind === "strike" ? make.thing === c.thing : make.state === c.state));
    if (k) return k.label;
  }
  return "Something that is gone";
}

// --- silence -------------------------------------------------------------------------
/** Every reason that a row is not heard at a time, the outermost first. */
export function whySilent(p: Patch, a: Arrange | undefined, row: Row, at: number): string[] {
  const out: string[] = [];
  if (row.kind === "source") return laneOf(a, row.of).mode === "off" ? ["The patch is Off"] : laneOf(a, row.of).clips.some((c) => at >= c.start && at < endOf(c)) || laneOf(a, row.of).mode === "always" ? [] : ["No clip here"];
  for (const g of p.groups ?? []) {
    if (g.id !== row.of && !groupsOf(p, row.of).includes(g)) continue;
    if (g.mute) out.push(`${g.name} is muted`);
    if (g.id === row.of) continue;
    const l = laneOf(a, g.id);
    if (l.mode === "off") out.push(`${g.name} is Off`);
    else if (l.mode === "clips" && !l.clips.some((c) => at >= c.start && at < endOf(c))) out.push(`${g.name} has no clip here`);
  }
  const l = laneOf(a, row.of);
  if (l.mode === "off") out.push("The row is Off");
  else if (l.mode === "clips" && !l.clips.length) out.push("The row has no clips yet");
  else if (l.mode === "clips" && !l.clips.some((c) => at >= c.start && at < endOf(c))) out.push("No clip here");
  if (row.kind === "sound") {
    const m = channel(p, row.of),
      s = p.sections[placeIn(p.sections, at).index];
    if (m.mute) out.push("Muted in the mixer");
    else if (Object.values(p.channels).some((c) => c.solo) && !m.solo) out.push("Something else is solo");
    if (p.sections.length > 1 && m.rests.includes(placeIn(p.sections, at).index)) out.push(`Rests in section ${s.name}`);
    if (find(p, row.of)?.off) out.push("Bypassed in the patch");
  }
  return out;
}

// --- the notes in it --------------------------------------------------------------------
export type Mark = { s: number; e: number; p: number; v: number };
/** What the pattern that sounds will play, asked for one cycle at a time and kept. Asking changes nothing. */
export function tape() {
  let of: any;
  const cycles = new Map<number, Map<string, Mark[]>>();
  return {
    /** Another pattern plays now. Answers whether everything has to be asked again. */
    from(source: any) {
      if (source === of) return false;
      of = source;
      cycles.clear();
      return true;
    },
    has: (c: number) => cycles.has(c),
    at(c: number, cps: number): Map<string, Mark[]> {
      let known = cycles.get(c);
      if (known || !of) return known ?? new Map();
      known = new Map();
      try {
        for (const n of events(of, c, c + 1, cps)) {
          if (n.start < c - 1e-6) continue;
          const id = n.id?.replace(/^track:/, "") ?? "";
          if (!known.has(id)) known.set(id, []);
          known.get(id)!.push({ s: n.start, e: n.end, p: n.pitch, v: n.velocity });
        }
      } catch {}
      if (cycles.size > 2000) cycles.clear();
      cycles.set(c, known);
      return known;
    },
  };
}
/** The curves under a row, those beside the song and those that lie in its clips. */
export function curvesOf(p: Patch, a: Arrange | undefined, row: Row): { to: string; where: "song" | "clip" }[] {
  const mine = new Set(targetsOf(p, row).map((t) => t.to)),
    out = new Map<string, { to: string; where: "song" | "clip" }>();
  for (const c of a?.curves ?? []) if (mine.has(c.to)) out.set("song " + c.to, { to: c.to, where: "song" });
  for (const c of laneOf(a, row.of).clips) for (const k of c.curves ?? []) out.set("clip " + k.to, { to: k.to, where: "clip" });
  return [...out.values()];
}
/** What the hand has taken over. */
export const heldIn = (a: Arrange | undefined): string[] => [...new Set([...(a?.curves ?? []), ...(a?.lanes ?? []).flatMap((l) => l.clips.flatMap((c) => c.curves ?? []))].filter((c) => c.held && !c.off).map((c) => c.to))];
/** How a range is said: the cycle it begins in, and the one that it has ended before. */
export const cycleName = (t: number) => String(+(t + 1).toFixed(3));
export const rangeName = (c: Pick<Clip, "start" | "length">) => (Number.isInteger(c.start) && Number.isInteger(c.length) ? (c.length === 1 ? `cycle ${c.start + 1}` : `cycles ${c.start + 1}–${c.start + c.length}`) : `${cycleName(c.start)} to ${cycleName(c.start + c.length)}`);
export { moves };
