// What a Logic Lab module knows and decides. Plain data. The deciding itself is
// in engine.ts, as the same text that plays in strudel.cc.
import type { Values } from "../graph";
import type { Module, Param } from "../modules";

/** What can be asked about the bars that have been. */
export const facts = {
  hits: { label: "hits heard", unit: "hits", min: 0, max: 32, says: "How many times something was struck in the last bars. What sounds together counts once." },
  quiet: { label: "bars of silence", unit: "bars", min: 0, max: 16, says: "How many bars in a row have been without a hit." },
  count: { label: "times played", unit: "times", min: 0, max: 16, says: "How often one answer has been chosen since another one was." },
  last: { label: "the bar before was", unit: "", min: 1, max: 1, says: "What was chosen last." },
  stay: { label: "bars in a row", unit: "bars", min: 1, max: 32, says: "How long the present answer has gone on." },
  place: { label: "bar in the round", unit: "", min: 1, max: 16, says: "Where in a round of so many bars this one is." },
  control: { label: "control", unit: "%", min: 0, max: 100, says: "The knob called control, or whatever is patched into it." },
} as const;
export type Fact = keyof typeof facts;
export const ops = ["at least", "at most", "exactly"] as const;
export type Op = (typeof ops)[number];
export type Cond = { id: string; fact: Fact; op: Op; value: number; /** Which answer it is about, and since which. */ of: string; since: string; /** So many bars back, or so many in a round. */ bars: number };
export const moves = {
  phrase: { label: "the phrase as it is", says: "Everything that comes in, untouched." },
  gaps: { label: "the phrase between the hits", says: "Leaves out what would land on a hit, and stops before the next one." },
  root: { label: "the lowest note of the chord", says: "One note on the first beat." },
  fill: { label: "a fill", says: "The phrase between the hits, and then a run through the chord." },
  echo: { label: "an earlier bar again", says: "What was played so many bars ago, moved to the chord that sounds now." },
  rest: { label: "nothing", says: "A bar of rest." },
} as const;
export type Move = keyof typeof moves;
/** A note in a bar: where, how long, which step above the root, and how hard. */
export type Note = [at: number, long: number, step: number, force: number];
export type State = {
  id: string;
  name: string;
  plays: Move;
  /** Moves every note to the nearest one in the chord. */
  snap: boolean;
  octave: number;
  force: number;
  /** At least so many bars before anything else. */
  stay: number;
  /** How long the one note or the run is, in parts of a bar. */
  long: number;
  /** How many bars back an echo reaches. */
  back: number;
  /** An answer that was pinned. It is played instead, over whatever chord there is. */
  kept?: Note[];
  /** What its steps are counted in. */
  steps?: "scale" | "semitones";
};
export type Rule = { id: string; when: Cond[]; to: [state: string, weight: number][]; /** Bars to wait before it can be used again. */ cool: number; /** Goes ahead of a stay that is not over. */ now: boolean; off?: boolean };
export type Rules = {
  name: string;
  states: State[];
  rules: Rule[];
  otherwise: string;
  start: string;
  /** Chooses again every so many bars. */
  every: number;
  /** What is remembered: 0 from the beginning of the song, -1 within the section, or so many bars. */
  reset: number;
  /** One answer that is played whatever the rules say. */
  force: string;
  /** The conditions whose number is a knob on the module. */
  knobs: { id: string; label: string }[];
};
export const MOST_STATES = 8,
  MOST_RULES = 8,
  MOST_CONDS = 4,
  MOST_KNOBS = 4,
  FORGETS = 512;
export const lengthsOf = [1 / 8, 1 / 4, 1 / 2, 3 / 4, 1];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
let made = 0;
export const newId = (k: string) => k + (++made).toString(36) + Date.now().toString(36).slice(-5);

