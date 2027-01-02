// What somebody writes, before and after it has arrived. What is drawn is always what the song
// has, and on top of it what is still on its way there.
import { heard, type Change } from "$lib/together/score";
import { SPOKEN, type Did, type Slot, type To, type Way, type Yours } from "$lib/together/wire";

type Data = Record<string, any>;
type Out = { n: number; source: string; list: Change[]; slot?: Slot; to?: To; say: unknown };
type Kept = { data: Record<string, Data>; undo: number; redo: number };
/** What a change is for: this section, every one with the same name, or wherever the variation is heard. */
export type Reach = "here" | "every" | "all";
export type Pen = ReturnType<typeof pen>;
export function pen(say: (m: unknown) => void, hint: (text: string) => void, chosen: () => string) {
  let yours = $state.raw<Yours>(),
    truth = $state.raw<Record<string, Data>>({}),
    revs: Record<string, number> = {},
    out = $state.raw<Out[]>([]),
    /** The variations that this page has been told of, beside the one that is shared. */
    kept = $state.raw<Partial<Record<Slot, Kept>>>({}),
    /** One that has been chosen by its letter, and the one that was asked for. */
    looks = $state<Slot>(), want: Slot | undefined,
    /** The section that somebody works in. Without it, the one that is heard. */
    pinned = $state<number>(),
    reach = $state<Reach>("here"),
    /** What has been asked for and has not been answered. */
    asked = $state.raw<number[]>([]),
    n = Date.now();
  const KEY = "phase-together-me";
  const me = (() => {
    let v = "";
    try { v = sessionStorage.getItem(KEY) ?? ""; } catch {}
    if (!v) { v = [...crypto.getRandomValues(new Uint8Array(20))].map((b) => "abcdefghijklmnopqrstuvwxyz012345"[b & 31]).join(""); try { sessionStorage.setItem(KEY, v); } catch {} }
    return v;
  })();
  const form = $derived(yours?.form),
    sec = $derived(form ? Math.min(pinned ?? yours!.at ?? 0, form.length - 1) : 0),
    letterAt = (i: number): Slot => yours?.of?.[i] || yours?.on || "A",
    letter = $derived(looks ?? letterAt(sec));
  /** Where something that is done now belongs. */
  const aim = (): { slot?: Slot; to?: To } => (form && !looks && reach !== "all" ? { to: [sec, reach, form[sec].name] } : letter !== yours?.on ? { slot: letter } : {});
  const sees = (o: Out) => (o.to ? !looks && !!form && (o.to[1] === "every" ? form[sec].name === o.to[2] : o.to[0] === sec) : (o.slot ?? yours?.on) === letter);
  const shown = $derived.by(() => {
    const all: Record<string, Data> = { ...(letter === (yours?.on ?? "A") ? truth : (kept[letter]?.data ?? truth)) };
    for (const o of out) if (sees(o) && all[o.source]) all[o.source] = heard(all[o.source], o.list);
    return all;
  });
  /** Somebody works here now, and the song may go on without taking the page with it. */
  const stay = () => { if (form && !looks) pinned = sec; };
  const act = (key: string, args: unknown[]) => { asked = [...asked, ++n]; say({ [key]: [n, chosen(), ...args] }); };
  return {
    get yours() { return yours; },
    /** A variation that is looked at by its letter. */
    get asleep() { return looks && (form || looks !== yours?.on) ? looks : undefined; },
    get letter() { return letter; },
    get undo() { return letter === yours?.on ? (yours?.undo ?? 0) : (kept[letter]?.undo ?? 0); },
    get redo() { return letter === yours?.on ? (yours?.redo ?? 0) : (kept[letter]?.redo ?? 0); },
    /** What is looked at is what is heard. */
    get heard_() { return letterAt(yours?.at ?? 0) === letter; },
    get sec() { return sec; },
    get pinned() { return pinned; },
    get reach() { return reach; },
    set reach(v) { reach = v; },
    letterAt,
    /** The sections that a change would be heard in. */
    get hits(): number[] { return !form ? [] : form.flatMap((f, i) => ((looks || reach === "all" ? letterAt(i) === letter : reach === "every" ? f.name === form![sec].name : i === sec) ? [i] : [])); },
    section(i?: number) { pinned = i; looks = undefined; },
    get waits() { return out.length + asked.length; },
    data: (id: string): Data | undefined => shown[id],
    /** Say who this is, and once more what may not have arrived. */
    hello(part: string) {
      say({ hi: { v: SPOKEN, me } });
      if (part) say({ take: part });
      for (const o of out) say(o.say);
      asked = [];
    },
    write(source: string, list: Change[]) {
      if (!list.length) return;
      stay();
      const { slot, to } = aim(), plain = list.map(([k, a, v]): Change => [k, a, v ?? null]), m = { do: [++n, chosen(), source, revs[source] ?? 0, plain, ...(slot || to ? [slot ?? null] : []), ...(to ? [to] : [])] };
      out = [...out, { n, source, list: plain, slot, to, say: m }];
      say(m);
    },
    act(how: string, much?: number) {
      stay();
      const back = how === "undo" || how === "redo", { slot, to } = back ? { slot: letter === yours?.on ? undefined : letter, to: undefined } : aim();
      act("act", [how, "", much ?? 0.3, ...(how !== "fill" && (slot || to) ? [slot ?? null] : []), ...(how !== "fill" && to ? [to] : [])]);
    },
    rec(how: "" | "over" | "instead", source: string) { stay(); const { slot, to } = aim(); say({ rec: [chosen(), how, source, ...(slot || to ? [slot ?? null] : []), ...(to ? [to] : [])] }); },
    slot(to: Slot, how: Way, where?: To) { if (how === "show" || how === "copy") want = to; act("slot", [to, how, ...(how === "copy" ? [letter] : where ? [null, where] : [])]); },
    /** A letter is tapped. What it plays is known already, or is asked for. */
    look(to: Slot) { if (to === yours?.on || kept[to]) (looks = to), (want = undefined); if (to !== yours?.on) this.slot(to, "show"); },
    curve: (knob: number, points: number[] | null, bars: number) => act("curve", [knob, points, bars, yours?.knobs[knob]?.name]),
    /** Back to the one that plays. */
    awake: () => (looks = undefined),
    forget() { yours = undefined; truth = {}; revs = {}; out = []; asked = []; kept = {}; looks = want = pinned = undefined; reach = "here"; },
    heard(t: any) {
      if (t.yours && t.yours.part === chosen()) {
        const y = t.yours as Yours, next: Record<string, Data> = {};
        for (const s of y.sources) { next[s.id] = s.data ?? truth[s.id] ?? {}; if (s.rev !== undefined) revs[s.id] = s.rev; }
        if (looks && ((!y.form && y.on === looks) || !y.slots.includes(looks) || !y.may.write)) looks = undefined;
        if (pinned !== undefined && y.form?.[pinned]?.name !== yours?.form?.[pinned]?.name) pinned = undefined;
        truth = next;
        yours = y;
      }
      if (t.more) { const [id, rev, list] = t.more; if (truth[id]) (truth = { ...truth, [id]: heard(truth[id], list) }), (revs[id] = rev); }
      if (t.slot) { const [slot, data, undo, redo, quiet] = t.slot as [Slot, Record<string, Data>, number, number, number?]; kept = { ...kept, [slot]: { data, undo, redo } }; if (!quiet && slot !== yours?.on && (want === slot || slot !== looks)) (looks = slot), (want = undefined); }
      if (t.did) {
        const [k, source, rev, no, list] = t.did as Did, o = out.find((v) => v.n === k);
        asked = asked.filter((v) => v !== k);
        if (o) {
          out = out.filter((v) => v !== o);
          if (o.to) void 0;
          else if ((!no || list) && !o.slot && truth[o.source]) truth = { ...truth, [o.source]: heard(truth[o.source], [...o.list, ...(list ?? [])]) };
          else if (!no && o.slot && kept[o.slot]?.data[o.source]) kept = { ...kept, [o.slot]: { ...kept[o.slot]!, data: { ...kept[o.slot]!.data, [o.source]: heard(kept[o.slot]!.data[o.source], o.list) } } };
          if (source && rev) revs[source] = Math.max(revs[source] ?? 0, rev);
        }
        if (no) hint(no);
      }
    },
  };
}
