// The same module with other notes in some of the sections. What is written in the module itself
// plays everywhere, except where a section has been given one of four variations of its own. It is
// a part of the patch: it is compiled, saved, copied and shared with it, and needs nobody in a room.
import type { Node, Patch, Values } from "./graph";
import { forms, read, written, type Change, type Value } from "../together/score";

export const SLOTS = ["A", "B", "C", "D"] as const;
export type Slot = (typeof SLOTS)[number];
/** `is` is what each variation plays, and `of` which one each section has. Nothing is the module itself. */
export type Phrases = { is: Partial<Record<Slot, Values>>; of: (Slot | "")[] };
/** What belongs to a phrase in each kind of module. The rest of it, such as the sounds of a kit, is the same everywhere. */
const kinds = ["steps", "drums", "euclid", "chords", "arp", "kept", "pads"],
  keysOf = (type: string) => (kinds.includes(type) ? Object.keys(forms[type]).filter((k) => inPhrase(type, k)) : []);
export const phrasable = (type: string) => kinds.includes(type);
/** Whether a value is a part of the phrase, or of the instrument that plays it. */
export const inPhrase = (type: string, key: string) => phrasable(type) && !key.startsWith("kit.pads.");
/** Only the phrase of a module. */
export const picked = (type: string, v: Values): Values =>
  type === "pads" ? { kit: { bars: v.kit.bars, swing: v.kit.swing, hits: v.kit.hits } } : Object.fromEntries(keysOf(type).filter((k) => k in v).map((k) => [k, v[k]]));
/** A module with another phrase in it. */
export const wearing = (type: string, v: Values, phrase: Values): Values => (type === "pads" ? { ...v, kit: { ...v.kit, ...phrase.kit } } : { ...v, ...phrase });
/** Which variation a section has, if it has one that is there. */
export const slotIn = (n: Node, section: number): Slot | "" => { const s = n.phrases?.of[section]; return s && n.phrases!.is[s] ? s : ""; };
/** What a module plays in a section. */
export const valuesIn = (n: Node, section: number): Values => { const s = slotIn(n, section); return s ? wearing(n.type, n.values, n.phrases!.is[s]!) : n.values; };
/** The variations that are heard, each with its sections. Nothing when every section plays the module itself. */
export function shares(p: Patch, n: Node): { slot: Slot | ""; sections: number[]; values: Values }[] | undefined {
  if (!n.phrases || p.sections.length < 2 || !phrasable(n.type)) return;
  const out = new Map<Slot | "", number[]>();
  p.sections.forEach((_, i) => { const s = slotIn(n, i); out.set(s, [...(out.get(s) ?? []), i]); });
  if (out.size === 1 && out.has("")) return;
  return [...out].map(([slot, sections]) => ({ slot, sections, values: valuesIn(n, sections[0]) }));
}
/** In words, for the one who sees the module: what some of the sections have in its place. */
export function saysOwn(p: Patch, n: Node): string {
  const all = (shares(p, n) ?? []).filter((k) => k.slot);
  return all.map((k) => `${k.slot} in ${[...new Set(k.sections.map((i) => p.sections[i].name))].join(", ")}`).join(" · ");
}
/** From a file. Each of them is read as the module itself would be. */
export function cleanedPhrases(type: string, v: Values, raw: any, read: (v: Values) => Values): Phrases | undefined {
  if (!phrasable(type) || !raw || typeof raw !== "object" || !raw.is || typeof raw.is !== "object") return;
  const is: Phrases["is"] = {};
  for (const s of SLOTS) { const it = Object.hasOwn(raw.is, s) ? raw.is[s] : undefined; if (it && typeof it === "object" && (type !== "pads" || (it.kit && typeof it.kit === "object"))) is[s] = picked(type, read(wearing(type, v, it))); }
  const of = Array.from((Array.isArray(raw.of) ? raw.of : []).slice(0, 16), (s: any) => (SLOTS.includes(s) && is[s as Slot] ? (s as Slot) : ""));
  while (of.length && !of.at(-1)) of.pop();
  return Object.keys(is).length ? { is, of } : undefined;
}
// --- addresses ----------------------------------------------------------------------
// "@C/notes" is a value in a variation, "@C" the whole of it, or nothing, and "@of" which one a section has.
/** What stands at an address in a module, or in one of its variations. */
export function readIn(n: Node, key: string, at: number | string): Value | Values {
  if (key[0] !== "@") return read(n.type, n.values, key, at);
  if (key === "@of") return n.phrases?.of[+at] ?? "";
  const is = n.phrases?.is[key[1] as Slot];
  return !is || key.length === 2 ? is : read(n.type, wearing(n.type, n.values, is), key.slice(3), at);
}
/** The same module with something else in it, or in one of its variations. What is not there is not written in. */
export function writeIn(n: Node, changes: Change[]): Node {
  const plain = changes.filter((c) => c[0][0] !== "@"), values = plain.length ? written(n.type, n.values, plain) : n.values;
  if (plain.length === changes.length) return { ...n, values };
  const is = { ...n.phrases?.is }, of = [...(n.phrases?.of ?? [])], fine = new Map<Slot, Change[]>();
  for (const [key, at, to] of changes) {
    if (key[0] !== "@") continue;
    if (key === "@of") { while (of.length <= +at) of.push(""); of[+at] = (to ?? "") as Slot | ""; continue; }
    const s = key[1] as Slot;
    if (key.length > 2) fine.set(s, [...(fine.get(s) ?? []), [key.slice(3), at, to]]);
    else if (to) is[s] = to as Values; else delete is[s];
  }
  for (const [s, list] of fine) if (is[s]) is[s] = picked(n.type, written(n.type, wearing(n.type, values, is[s]!), list));
  while (of.length && !of.at(-1)) of.pop();
  const { phrases: _, ...rest } = n;
  return Object.keys(is).length ? { ...rest, values, phrases: { is, of } } : { ...rest, values };
}
/** Two values at the same address. Of a whole variation it is only asked whether there is one. */
export const sameAt = (key: string, a: unknown, b: unknown): boolean => (key[0] === "@" && key.length === 2 ? !a === !b : key === "@of" ? (a || "") === (b || "") : a === b || (a == null && b == null) || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i])));