export const state = (id: string, name: string, plays: Move, more: Partial<State> = {}): State => ({ id, name, plays, snap: plays !== "phrase", octave: 0, force: 1, stay: 1, long: 1 / 2, back: 1, ...more });
export const cond = (id: string, fact: Fact, op: Op, value: number, more: Partial<Cond> = {}): Cond => ({ id, fact, op, value, of: "", since: "", bars: fact === "place" ? 4 : 1, ...more });
/** The rules a new module comes with: a bass that listens to the kick. */
export const answering = (): Rules => ({
  name: "Answering Machine",
  states: [state("root", "Root", "root", { force: 0.9 }), state("answer", "Answer", "gaps"), state("fill", "Fill", "fill", { force: 1 })],
  rules: [
    { id: "busy", when: [cond("kicks", "hits", "at least", 4)], to: [["root", 1]], cool: 0, now: true },
    { id: "bold", when: [cond("answers", "count", "at least", 2, { of: "answer", since: "fill" })], to: [["fill", 1]], cool: 0, now: false },
  ],
  otherwise: "answer",
  start: "answer",
  every: 1,
  reset: 0,
  force: "",
  knobs: [{ id: "kicks", label: "Busy from" }],
});
/** Nothing but the phrase, to build on. */
export const empty = (): Rules => ({ name: "Rules", states: [state("a", "Play", "phrase")], rules: [], otherwise: "a", start: "a", every: 1, reset: 0, force: "", knobs: [] });
export const starts: { name: string; blurb: string; make: () => Rules }[] = [
  { name: "Answering Machine", blurb: "Keeps out of the way of a busy kick, answers a sparse one, and fills after two answers", make: answering },
  {
    name: "Coin Toss",
    blurb: "Mostly the phrase, now and then an echo or a rest. Never two rests in a row",
    make: () => ({
      ...empty(),
      name: "Coin Toss",
      states: [state("a", "Play", "phrase"), state("b", "Echo", "echo"), state("c", "Rest", "rest")],
      rules: [
        { id: "once", when: [cond("rested", "last", "exactly", 1, { of: "c" })], to: [["a", 1]], cool: 0, now: false },
        { id: "toss", when: [], to: [["a", 5], ["b", 3], ["c", 2]], cool: 0, now: false },
      ],
    }),
  },
  {
    name: "Every Fourth",
    blurb: "Three bars of the phrase and a fill in the fourth",
    make: () => ({
      ...empty(),
      name: "Every Fourth",
      states: [state("a", "Play", "phrase"), state("b", "Fill", "fill")],
      rules: [{ id: "last", when: [cond("bar", "place", "exactly", 4, { bars: 4 })], to: [["b", 1]], cool: 0, now: true }],
    }),
  },
  {
    name: "Shy",
    blurb: "Rests until the drums have been quiet for a bar, and then stays for two",
    make: () => ({
      ...empty(),
      name: "Shy",
      states: [state("a", "Wait", "rest"), state("b", "Speak", "gaps", { stay: 2 })],
      rules: [{ id: "calm", when: [cond("few", "hits", "at most", 2)], to: [["b", 1]], cool: 0, now: false }],
      otherwise: "a",
      start: "a",
      knobs: [{ id: "few", label: "Speaks at" }],
    }),
  },
  { name: "Nothing yet", blurb: "One answer and no rules", make: empty },
];

