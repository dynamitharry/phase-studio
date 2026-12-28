// Everything a control can reach, by address. An address belongs to the thing
// itself and not to its name, so a new name breaks nothing.
import { fxNames, type Dial } from "../performance";
import type { Session } from "../session.svelte";
import type { Project } from "../projects";
import { find, inputs, place, placed, title, type Patch } from "../patch/graph";
import { moduleOf, shown, type Param } from "../patch/modules";
import { sourceIds } from "../space/engine";
import { HIGH, REACH } from "../space/room";
import { playable } from "../patch/hand";
import { link } from "./link";
import type { Control } from "./panel";
import { wordsFor } from "./words";

export type Target = {
  to: string;
  name: string;
  /** What it belongs to: a module, a track, the room. */
  of: string;
  group: "Music" | "Pictures" | "Mixer" | "Room" | "Everything";
  /** Where it stands now, 0 to 1. Nothing when nobody has decided. */
  get: () => number | undefined;
  set: (u: number) => void;
  show: (u: number) => string;
  /** Something else moves it, and wins over a hand. */
  moved?: string;
  /** What else somebody could call it. */
  words?: string;
  /** The slider that it turns. Without one the patch has to be written anew. */
  key?: () => string | undefined;
};
const percent = (u: number) => Math.round(u * 100) + "%",
  metres = (u: number) => (u * 2 * REACH - REACH).toFixed(1) + " m";
/** A knob of a module that a hand can turn: a number, and for sounds one that may move while it plays. */
export const open = (type: string, image: boolean, a: Param) => !a.options && a.min !== undefined && a.max !== undefined && (image || type === "screen" || !!a.mod);
/** The names of the knobs that code gives, with a number where two are called the same. */
export const dialNames = (dials: Dial[]) => dials.map((d, i) => d.label + "/" + dials.slice(0, i).filter((o) => o.label === d.label).length);

