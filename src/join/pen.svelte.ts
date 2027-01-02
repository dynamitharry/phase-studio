// What somebody writes, before and after it has arrived. What is drawn is always what the song
// has, and on top of it what is still on its way there.
import { heard, type Change } from "$lib/together/score";
import { SPOKEN, type Did, type Slot, type Yours } from "$lib/together/wire";

type Data = Record<string, any>;
type Out = { n: number; source: string; list: Change[]; slot?: Slot; say: unknown };
export type Pen = ReturnType<typeof pen>;
export function pen(say: (m: unknown) => void, hint: (text: string) => void, chosen: () => string) {
  let yours = $state.raw<Yours>(),
    truth = $state.raw<Record<string, Data>>({}),
    revs: Record<string, number> = {},
    out = $state.raw<Out[]>([]),
    /** A variation that does not play, and is looked at. */
    aside = $state.raw<{ slot: Slot; data: Record<string, Data>; undo: number; redo: number }>(),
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
  const shown = $derived.by(() => {
    const all: Record<string, Data> = { ...(aside?.data ?? truth) };
    for (const o of out) if (o.slot === aside?.slot && all[o.source]) all[o.source] = heard(all[o.source], o.list);
    return all;
  });
  const act = (key: string, args: unknown[]) => { asked = [...asked, ++n]; say({ [key]: [n, chosen(), ...args] }); };
  return {
    get yours() { return yours; },
    get asleep() { return aside; },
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
      const slot = aside?.slot, m = { do: [++n, chosen(), source, revs[source] ?? 0, list.map(([k, a, v]) => [k, a, v ?? null]), ...(slot ? [slot] : [])] };
      out = [...out, { n, source, list: list.map(([k, a, v]): Change => [k, a, v ?? null]), slot, say: m }];
      say(m);
    },
    act: (how: string, much?: number) => act("act", [how, "", much ?? 0.3, ...(aside ? [aside.slot] : [])]),
    slot(to: Slot, how: "go" | "copy" | "now" | "show") { act("slot", [to, how, ...(how === "copy" ? [aside?.slot ?? yours?.on] : [])]); },
    curve: (knob: number, points: number[] | null, bars: number) => act("curve", [knob, points, bars]),
    /** Back to the one that plays. */
    awake: () => (aside = undefined),
    forget() { yours = undefined; truth = {}; revs = {}; out = []; asked = []; aside = undefined; },
    heard(t: any) {
      if (t.yours && t.yours.part === chosen()) {
        const y = t.yours as Yours, next: Record<string, Data> = {};
        for (const s of y.sources) { next[s.id] = s.data ?? truth[s.id] ?? {}; if (s.rev !== undefined) revs[s.id] = s.rev; }
        if (aside && (y.on === aside.slot || !y.slots.includes(aside.slot) || !y.may.write)) aside = undefined;
        truth = next;
        yours = y;
      }
      if (t.more) { const [id, rev, list] = t.more; if (truth[id]) (truth = { ...truth, [id]: heard(truth[id], list) }), (revs[id] = rev); }
      if (t.slot) { const [slot, data, undo, redo] = t.slot; if (slot !== yours?.on) aside = { slot, data, undo, redo }; }
      if (t.did) {
        const [k, source, rev, no, list] = t.did as Did, o = out.find((v) => v.n === k);
        asked = asked.filter((v) => v !== k);
        if (o) {
          out = out.filter((v) => v !== o);
          if ((!no || list) && !o.slot && truth[o.source]) truth = { ...truth, [o.source]: heard(truth[o.source], [...o.list, ...(list ?? [])]) };
          else if (!no && o.slot && aside?.slot === o.slot) aside = { ...aside, data: { ...aside.data, [o.source]: heard(aside.data[o.source], o.list) } };
          if (source && rev) revs[source] = Math.max(revs[source] ?? 0, rev);
        }
        if (no) hint(no);
      }
    },
  };
}