const text = (v: any, most: number, or: string) => (typeof v === "string" && v.trim() ? v.trim().slice(0, most) : or);
const number = (v: any, a: number, b: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, a, b) : or);
const good = (id: any): id is string => typeof id === "string" && /^[a-z]\w{0,23}$/i.test(id) && !Object.hasOwn(Object.prototype, id);
/** Notes from a file, at places that exist. */
export function cleanedNotes(raw: any, bars = 1, most = 128): Note[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((e) => Array.isArray(e) && e.length === 4 && e.every(Number.isFinite) && e[0] >= 0 && e[0] < bars)
    .slice(0, most)
    .map(([at, long, step, force]): Note => [+at.toFixed(5), +clamp(long, 1 / 128, 8).toFixed(5), clamp(step, -60, 127), +clamp(force, 0, 1.5).toFixed(3)])
    .sort((a, b) => a[0] - b[0] || a[2] - b[2]);
}
/** Rules from a file. They become code, so nothing but known words and numbers is let through. */
export function cleanedRules(raw: any): Rules {
  const states: State[] = [];
  for (const s of Array.isArray(raw?.states) ? raw.states.slice(0, MOST_STATES) : []) {
    if (!good(s?.id) || states.some((o) => o.id === s.id) || !Object.hasOwn(moves, s.plays)) continue;
    const kept = cleanedNotes(s.kept);
    states.push({
      id: s.id, name: text(s.name, 20, "Answer"), plays: s.plays, snap: !!s.snap,
      octave: Math.round(number(s.octave, -2, 2, 0)), force: number(s.force, 0.1, 1.2, 1), stay: Math.round(number(s.stay, 1, 16, 1)),
      long: lengthsOf.includes(s.long) ? s.long : 1 / 2, back: Math.round(number(s.back, 1, 8, 1)),
      ...(kept.length ? { kept, steps: s.steps === "semitones" ? "semitones" : "scale" } : {}),
    });
  }
  if (!states.length) return answering();
  const known = (id: any) => states.some((s) => s.id === id),
    ids = new Set<string>();
  const rules: Rule[] = [];
  for (const r of Array.isArray(raw.rules) ? raw.rules.slice(0, MOST_RULES) : []) {
    if (!good(r?.id) || rules.some((o) => o.id === r.id)) continue;
    const to: Rule["to"] = (Array.isArray(r.to) ? r.to : []).filter((t: any, i: number, all: any[]) => Array.isArray(t) && known(t[0]) && all.findIndex((o) => o?.[0] === t[0]) === i).map((t: any) => [t[0], number(t[1], 0, 20, 1)]);
    if (!to.length) continue;
    const when: Cond[] = [];
    for (const c of Array.isArray(r.when) ? r.when.slice(0, MOST_CONDS) : []) {
      if (!good(c?.id) || ids.has(c.id) || !Object.hasOwn(facts, c.fact)) continue;
      const f = facts[c.fact as Fact];
      ids.add(c.id);
      when.push({ id: c.id, fact: c.fact, op: ops.includes(c.op) ? c.op : "at least", value: Math.round(number(c.value, f.min, f.max, f.min)), of: known(c.of) ? c.of : ["count", "last"].includes(c.fact) ? states[0].id : "", since: known(c.since) ? c.since : "", bars: Math.round(number(c.bars, 1, 16, 1)) });
    }
    rules.push({ id: r.id, when, to, cool: Math.round(number(r.cool, 0, 16, 0)), now: !!r.now, ...(r.off ? { off: true } : {}) });
  }
  return {
    name: text(raw.name, 40, "Rules"),
    states, rules,
    otherwise: known(raw.otherwise) ? raw.otherwise : states[0].id,
    start: known(raw.start) ? raw.start : states[0].id,
    every: [1, 2, 4, 8].includes(raw.every) ? raw.every : 1,
    reset: [-1, 0, 2, 4, 8, 16, 32].includes(raw.reset) ? raw.reset : 0,
    force: known(raw.force) ? raw.force : "",
    knobs: (Array.isArray(raw.knobs) ? raw.knobs : []).filter((k: any, i: number, all: any[]) => ids.has(k?.id) && all.findIndex((o) => o?.id === k.id) === i).slice(0, MOST_KNOBS).map((k: any) => ({ id: k.id, label: text(k.label, 16, "Number") })),
  };
}
/** The answer is gone. What pointed at it points at another. */
export function withoutState(r: Rules, id: string): Rules {
  const states = r.states.filter((s) => s.id !== id);
  if (!states.length) return r;
  const or = (v: string) => (v === id ? states[0].id : v);
  const next = {
    ...r, states, otherwise: or(r.otherwise), start: or(r.start), force: r.force === id ? "" : r.force,
    rules: r.rules.map((q) => ({ ...q, to: q.to.filter(([t]) => t !== id), when: q.when.filter((c) => c.of !== id).map((c) => (c.since === id ? { ...c, since: "" } : c)) })).filter((q) => q.to.length),
  };
  return knobbed(next);
}
/** Knobs whose condition is gone are gone too. */
export const knobbed = (r: Rules): Rules => {
  const knobs = r.knobs.filter((k) => condOf(r, k.id));
  return knobs.length === r.knobs.length ? r : { ...r, knobs };
};
export const condOf = (r: Rules, id: string) => r.rules.flatMap((q) => q.when).find((c) => c.id === id);
export const stateOf = (r: Rules, id: string) => r.states.find((s) => s.id === id);

// --- as a module ----------------------------------------------------------------
export const knobKey = (id: string) => "k_" + id;
const known = new WeakMap<Rules["knobs"], Map<string, Module>>();
/** The module of these rules. It stays the same object for as long as its knobs do. */
export function ruled(base: Module, r: Rules): Module {
  let all = known.get(r.knobs);
  if (!all) known.set(r.knobs, (all = new Map()));
  const key = r.knobs.map((k) => condOf(r, k.id)?.fact).join();
  let m = all.get(key);
  if (!m) {
    const params: Param[] = r.knobs.flatMap((k) => {
      const c = condOf(r, k.id);
      return c ? [{ key: knobKey(k.id), label: k.label.toLowerCase(), min: facts[c.fact].min, max: facts[c.fact].max, step: 1 }] : [];
    });
    m = { ...base, params: [...params, ...base.params], w: Math.max(base.w, (params.length + base.params.length) * 66), defaults: { ...base.defaults, ...Object.fromEntries(r.knobs.map((k) => [knobKey(k.id), condOf(r, k.id)?.value ?? 0])) } };
    all.set(key, m);
  }
  return m;
}
/** The values of a rules module, with one for each knob it brings out. */
export function minded(values: Values): Values {
  const rules: Rules = values.rules;
  return {
    rules,
    seed: Math.round(number(values.seed, 0, 999, 1)),
    control: number(values.control, 0, 1, 0),
    drum: typeof values.drum === "string" ? values.drum : "kick",
    ...Object.fromEntries(rules.knobs.map((k) => {
      const c = condOf(rules, k.id)!;
      return [knobKey(k.id), Math.round(number(values[knobKey(k.id)], facts[c.fact].min, facts[c.fact].max, c.value))];
    })),
  };
}
/** The number a condition is held against: its own, or that of its knob. */
export const against = (v: Values, c: Cond): number => v[knobKey(c.id)] ?? c.value;

