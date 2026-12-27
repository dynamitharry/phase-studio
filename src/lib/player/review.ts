// Everything that would leave this browser with a player, found before it does.
// Nothing is guessed away: what cannot be told is said, by name.
import { find, title, type Patch } from "../patch/graph";
import { instrumentOf, modules } from "../patch/modules";
import type { Project } from "../projects";
import { patchesIn } from "../song/model";
import type { Right } from "./show";

export type Kind = "sound" | "picture" | "film" | "model";
export type Own = { kind: Kind; name: string; /** The modules that use it. */ by: string[]; missing: boolean; key: string };
export type Known = { sounds: string[]; pictures: string[]; films: string[]; models: string[]; library: (name: string) => string[] };
export type Review = {
  own: Own[];
  /** Sounds from the free library, and how many recordings each one has. */
  library: { name: string; by: string[]; files: number }[];
  /** Addresses that the code asks for by itself. */
  requests: string[];
  /** Code that somebody wrote by hand: a whole project, or the modules that hold it. */
  written: string[];
  /** What Player cannot do. */
  unsupported: string[];
  includes: string[];
  /** Changes whenever the written code does. */
  mark: string;
};
/** A short name for a text, so that what was read once has to be read again when it changes. */
export function markOf(text: string) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36) + "-" + text.length.toString(36);
}
const uniq = <T>(list: T[]) => [...new Set(list)];
export function review(p: Project, known: Known): Review {
  const parts: { code: string; patch?: Patch }[] = [p, ...p.scenes].map(({ code, patch }) => ({ code, patch: patch && patch.code === code ? patch : undefined })),
    code = parts.map((k) => k.code).join("\n"),
    own = new Map<string, Own>(),
    named = (n: Patch["nodes"][number]) => title(n) + (n.name ? ` (${modules[n.type].title})` : ""),
    put = (kind: Kind, name: string, by: string, missing: boolean) => {
      const key = kind + "/" + name,
        o = own.get(key) ?? { kind, name, by: [], missing, key };
      if (by && !o.by.includes(by)) o.by.push(by);
      own.set(key, o);
    };
  const library = new Map<string, Set<string>>(),
    seek = (text: string, by: string) => {
      for (const word of uniq(text.match(/[A-Za-z_]\w*/g) ?? [])) {
        if (word.startsWith("own_")) put("sound", word, by, !known.sounds.includes(word));
        else if (known.library(word).length && new RegExp(`["'\`\\s,<\\[(]${word}["'\`\\s:,*>\\])]`).test(text)) library.set(word, (library.get(word) ?? new Set()).add(by));
      }
    };
  const written: string[] = [],
    unsupported: string[] = [];
  let hand = "";
  for (const { code, patch } of parts) {
    if (!patch) {
      if (code.trim()) (written.push("The code of the piece"), (hand += code));
      seek(code, "the code");
      continue;
    }
    for (const n of patchesIn(patch).flatMap((k) => k.nodes)) {
      const v = n.values,
        by = named(n);
      if (n.off) continue;
      if (n.type === "code") (written.push(by), (hand += v.code));
      if (n.type === "vPhoto" && v.image) put(known.films.includes(v.image) ? "film" : "picture", v.image, by, ![...known.films, ...known.pictures].includes(v.image));
      if (n.type === "vCamera") unsupported.push(`${by} asks for the camera. Player never does, so it shows nothing.`);
      for (const t of v.world?.things ?? []) if (!t.off && t.values?.model) put("model", t.values.model, `${by}, ${t.name}`, !known.models.includes(t.values.model));
      for (const k of v.lab?.nodes ?? []) {
        const file = k.values?.image;
        if (k.type === "image" && typeof file === "string" && file) put(known.films.includes(file) ? "film" : "picture", file, by, ![...known.films, ...known.pictures].includes(file));
        if (k.type === "camera") unsupported.push(`${by} asks for the camera. Player never does, so it sees nothing.`);
        if (k.type === "glsl") (written.push(by + ", GLSL"), (hand += k.values.code ?? ""));
      }
      if (typeof v.lab?.code === "string" && v.lab.code) (written.push(by + ", GLSL"), (hand += v.lab.code));
      // Only what the module says, and not the pictures that were drawn in it.
      const { world: _w, lab: _l, ...rest } = v;
      seek(JSON.stringify(rest), by);
      // Some are played under a friendlier name than the one they have in the library.
      if (n.type === "sampler") seek(`"${instrumentOf(v)}"`, by);
      if (n.type === "drums" && v.kit === "acoustic") seek('"bd sd cp hh oh"', by);
    }
  }
  const all = code + "\n" + hand,
    requests = uniq([...(all.match(/\b(?:https?|wss?):\/\/[^\s"'`)]+/g) ?? []), ...(all.match(/\bgithub:[^\s"'`)]+/g) ?? []), ...(hand.match(/\b(?:fetch|importScripts|WebSocket|XMLHttpRequest|import)\s*\(/g) ?? []).map((k) => "written code that calls " + k.replace(/\s*\($/, ""))]).filter((u) => !/^https?:\/\/www\.w3\.org\//.test(u));
  if (Object.keys(p.controls.bindings).length || p.surface?.controls.some((c) => c.midi || c.play?.midi)) unsupported.push("MIDI controllers and keyboards are not asked for in Player. Fingers and a mouse do the same things.");
  const inside = patchesIn(parts[0].patch).flatMap((k) => k.nodes),
    worlds = inside.filter((n) => n.type === "vWorld" && !n.off).length,
    labs = inside.filter((n) => n.type === "vShader" && !n.off).length,
    many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  if (worlds && inside.some((n) => n.type === "vWorld" && n.values.world?.quality === "high")) unsupported.push("A World is set to high quality. On a phone, press Lighter pictures if it stutters.");
  return {
    own: [...own.values()],
    library: [...library].map(([name, by]) => ({ name, by: [...by], files: known.library(name).length })),
    requests,
    written: uniq(written),
    unsupported: uniq(unsupported),
    includes: [
      p.patch && p.patch.code === p.code ? many(inside.length - patchesIn(p.patch).length, "module") : "written code",
      ...(p.surface?.controls.length ? [many(p.surface.controls.length, "control")] : []),
      ...(p.scenes.length ? [many(p.scenes.length, "scene")] : []),
      ...(p.space?.on ? ["a room"] : []),
      ...(worlds ? [many(worlds, "World")] : []),
      ...(labs ? [many(labs, "shader")] : []),
    ],
    mark: hand ? markOf(hand) : "",
  };
}
export type Problem = { text: string; key?: string };
/** What has to be settled before a file is made. */
export function problems(r: Review, rights: Record<string, Right>, left: string[], read: string): Problem[] {
  const out: Problem[] = [];
  for (const o of r.own) {
    if (left.includes(o.key)) continue;
    const name = o.name.replace(/^own_/, "");
    if (o.missing) out.push({ key: o.key, text: `${o.by.join(" and ")} needs the ${o.kind} “${name}”, which is not in this browser. Put it back in Patch, choose another, or leave it out.` });
    else if (!["mine", "allowed"].includes(rights[o.key])) out.push({ key: o.key, text: `Say whether the ${o.kind} “${name}” may be handed on.` });
  }
  if ((r.written.length || r.requests.length) && read !== r.mark + r.requests.join()) out.push({ text: "Read the code that was written by hand, and say that you have." });
  return out;
}
/** What is lost when a file stays at home, in plain words. */
export const without = (o: Own) =>
  o.kind === "sound" ? `${o.by.join(" and ") || "What plays it"} will be silent.` : o.kind === "model" ? `${o.by.join(" and ")} will have no shape.` : `${o.by.join(" and ")} will be empty.`;

/** The project as it goes out: nothing about whoever made it, and nothing about this browser. */
export function outgoing(p: Project): Record<string, unknown> {
  const { name, code, bpm, master, zoom, mode, controls, scenes, mix, patch, surface, space } = JSON.parse(JSON.stringify(p)) as Project,
    bare = <T extends { bindings?: unknown }>(c: T) => ({ ...c, bindings: {} });
  return {
    name, code, bpm, master, zoom, mode, mix, patch, space,
    controls: bare(controls),
    scenes: scenes.map((s) => ({ ...s, controls: bare(s.controls) })),
    ...(surface ? { surface: { ...surface, locked: true, controls: surface.controls.map(({ midi: _, ...c }) => (c.play ? { ...c, play: { ...c.play, midi: undefined } } : c)) } } : {}),
  };
}
export const moduleNamed = (p: Patch, id: string) => title(find(p, id)!);