export function targetsOf(p: Project, m: Session): Target[] {
  const out: Target[] = [
    { to: "master", name: "Volume", of: "Everything", group: "Everything", get: () => p.master / 100, set: (u) => (p.master = Math.round(u * 100)), show: percent },
    ...(p.scenes.length ? [{ to: "glide", name: "Glide", of: "Between two scenes", group: "Everything" as const, get: () => m.glideAt, set: (u: number) => m.nudge(u), show: percent }] : []),
  ];
  const { patch } = p,
    own = !!patch && patch.code === p.code;
  if (own) for (const n of patch.nodes) out.push(...nodeTargets(p, m, patch, n.id));
  else
    dialNames(m.dials).forEach((name, i) => {
      const d = m.dials[i];
      out.push({ to: "dial/" + name, name: d.label === "Slider" ? "Slider " + (i + 1) : d.label, of: "Code", group: "Music", get: () => (p.controls.values[d.key] - d.min) / (d.max - d.min), set: (u) => m.dial(d.key, d.min + (d.max - d.min) * u), key: () => d.key, show: (u) => String(+(d.min + (d.max - d.min) * u).toFixed(3)) });
    });
  const ids = own ? sourceIds(patch) : {};
  for (const t of m.tracks) {
    const base = own ? "channel/" + ids[t.name] : "track/" + t.name;
    out.push({ to: base, name: "Volume", of: t.name, group: "Mixer", get: () => (p.mix[t.id]?.volume ?? 0) / 100, set: (u) => p.mix[t.id] && (p.mix[t.id].volume = Math.round(u * 100)), show: percent });
    for (const k of fxNames)
      out.push({ to: base + "/" + k, name: k, of: t.name, group: "Mixer", get: () => p.controls.fx[t.id]?.[k], set: (u) => ((p.controls.fx[t.id] ??= {})[k] = u), show: percent });
  }
  const { space } = p;
  if (space) {
    const add = (to: string, name: string, of: string, get: () => number, set: (u: number) => void, show: (u: number) => string) => out.push({ to: "space/" + to, name, of, group: "Room", get, set, show });
    const l = () => p.space!.listener,
      across = (v: number) => (v + REACH) / 2 / REACH,
      back = (u: number) => u * 2 * REACH - REACH;
    add("walk/x", "Walk sideways", "Listener", () => across(l().at[0]), (u) => (l().at[0] = back(u)), metres);
    add("walk/z", "Walk ahead", "Listener", () => across(l().at[2]), (u) => (l().at[2] = back(u)), metres);
    add("turn", "Turn around", "Listener", () => (((l().turn / 360 + 0.5) % 1) + 1) % 1, (u) => (l().turn = (u - 0.5) * 360), (u) => Math.round((u - 0.5) * 360) + "°");
    const r = () => p.space!.room;
    add("room/amount", "How much room", "Room", () => r().amount, (u) => (r().amount = u), percent);
    add("room/decay", "How long it rings", "Room", () => (r().decay - 0.1) / 7.9, (u) => (r().decay = 0.1 + u * 7.9), (u) => (0.1 + u * 7.9).toFixed(1) + " s");
    add("room/size", "Size", "Room", () => (r().size - 2) / 38, (u) => (r().size = 2 + u * 38), (u) => Math.round(2 + u * 38) + " m");
    add("room/absorb", "Softness", "Room", () => r().absorb, (u) => (r().absorb = u), percent);
    for (const s of space.sources) {
      const of = own ? (find(patch, s.id) ? title(find(patch, s.id)!) : "") : s.id,
        it = () => p.space!.sources.find((k) => k.id === s.id)!,
        led = s.on ? "Hangs on something in a World" : s.path ? "Follows a path" : undefined;
      if (!of) continue;
      add("at/" + s.id + "/x", "Sideways", of, () => across(it().at[0]), (u) => (it().at[0] = back(u)), metres);
      add("at/" + s.id + "/y", "Height", of, () => it().at[1] / HIGH, (u) => (it().at[1] = u * HIGH), (u) => (u * HIGH).toFixed(1) + " m");
      add("at/" + s.id + "/z", "Ahead", of, () => across(it().at[2]), (u) => (it().at[2] = back(u)), metres);
      if (led) for (const t of out.slice(-3)) t.moved = led;
    }
  }
  return out;
}
function nodeTargets(p: Project, m: Session, patch: Patch, id: string): Target[] {
  const n = find(patch, id)!,
    made = m.made();
  if (n.off) return [];
  if (n.type === "macro") {
    const d = () => m.dials.find((k) => k.label === made?.macros[id]);
    return [{ to: `node/${id}/value`, name: title(n), of: "Macro", group: "Music", get: () => (d() ? p.controls.values[d()!.key] : n.values.value), set: (u) => d() && m.dial(d()!.key, u), key: () => d()?.key, show: percent }];
  }
  const image = moduleOf(n).out === "image" || n.type === "screen";
  return moduleOf(n)
    .params.filter((a) => open(n.type, image, a))
    .map((a): Target => {
      const key = `node/${id}/${a.key}`,
        c = inputs(patch, id, a.key)[0],
        d = () => m.dials.find((k) => k.label === m.made()?.open[id + "/" + a.key]);
      return {
        to: key,
        name: a.full ?? a.label,
        of: title(n),
        words: wordsFor(n, a.key),
        group: image ? "Pictures" : "Music",
        get: () => {
          const dial = d();
          return (dial ? p.controls.values[dial.key] : p.controls.values[key]) ?? place(a, n.values[a.key]);
        },
        // Until the code has been written anew there is no slider to turn, and the value waits.
        set: (u) => {
          const dial = d();
          if (dial) m.dial(dial.key, u);
          else if (image) m.sight(key, u);
        },
        key: () => d()?.key ?? (image ? key : undefined),
        show: (u) => shown(a, placed(a, u)),
        ...(c && !c.how && !c.off ? { moved: title(find(patch, c.from)!) + " moves it" } : {}),
      };
    });
}
/** What is really heard or seen, also when something else moves it. */
export function actual(t: Target): number | undefined {
  if (t.to.startsWith("node/")) {
    const [, id, key] = t.to.split("/");
    return link.actual(id, key) ?? t.get();
  }
  return t.get();
}
export type Tie = { /** Shorter than a sentence: what it does with the other end. */ verb: string; name: string; of?: string; /** How many more there are. */ more: number; state: "tied" | "free" | "lost" };
/** What a control is connected to, in a few words. A text is not connected to anything. */
export function tieOf(c: Control, p: Project, targets: Map<string, Target>): Tie | undefined {
  const free = (name = "Not connected"): Tie => ({ verb: "", name, more: 0, state: "free" }),
    lost = (name: string): Tie => ({ verb: "", name, more: 0, state: "lost" }),
    tie = (verb: string, name: string, of?: string, more = 0): Tie => ({ verb, name, of, more, state: "tied" });
  if (c.type === "text") return;
  if (c.type === "portable") {
    const g = p.patch?.groups?.find((g) => g.id === c.of && g.look);
    return g ? tie("Plays", g.name) : c.of ? lost("Its portable is gone") : free();
  }
  if (c.type === "pads" || c.type === "keys") {
    const n = c.play?.node && p.patch ? playable(p.patch).find((n) => n.id === c.play!.node) : undefined;
    return n ? tie("Plays", title(n)) : c.play?.node ? lost("Its instrument is gone") : free();
  }
  if (c.type === "monitor") {
    if (c.show === "module") {
      const n = c.of && p.patch ? find(p.patch, c.of) : undefined;
      return n ? tie("Shows", title(n)) : c.of ? lost("Its picture is gone") : free();
    }
    return tie("Shows", (c.show ?? "picture") === "picture" ? "the picture" : c.of?.replace(/^track:/, "") || "everything", c.show === "scope" ? "as a wave" : c.show === "meter" ? "as a level" : undefined);
  }
  if (c.type === "scenes") return p.scenes.length ? tie("Launches", c.scenes?.length ? c.scenes.join(", ") : "every scene") : free("No scenes yet");
  if (c.type === "glide") return p.scenes.length > 1 ? tie("Glides", "between two scenes") : free("Needs two scenes");
  if (!c.dests.length) return free();
  const gone = c.dests.filter((d) => !targets.has(d.to));
  if (gone.length) return lost(gone.length === c.dests.length ? "Has lost what it moves" : "Has lost " + gone.length + " of " + c.dests.length);
  const t = targets.get(c.dests[0].to)!;
  return tie("Moves", t.name, t.of, c.dests.length - 1);
}
/** What an address was about, when it leads nowhere any more. */
export function lostName(to: string): string {
  const [kind, ...rest] = to.split("/");
  return kind === "node" ? `a module that is gone (${rest[1]})` : kind === "channel" ? "a channel that is gone" : kind === "track" ? `the track ${rest[0]}` : kind === "dial" ? `the slider ${rest[0]}` : kind === "space" ? "something in a room that is gone" : to;
}