// --- in words -------------------------------------------------------------------
/** What was decided in one bar, as the engine tells it. */
export type Decision = {
  bar: number;
  to: string;
  /** The rule that decided, or: start, stay, between, forced, otherwise. */
  why: string;
  roll?: number;
  /** For every rule that was looked at: whether it held, whether it was waiting, and what each condition found. */
  seen: Record<string, [holds: boolean, waits: boolean, ...found: (number | null)[]]>;
  stay: number;
  /** The first bar that is remembered here. */
  from: number;
  hits: number[];
  notes: Note[];
  /** The lowest note of its chord, and how many steps an octave has. */
  root: number;
  size: number;
};
const many = (n: number, one: string, more = one + "s") => `${n} ${n === 1 ? one : more}`;
export function saysFact(r: Rules, c: Cond, found: number | null, heard = "hit"): string {
  if (found === null) return "nothing is connected to listen to";
  const of = stateOf(r, c.of)?.name ?? "it",
    since = stateOf(r, c.since)?.name;
  switch (c.fact) {
    case "hits":
      return `${many(found, heard)} ${c.bars === 1 ? "last bar" : `in ${c.bars} bars`}`;
    case "quiet":
      return `${many(found, "bar")} without a ${heard}`;
    case "count":
      return `${of} ${found === 1 ? "once" : found + " times"}${since ? ` since ${since}` : ""}`;
    case "last":
      return found ? `the bar before was ${of}` : `the bar before was not ${of}`;
    case "stay":
      return `${many(found, "bar")} of the same`;
    case "place":
      return `bar ${found} of ${c.bars}`;
    default:
      return `control at ${found}%`;
  }
}
export function saysCond(r: Rules, c: Cond, value = c.value, heard = "hit"): string {
  const of = stateOf(r, c.of)?.name ?? "it",
    since = stateOf(r, c.since)?.name;
  const n = c.op === "exactly" ? String(value) : c.op === "at least" ? `${value} or more` : `${value} or fewer`;
  switch (c.fact) {
    case "hits":
      return `${n} ${heard}s ${c.bars === 1 ? "in the bar before" : `in ${c.bars} bars`}`;
    case "quiet":
      return `${n} bars without a ${heard}`;
    case "count":
      return `${of} ${n} times${since ? ` since ${since}` : ""}`;
    case "last":
      return `the bar before was ${of}`;
    case "stay":
      return `${n} bars of the same`;
    case "place":
      return c.op === "exactly" ? `bar ${value} of every ${c.bars}` : `bar ${n} of every ${c.bars}`;
    default:
      return `control at ${c.op === "at most" ? "most" : c.op === "at least" ? "least" : ""} ${value}%`.replace("  ", " ");
  }
}
/** The whole reason, from what was heard to what is played. */
export function saysWhy(r: Rules, d: Decision, v: Values, heard = "hit"): string[] {
  const name = stateOf(r, d.to)?.name ?? "?";
  if (d.why === "start") return ["the first bar that is remembered", `starts with ${name}`];
  if (d.why === "forced") return ["held by hand", name];
  if (d.why === "between") return [`chooses every ${r.every} bars`, `stays with ${name}`];
  if (d.why === "stay") return [`${name} stays for ${stateOf(r, d.to)?.stay} bars`, `${many(d.stay, "bar")} so far`];
  const q = r.rules.find((k) => k.id === d.why);
  if (!q) {
    const closest = r.rules.find((k) => !k.off && k.when.length && d.seen[k.id]);
    const near = closest && d.seen[closest.id];
    return [...(near ? [near[1] ? "the rule is resting" : saysFact(r, closest.when.find((_, i) => !holds(closest.when[i], near[i + 2] as number | null, v)) ?? closest.when[0], near[2 + Math.max(0, closest.when.findIndex((c, i) => !holds(c, near[i + 2] as number | null, v)))] as number | null, heard)] : []), "no rule fits", name];
  }
  const found = d.seen[q.id];
  const why = q.when.map((c, i) => saysFact(r, c, found[i + 2] as number | null, heard));
  return [...(why.length ? why : ["always"]), ...(q.to.length > 1 && d.roll !== undefined ? [`${Math.round(d.roll * 100)} on a dice of 100`] : []), name];
}
export const holds = (c: Cond, found: number | null, v: Values) => {
  const n = against(v, c);
  return found !== null && (c.op === "at least" ? found >= n : c.op === "at most" ? found <= n : found === n);
};
