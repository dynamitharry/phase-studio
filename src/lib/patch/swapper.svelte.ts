// Trying other things in the place of a module while the music plays. The patch is
// not touched until Apply. What is heard and seen meanwhile is worked out from the
// patch as it is, so a change that is made to it meanwhile is in both.
import type { Heard, Wanted } from "../session.svelte";
import type { Compiled } from "./compile";
import { MIXER, find, inputs, type Patch } from "./graph";
import { moduleOf } from "./modules";
import { laid, through, voiced } from "./settle";
import { exchanged, families, familyAt, fixed, originalName, refused, targetName, type Around, type Family, type Loss, type Part, type Repairs, type Swapped, type Target } from "./swap";

/** Something from the library. What it is made of is asked for when it is wanted. */
export type Candidate = { key: string; name: string; part: () => Part | { why: string } | Promise<Part | { why: string }> };
/** What plays and is painted in the place of the patch. */
export type Over = { patch: Patch; made: Compiled; /** What its tracks are called in the project. */ kin: Record<string, string> };
export type Host = {
  graph: () => Patch;
  made: () => Compiled;
  around: () => Around;
  /** The patch has been handed over, so that what comes now is worked out from the same one. */
  settled: () => Promise<void>;
  compile: (p: Patch) => Compiled;
  hear: (want?: Wanted, now?: boolean) => Promise<Heard>;
  over: (o: Over | undefined) => void;
  /** Make it the patch, as one step that can be undone. */
  keep: (next: Patch, heir: [now: string, was: string] | undefined) => void;
  tell: (text: string) => void;
  /** How loud what is only heard beside the patch is. */
  louder: (level: number) => void;
};
export type State = "" | "loading" | "in" | "wrong";
export function swapper(host: Host) {
  let target = $state.raw<Target>(),
    cand = $state.raw<Candidate>(),
    part: Part | undefined,
    got = $state.raw<Swapped>(),
    state = $state<State>(""),
    why = $state(""),
    comparing = $state(false),
    followed = $state(false),
    repairs = $state.raw<Repairs>({});
  let turn = 0,
    applying = false,
    stale = $state(false),
    altered = false,
    near = $state.raw<{ key: string; name: string; /** The module it was put after, if it was. */ after: string; part: Part; level: number; state: "loading" | "in" | "wrong"; why: string }>();
  const g = () => host.graph();
  /** What of the music is different, said in the names that the project has for its tracks. */
  function wanted(s: Swapped, made: Compiled): Wanted {
    const was = host.made().labels,
      from = (id: string) => (id in was ? id : target!.id),
      kin: Record<string, string> = {};
    for (const id in made.labels) if (made.labels[id] !== was[from(id)] && was[from(id)]) kin["track:" + made.labels[id]] = "track:" + was[from(id)];
    return { code: made.code, kin, hit: [...new Set(s.channels.map((id) => was[from(id)]).filter(Boolean).map((l) => "track:" + l))], step: s.step };
  }
  const back = async (now = false) => {
    const mine = turn;
    if (altered) {
      const done = await host.hear(undefined, now);
      if (mine !== turn || done.late) return;
      altered = false;
    }
    host.over(undefined);
  };
  function refuse(text: string) {
    state = "wrong";
    why = text;
    got = undefined;
    void back();
  }
  /** Hear and see it, worked out from the patch as it is now. */
  async function derive(now = false) {
    const mine = ++turn,
      late = () => mine !== turn;
    if (!target || !cand) return;
    if (!part) {
      state = "loading";
      try {
        const p = await cand.part();
        if (late()) return;
        if ("why" in p) return refuse(p.why);
        part = p;
      } catch (e) {
        return late() ? undefined : refuse(e instanceof Error ? e.message : String(e));
      }
    }
    await host.settled();
    if (late()) return;
    const s = exchanged(g(), target, part, repairs, host.around());
    if (refused(s)) return refuse(s.why);
    got = s;
    stale = false;
    why = "";
    if (comparing) return;
    let made: Compiled;
    try {
      made = host.compile(s.patch);
    } catch (e) {
      return refuse(e instanceof Error ? e.message : String(e));
    }
    if (!now || state !== "in") state = "loading";
    const want = wanted(s, made);
    if (made.code !== host.made().code) {
      altered = true;
      const done = await host.hear(want, now);
      if (late() || done.late) return;
      if (done.why) return refuse(done.why);
    } else if (altered) {
      await host.hear(undefined, now);
      if (late()) return;
      altered = false;
    }
    host.over({ patch: s.patch, made, kin: want.kin });
    state = "in";
  }
  /** Beside the patch, in time with it, and not in the place of anything. */
  async function join(now = false) {
    const mine = ++turn,
      it = near!;
    near = { ...it, state: "loading", why: "" };
    const refuse = (why: string) => { near = { ...near!, state: "wrong", why }; void back(); };
    await host.settled();
    if (mine !== turn) return;
    try {
      const p = g(),
        block = { nodes: it.part.nodes, cables: it.part.cables, groups: it.part.groups, areas: it.part.areas },
        set = (it.after && find(p, it.after) && through(p, block, it.after)) || voiced(laid(p, block)),
        made = host.compile(set.patch),
        was = host.made().labels,
        kin: Record<string, string> = {};
      for (const id in made.labels) if (was[id] && made.labels[id] !== was[id]) kin["track:" + made.labels[id]] = "track:" + was[id];
      if (made.code === host.made().code) return refuse("There is nothing to hear in it by itself.");
      const hit = it.after && was[it.after] ? ["track:" + was[it.after]] : [];
      altered = true;
      const done = await host.hear({ code: made.code, kin, hit, step: "bar", level: near!.level }, now);
      if (mine !== turn || done.late) return;
      if (done.why) return refuse(done.why);
      host.over({ patch: set.patch, made, kin });
      near = { ...near!, state: "in", why: "" };
      host.louder(near.level);
    } catch (e) {
      if (mine === turn) refuse(e instanceof Error ? e.message : String(e));
    }
  }
  function clear() {
    turn++;
    near = undefined;
    cand = part = got = undefined;
    state = why = "";
    comparing = followed = stale = false;
    repairs = {};
  }
  return {
    get target() { return target; },
    get name() { return target ? targetName(g(), target) : ""; },
    get original() { return target ? originalName(g(), target) : ""; },
    get family(): Family | undefined { return target && familyAt(g(), target); },
    get wants() { const f = target && familyAt(g(), target); return f ? families[f] : ""; },
    get candidate() { return cand; },
    get state() { return state; },
    get why() { return why; },
    get comparing() { return comparing; },
    /** The patch was changed while this was tried, and it follows. */
    get followed() { return followed; },
    get losses(): Loss[] { return got?.losses ?? []; },
    get open(): Loss[] { return got?.open ?? []; },
    get notes() { return got?.notes ?? []; },
    get step() { return got?.step; },
    repairs: () => repairs,
    get ready() { return !!got && !stale && !got.open.length && (state === "in" || comparing); },
    /** Why this cannot take its place, before anything is changed. */
    against(p: Part): string | undefined {
      if (!target) return;
      const s = exchanged(g(), target, p, {}, {});
      return refused(s) ? s.why : undefined;
    },
    /** What is heard beside the patch, and how it goes with it. */
    get beside() { return near && { key: near.key, name: near.name, after: near.after, state: near.state, why: near.why }; },
    async listen(c: Candidate, level: number, after = "") {
      this.cancel();
      const mine = ++turn;
      near = { key: c.key, name: c.name, after, part: { name: c.name, nodes: [], cables: [] }, level, state: "loading", why: "" };
      let part_: Part | { why: string };
      try {
        part_ = await c.part();
      } catch (e) {
        part_ = { why: e instanceof Error ? e.message : String(e) };
      }
      if (mine !== turn) return;
      if ("why" in part_) return void (near = { ...near!, state: "wrong", why: part_.why });
      near = { ...near!, part: part_ };
      await join();
    },
    level(v: number) {
      if (near) (near = { ...near, level: v }), host.louder(v);
    },
    /** Begin with a module. Says why not, if nothing can take its place. */
    start(t: Target): string | undefined {
      const not = fixed(g(), t);
      if (not) return not;
      if (target && target.id === t.id && target.row === t.row) return;
      this.cancel();
      target = t;
    },
    offer(c: Candidate) {
      if (!target) return;
      const was = cand?.key;
      clear();
      cand = c;
      if (was === c.key && altered) void 0;
      return derive();
    },
    repair(id: string, to: string | undefined) {
      const { [id]: _, ...rest } = repairs;
      repairs = to === undefined ? rest : { ...rest, [id]: to };
      return derive();
    },
    async compare() {
      if (!cand || !got) return;
      comparing = !comparing;
      turn++;
      if (comparing) await back();
      else {
        state = "loading";
        await derive();
      }
    },
    /** It becomes the patch. What plays goes on, and Undo takes it back. */
    async apply() {
      if (!target || !cand || !this.ready || applying) return;
      applying = true;
      try {
        if (comparing) {
          comparing = false;
          await derive();
        }
        if (!got || got.open.length || state !== "in") return;
        const next = got.patch,
          was = target.id,
          name = targetName(g(), target),
          // Another module may be the last one before the mixer now.
          here = new Set(g().nodes.map((n) => n.id)),
          exit = inputs(g(), MIXER).some((c) => c.from === was) ? inputs(next, MIXER).find((c) => !here.has(c.from))?.from : undefined,
          said = `${cand.name} is in the place of ${name}. Undo brings it back.`;
        turn++;
        host.keep(next, exit ? [exit, was] : undefined);
        altered = false;
        target = undefined;
        clear();
        host.tell(said);
        return next;
      } finally {
        applying = false;
      }
    },
    /** All as it was. */
    cancel(now = false) {
      const had = !!cand || !!near || altered;
      clear();
      target = undefined;
      if (had) void back(now);
    },
    /** Leave this one, and stay with the module. */
    drop() {
      clear();
      void back();
    },
    /** The patch is another one than it was. What is tried follows, or ends when there is nothing left to try it for. */
    changed() {
      // One that is still on its way begins again, with the patch as it is now.
      if (near && near.state !== "wrong" && near.part.nodes.length) return void join(near.state === "in");
      if (!target || applying) return;
      const n = find(g(), target.id);
      if (!n || fixed(g(), target)) {
        const had = !!cand;
        this.cancel();
        if (had) host.tell("What you swapped is not in the patch any more, so nothing was put in its place.");
        return;
      }
      if (!cand) return;
      // What was worked out is for the patch as it was, so it cannot be kept until it is done again.
      followed = stale = true;
      void derive(true);
    },
    /** Something larger has taken the music over. */
    ended() {
      if (!target && !near && !altered) return;
      const had = !!cand;
      altered = false;
      clear();
      target = undefined;
      host.over(undefined);
      if (had) host.tell("The swap was called off, and the patch is as it was.");
    },
  };
}
export type Swapper = ReturnType<typeof swapper>;
/** The one in the patch that is open. The library asks it. */
export const bench = $state<{ swap?: Swapper; /** What is chosen in the patch, if it makes a sound. */ from?: { id: string; name: string } }>({});
/** For a picture: whether the music is another one as well. */
export const sounds = (p: Patch, t: Target) => moduleOf(find(p, t.id)!).out !== "image";
