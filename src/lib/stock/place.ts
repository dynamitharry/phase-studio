// Where a thing from the library can go in the project that is open, and why not
// where it cannot.
import { patchesIn } from "../song/model";
import { copy, type Patch } from "../patch/graph";
import type { Project } from "../projects";
import { blankMachine, type Machine, type Piece } from "../motionlab/machine";
import { saysRule } from "../motionlab/words";
import { saysCond, moves, stateOf, type Rules } from "../patch/logic/rules";
import { find, title } from "../patch/graph";
import { moduleOf } from "../patch/modules";
import { kindOf as control } from "../panel/panel";
import { kindOf, type Desk, type Kind } from "./kinds";

export type Way = { to: "patch" | "panel" | "open" | "new" | "code"; label: string; /** Why it does not fit here. */ not?: string };
export function ways(kind: Kind, p: Project | undefined): Way[] {
  if (kind === "project") return [{ to: "open", label: "Open it" }];
  const written = p && !p.patch && p.code.trim(),
    changed = p?.patch && p.patch.code !== p.code,
    not = !p ? "No project is open." : written ? `“${p.name}” is written in code and has no patch to put it in.` : changed ? `The code of “${p.name}” has been changed by hand, so its patch waits.` : undefined;
  const fresh: Way = { to: "new", label: "Start a project with it" };
  if (kind === "panel") return [{ to: "panel", label: "Use it for this project", ...(not ? { not: not.replace(" to put it in", " for it to play") } : {}) }, { ...fresh, label: "Open it with its own patch" }];
  return [{ to: "patch", label: "Put it in the patch", ...(not ? { not } : {}) }, ...(kind === "sound" && not ? [{ to: "code" as const, label: "Put it in the code" }] : []), fresh];
}

// --- what is inside, before it is anywhere ------------------------------------------------
/** The rules, as they would be said out loud. */
export const rulesInWords = (r: Rules): string[] => [
  ...r.states.map((s) => `${s.name}: ${moves[s.plays].label}.`),
  ...r.rules.map((q) => `When ${q.when.map((c) => saysCond(r, c)).join(" and ") || "it likes"}, go to ${q.to.map(([id]) => stateOf(r, id)?.name ?? "?").join(" or ")}.`),
  ...(stateOf(r, r.otherwise) ? [`Otherwise ${stateOf(r, r.otherwise)!.name}.`] : []),
];
/** A machine or a part of one: what is in it, and each rule as a sentence. */
export const machineInWords = (d: Machine | Piece): string[] => {
  const m: Machine = "version" in d && "groups" in d ? d : { ...blankMachine(), parts: d.parts, rules: d.rules, outs: d.outs, knobs: (d as Piece).dials ?? [] };
  return [...(m.about ? [m.about] : []), ...m.rules.map((r) => saysRule(m, r))];
};
/** Each control, and what it moves. */
export const panelInWords = (d: Desk): string[] =>
  d.surface.controls.map((c) => {
    const p = d.patch as Patch | undefined,
      n = c.play?.node && p ? find(p, c.play.node) : undefined,
      ends = c.dests.map((e) => {
        const [k, id, key] = e.to.split("/"),
          m = k === "node" && p ? find(p, id) : undefined;
        return m ? `${moduleOf(m).params.find((a) => a.key === key)?.label ?? key} of ${title(m)}` : k === "node" ? "a module that is not here" : e.to;
      }),
      g = c.type === "portable" ? p?.groups?.find((k) => k.id === c.of) : undefined;
    return `${control(c.type).title}${c.label ? " “" + c.label + "”" : ""}${g ? ": " + g.name : n ? ": plays " + title(n) : ""}${ends.length && c.type !== "portable" ? ": " + ends.join(", ") : ""}`;
  });
/** What a project has in it, counted. */
export function projectInWords(p: Project): string[] {
  const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`,
    patch = p.patch && p.patch.code === p.code ? p.patch : undefined;
  return [
    patch ? `${patch.song ? `A song of ${many(patch.song.sources.length, "patch").replace("patchs", "patches")}, ` : ""}${many(patchesIn(patch).reduce((n, k) => n + k.nodes.length - 1, 0), "module")} in a patch, ${p.bpm} BPM, ${patch.key.root} ${patch.key.mode}.` : `Written in code, ${p.bpm} BPM.`,
    ...(patch?.groups?.some((g) => g.look) ? [`Portables: ${patch.groups.filter((g) => g.look).map((g) => g.name).join(", ")}.`] : []),
    ...(p.scenes.length ? [`Scenes: ${p.scenes.map((s) => s.name).join(", ")}.`] : []),
    ...(p.surface?.controls.length ? [`A panel with ${many(p.surface.controls.length, "control")}.`] : []),
    ...(p.space?.on ? ["A room."] : []),
  ];
}
/** What Strudel code does not say, so that nobody is surprised. */
export function lostInCode(p: Project, own: string[]): string[] {
  const names = own.map((n) => n.replace(/^own_/, "").replaceAll("_", " "));
  return [
    ...(names.length ? [`Your own samples: ${names.join(", ")}. What plays them is silent anywhere else.`] : []),
    ...(p.space?.on ? ["The room. Everything is heard as plain stereo."] : []),
    ...(patchesIn(p.patch).some((g) => g.nodes.some((n) => !n.off && moduleOf(n).out === "image")) ? ["Pictures, shaders and Worlds."] : []),
    ...([p.patch?.arrange, p.patch?.song, ...(p.patch?.song?.lanes.flatMap((l) => l.clips.map((c) => c.own)) ?? []), ...(p.patch?.song?.sources.map((s) => s.patch?.arrange) ?? [])].some((a) => a?.cues.some((c) => c.kind === "strike")) ? ["Cues that strike things in a World."] : []),
    ...(p.surface?.controls.length ? ["The panel. Values stand where they stand in the code."] : []),
    ...(p.scenes.length ? [`The ${p.scenes.length} scenes. Only what is open now goes along.`] : []),
    ...(p.patch && p.patch.code === p.code ? ["The patch itself. The code plays the same, and does not become modules again."] : []),
    ...(Object.values(p.mix).some((m) => m.mute || m.volume !== 80) || Object.keys(p.controls.fx).length ? ["Volumes and effects set in the mixer and in Live."] : []),
  ];
}
export { copy, kindOf };
