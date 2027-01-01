<script lang="ts">
  // The library, beside whatever is open. A press shows a thing, and it can be
  // dragged into the patch, or sent there with a press for those who have no mouse.
  import { onMount, tick, untrack } from "svelte";
  import { ArrowLeft, Bookmark, Check, Copy, Download, Folder, FolderOpen, FolderPlus, History, Import, Info, LayoutGrid, List, ListChecks, Pencil, Play, Plus, Search, Square, Star, Trash2, Volume2, X } from "lucide-svelte";
  import { adoptClip, clipFile, clips } from "../clips.svelte";
  import { atHand } from "../library";
  import { adoptModel } from "../models.svelte";
  import { adopt, own } from "../own.svelte";
  import { adoptPhoto, photos } from "../photos.svelte";
  import { link } from "../panel/link";
  import { groupOf } from "../portable/portable";
  import type { Project } from "../projects";
  import { askName, askSure } from "../question.svelte";
  import Glyph from "./Glyph.svelte";
  import { admitted } from "./admit";
  import { doors, saidOf, songs } from "../songs/songs.svelte";
  import Exchange from "../exchange/Exchange.svelte";
  import { cameFrom } from "../exchange/client.svelte";
  import type { Coming } from "./package";
  import { title } from "../patch/graph";
  import Try from "./Try.svelte";
  import { isFile, kindOf, kinds, type FileKind, type Kind, type Made } from "./kinds";
  import { licences } from "./licences";
  import { needsOf } from "./needs";
  import { machineInWords, panelInWords, projectInWords, rulesInWords, ways, type Way } from "./place";
  import { bytesOf, copiesOf, dataOf, duplicate, folder, itemOf, keep, refold, refresh, relink, remove, rename, restoreStock, say, shotOf, stock, studio, taken, unfold, usersOf, visible, type Item, type Notes, type Origin } from "./stock.svelte";
  import { effectsIn, parcelOf } from "./tryout";
  import { bench, type Candidate } from "../patch/swapper.svelte";
  import type { Session } from "../session.svelte";
  import { factory, factoryOf, madeOf, originOf } from "./factory";
  import { hit, hush, lineOf, loudness, wave } from "./hit";
  import { partOf } from "./part";
  import { drawn, everything, facets, facetsOf, orders, sameSearch, sought, textOf, type Drawing, type Entry, type Source } from "./seek";
  import { dropSearch, forgetHeard, listened, saveSearch, setGallery, setLevel, star, view } from "./shelfview.svelte";
  import { recordings } from "../library";
  import { freeName } from "./stock.svelte";
  import { renamedItem } from "./kinds";
  import SwapBar from "./SwapBar.svelte";
  let {
    p, close, go, send, arrive, quiet, playing, start = "", found: linked = "", wanted, music,
  }: {
    p: Project;
    close: () => void;
    /** Take it where it was sent. Answers with what went wrong, if anything did. */
    go: (way: Way["to"], item: { kind: Kind; data: any; name: string }) => Promise<string | void>;
    /** Make a package of these. */
    send: (keys: string[]) => void;
    /** A file that may be a package. */
    arrive: (file: File) => void;
    /** Stop the music in the studio, so that the two are not heard at once. */
    quiet: () => void;
    /** The studio plays. */
    playing: boolean;
    /** Show this one from the start. */
    start?: string;
    /** Show this one on the Exchange. */
    found?: string;
    /** Something on the Exchange is to be taken in. */
    wanted: (bytes: Uint8Array<ArrayBuffer>, origin: (c: Coming) => Origin, name: string) => void;
    /** When something that is tried in the patch comes in. */
    music?: Pick<Session, "joinsAt">;
  } = $props();
  // svelte-ignore state_referenced_locally
  let there = $state(linked),
    shelf = $state<Exchange>();
  // svelte-ignore state_referenced_locally
  if (linked) view.source = "exchange";
  // svelte-ignore state_referenced_locally
  else if (start) view.source = "mine";
  const source = $derived(view.source),
    out = $derived(source === "exchange"),
    look = $derived(view.searches[source]);
  /** It is asked for nothing until somebody goes there, and stays as it was left after that. */
  let been = $state(view.source === "exchange");
  // svelte-ignore state_referenced_locally
  let open = $state(start),
    trying = $state(false),
    dry = $state(false),
    away = $state(""),
    struck = $state(""),
    notice = $state(""),
    several = $state<string[]>(),
    limit = $state(60),
    more = $state(false),
    strangers = $state(false);
  let list = $state<HTMLElement>();
  onMount(() => void restoreStock().then(refresh));
  // Projects are made and named elsewhere too.
  $effect(() => {
    studio.projects().map((k) => k.name + k.id).join();
    untrack(() => stock.ready && refresh());
  });
  const it = $derived(open ? stock.items.find((i) => i.key === open) : undefined);
  const data = $derived((stock.turn, it && !isFile(it.kind) ? dataOf(it.key) : undefined));
  const needs = $derived(it && (isFile(it.kind) || data) ? needsOf(it.kind, data, it.id === it.name || isFile(it.kind) ? it.id : it.name) : undefined);
  // --- what there is, from here and from Phase ---------------------------------------------
  const swap = $derived(bench.swap?.target ? bench.swap : undefined);
  const known_ = new Map<string, { stamp: string; facets: Entry["facets"]; drawing?: Drawing }>();
  /** What it is good for and how it is drawn, worked out once for each version of it. */
  function insight(key: string, kind: Kind, stamp: string, data: () => any) {
    const old = known_.get(key);
    if (old?.stamp === stamp) return old;
    const nodes = kind === "preset" ? data()?.nodes : kind === "portable" ? data()?.patch.nodes : undefined,
      next = { stamp, facets: facetsOf(kind, nodes), drawing: kind === "preset" ? drawn(key, nodes) : ["instrument", "logic", "machine", "mechanism", "panel", "project", "world", "shader", "model", "sound"].includes(kind) ? drawn(key) : undefined };
    known_.set(key, next);
    return next;
  }
  const made = factory().map((f): Entry => {
    const facets = insight(f.key, f.kind, "1", () => f.make()).facets,
      e = { key: f.key, source: "factory" as const, kind: f.kind, id: f.id, name: f.name, by: f.by, licence: f.licence, version: "1", about: f.about, tags: f.tags, folder: "", fav: false, changed: 0, facets, row: f.row };
    return { ...e, text: textOf(e, (f.sounds ?? []).join(" ")) };
  });
  // The song that is open is worked on with every sound that is put in it. The list stands still
  // under the hand all the same: a project keeps the place it had when the library was opened.
  const first = new Set<string>(studio.projects().map((q) => q.id)),
    stood = new Map<string, number>();
  function since(id: string): number {
    const s = saidOf(id),
      at = stood.get(id) ?? s.edited ?? s.created ?? 0;
    if (songs.ready && (at || first.has(id))) stood.set(id, at);
    return at;
  }
  const mine = $derived(
    stock.items.filter((i) => !i.notes.hidden && !(i.kind === "project" && saidOf(i.id).archived)).map((i): Entry => {
      const n = i.notes,
        e = { key: i.key, source: "mine" as const, kind: i.kind, id: i.id, name: i.name, by: n.by || n.origin?.by || "", licence: n.licence, version: n.version, about: n.about, tags: n.tags, folder: n.folder, fav: !!n.fav, changed: (i.kind === "project" && since(i.id)) || n.changed || 0, facets: insight(i.key, i.kind, `${n.changed ?? 0}`, () => dataOf(i.key)).facets };
      return { ...e, text: textOf(e, n.origin?.by) };
    }),
  );
  const all = $derived(source === "factory" ? made.map((e) => (view.stars.includes(e.key) ? { ...e, fav: true } : e)) : mine);
  const tags = $derived([...new Set(all.flatMap((i) => i.tags))].sort()),
    makers = $derived([...new Set(all.map((i) => i.by).filter(Boolean))].sort((a, b) => a.localeCompare(b))),
    heardAt = $derived(new Map(view.heard.map((h) => [h.key, h.at])));
  const answered = $derived(sought(all, look, heardAt));
  /** Why not, for each thing that cannot take the place of what is swapped. */
  const why = $derived.by(() => {
    const out = new Map<string, string>(),
      s = swap;
    if (!s) return out;
    void [s.target, all];
    untrack(() => {
      for (const e of all) {
        const not = unfit(e, s);
        if (not) out.set(e.key, not);
      }
    });
    return out;
  });
  function unfit(e: Entry, s: NonNullable<typeof swap>): string | undefined {
    if (e.source === "mine" && itemOf(e.key)?.notes.guest) return "It has code that somebody else wrote. Open it and read that first.";
    const p = part(e);
    return "why" in p ? p.why : s.against(p);
  }
  const part = (e: Entry) => partOf(e.kind, dataFor(e), e.name, e.id);
  const dataFor = (e: Entry) => (e.source === "factory" ? madeOf(factoryOf(e.key)!) : isFile(e.kind) ? undefined : dataOf(e.key));
  const fitting = $derived(swap && !strangers ? all.filter((e) => !why.has(e.key)) : all);
  const found = $derived(swap && !strangers ? answered.filter((e) => !why.has(e.key)) : answered);
  // Whoever comes to swap something sees all that fits, and finds the library as it was afterwards.
  let before: { source: Source; look: typeof look } | undefined;
  $effect(() => {
    const on = !!swap;
    untrack(() => {
      if (on && !before) {
        before = { source: view.source, look: { ...view.searches.factory } };
        if (view.source === "exchange") view.source = "factory";
        if (view.source === "mine" && !mine.some((e) => !unfit(e, swap!))) view.source = "factory";
        view.searches.factory = everything();
        leave();
        limit = 60;
        const row = swap!.target!.row;
        if (row !== undefined) (view.source = "factory"), (view.searches.factory.facet = "sound");
      } else if (!on && before) {
        view.source = before.source;
        view.searches.factory = before.look;
        before = undefined;
        strangers = false;
      }
    });
  });
  onMount(() => () => {
    bench.swap?.cancel();
    hush();
    if (before) (view.source = before.source), (view.searches.factory = before.look);
  });
  const candidate = (e: Entry): Candidate => ({ key: e.key, name: e.name, part: () => part(e) });
  function offer(e: Entry) {
    if (!swap) return;
    listened({ key: e.key, name: e.name, kind: e.kind, source: e.source });
    const not = why.get(e.key) ?? unfit(e, swap);
    void swap.offer(not ? { key: e.key, name: e.name, part: () => ({ why: not }) } : candidate(e));
  }
  function step(by: number) {
    const fits = found.filter((e) => !why.has(e.key));
    if (!fits.length || !swap) return;
    const at = fits.findIndex((e) => e.key === swap.candidate?.key),
      next = fits[at < 0 ? (by > 0 ? 0 : fits.length - 1) : (at + by + fits.length) % fits.length];
    limit = Math.max(limit, found.indexOf(next) + 1);
    offer(next);
    void tick().then(() => rowOf(next.key)?.scrollIntoView({ block: "nearest" }));
  }
  async function apply() {
    const s = swap;
    if (!(await s?.apply())) return;
    if (window.innerWidth < 900) close();
    document.querySelector<HTMLElement>(".stage")?.focus({ preventScroll: true });
  }
  const rowOf = (key: string) => list?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
  // --- one place for each source ------------------------------------------------------------
  /** Safari gives no focus to what is pressed, so the one that is opened is named. */
  function remember(opened = "") {
    if (list && !open && !out) view.at[source] = { top: list.scrollTop, key: (opened || undefined) ?? (document.activeElement as HTMLElement | null)?.dataset?.key ?? view.at[source]?.key ?? "" };
  }
  const back = async (focus = true) => {
    await tick();
    const at = view.at[view.source];
    if (!at || !list) return;
    const i = found.findIndex((e) => e.key === at.key);
    if (i >= limit) (limit = i + 1), await tick();
    if (focus && at.key) rowOf(at.key)?.focus({ preventScroll: true });
    list.scrollTo(0, at.top);
  };
  function turnTo(to: Source) {
    if (to === "exchange" && out) return void shelf?.back();
    remember();
    leave();
    several = undefined;
    view.source = to;
    if (to === "exchange") been = true;
    limit = 60;
    void back(false);
  }
  function leave() {
    if (!open) return;
    open = "";
    trying = dry = false;
    notice = "";
    more = false;
    stopHit();
    void back();
  }
  onMount(() => void back(false));
  // The keyboard of an iPad lies over the page, and the page is pushed up behind it. The library
  // keeps to what can be seen, and what is written in the field is answered right under it.
  let eye = $state<{ top: number; height: number }>(),
    seeking = $state(false);
  $effect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const fit = () => {
      const at = document.activeElement as HTMLInputElement | null,
        mine = !!at && !!panelBox?.contains(at) && v.scale < 1.05 && innerHeight - v.height > 120;
      eye = mine ? { top: Math.round(v.offsetTop), height: Math.round(v.height) } : undefined;
      if (mine && !seeking && at.type !== "search") void tick().then(() => at.scrollIntoView({ block: "nearest" }));
      seeking = mine && at.type === "search";
    };
    fit();
    v.addEventListener("resize", fit);
    v.addEventListener("scroll", fit);
    return () => (v.removeEventListener("resize", fit), v.removeEventListener("scroll", fit));
  });
  const entry = $derived(open ? (made.find((e) => e.key === open) ?? mine.find((e) => e.key === open)) : undefined);
  // --- what is heard --------------------------------------------------------------------------
  const beside = $derived(bench.swap?.beside);
  const hearing = $derived(beside && beside.state !== "wrong" ? beside.name : trying ? (entry?.name ?? it?.name ?? "") : struck || away);
  function stop() {
    trying = false;
    if (beside) bench.swap?.cancel();
    shelf?.stop();
    stopHit();
  }
  function stopHit() {
    struck = "";
    hush();
  }
  function attempt(e: Entry) {
    if (trying) return void (trying = false);
    stop();
    quiet();
    listened({ key: e.key, name: e.name, kind: e.kind, source: e.source });
    dry = false;
    trying = true;
  }
  /** In time with what plays, and through a level of its own. */
  function inTime(e: Entry, after = "") {
    if (beside?.key === e.key) return bench.swap?.cancel();
    trying = false;
    stopHit();
    listened({ key: e.key, name: e.name, kind: e.kind, source: e.source });
    void bench.swap?.listen(candidate(e), view.level, after);
  }
  function strike(e: Entry) {
    listened({ key: e.key, name: e.name, kind: e.kind, source: e.source });
    struck = e.name;
    void tried(() => hit(e.id, e.source === "mine", view.level, () => (struck = "")).catch((x) => { struck = ""; throw x; })).then(() => (shape = lineOf(e.id, e.source === "mine") ?? shape));
  }
  function louder(v: number) {
    setLevel(v);
    loudness(v);
    bench.swap?.level(v);
  }
  let shape = $state.raw<number[]>();
  $effect(() => {
    const e = entry;
    shape = undefined;
    if (e?.kind !== "sound") return;
    const known = lineOf(e.id, e.source === "mine");
    shape = known;
    // One's own lies here already. Others are fetched when somebody wants to hear them.
    if (!known && e.source === "mine") void wave(e.id, true).then(() => entry?.key === e.key && (shape = lineOf(e.id, true)), () => {});
  });
  /** One's own recordings are drawn as they sound, one after the other, while nothing else is wanted. */
  let waves = $state.raw<Record<string, Drawing>>({});
  $effect(() => {
    if (source !== "mine" || open) return;
    const list = found.slice(0, limit).filter((e) => e.kind === "sound" && !untrack(() => waves[e.key]));
    let off = false;
    void (async () => {
      for (const e of list) {
        if (!lineOf(e.id, true)) await new Promise((ok) => setTimeout(ok, 30)), off || (await wave(e.id, true).catch(() => {}));
        if (off) return;
        const line = lineOf(e.id, true);
        if (line) waves = { ...waves, [e.key]: { seed: known_.get(e.key)?.drawing?.seed ?? 0, bars: line.flatMap((v, i) => (i % 2 ? [] : [[i / 64, 0.016, v] as [number, number, number]])), solid: true } };
      }
    })();
    return () => void (off = true);
  });
  const pictureOf = (key: string) => waves[key] ?? known_.get(key)?.drawing;
  const from_ = $derived(open.startsWith("factory/") ? factoryOf(open) : undefined);
  const stuff = $derived(from_ ? madeOf(from_) : undefined);
  const wants = $derived(from_ ? needsOf(from_.kind, stuff, from_.kind === "sound" ? from_.id : from_.name) : undefined);
  const copies = $derived(from_ ? stock.items.filter((i) => i.notes.origin?.id === originOf(from_).id) : []);
  async function copyIt() {
    const f = from_!;
    await tried(async () => {
      const name = freeName(f.kind, f.name),
        d = renamedItem(f.kind as Made, madeOf(f), name) as any;
      if (f.kind === "portable" || f.kind === "project") d.id = f.kind === "portable" ? "p" + crypto.randomUUID().slice(0, 8) : crypto.randomUUID();
      const key = await keep(f.kind as Made, d, { by: "", licence: "", tags: f.tags, about: f.about, origin: originOf(f) });
      view.source = "mine";
      show(key);
      tell("This copy is yours to change. The one that Phase comes with stays as it is.");
    });
  }
  async function placeMade(way: Way["to"]) {
    const f = from_!;
    trying = false;
    await tried(async () => {
      const wrong = await go(way === "open" ? "new" : way, { kind: f.kind, data: madeOf(f), name: f.kind === "sound" ? f.id : f.name });
      if (wrong) tell(wrong);
      else if (window.innerWidth < 900) close();
    });
  }
  const hearable = $derived(!!entry && !["project", "panel", "picture", "film", "model", "shader", "world"].includes(entry.kind));
  const onlyFx = $derived(!!entry && entry.kind === "preset" && (entry.facets.includes("effect") && !entry.facets.includes("instrument") && !entry.facets.includes("pattern")));
  const fx = $derived(entry && (from_ || data) ? effectsIn(entry.kind, from_ ? stuff : data) : []);
  const lookOf = (i: { kind: Kind; key: string }) => (i.kind === "portable" ? groupOf((i.key.startsWith("factory/") ? madeOf(factoryOf(i.key)!) : dataOf(i.key)).patch).look : undefined);
  const shotFor = (e: Entry) => { const i = e.source === "mine" ? itemOf(e.key) : undefined; return i ? shotOf(i) : ""; };
  const tell = (text: string) => (notice = text);
  const tried = async (run: () => Promise<unknown>) => {
    try {
      await run();
    } catch (e) {
      tell(e instanceof Error ? e.message : String(e));
    }
  };
  $effect(() => void (playing && untrack(() => (trying = false))));
  function show(key: string) {
    remember(key);
    stopHit();
    dry = false;
    open = key;
    trying = false;
    notice = "";
    more = false;
    tick().then(() => list?.scrollTo(0, 0));
  }
  // --- into the project ---------------------------------------------------------------
  async function place(i: Item, way: Way["to"]) {
    const d = await admitted(i, isFile(i.kind) ? undefined : dataOf(i.key));
    if (!isFile(i.kind) && !d) return;
    trying = false;
    await tried(async () => {
      const wrong = await go(way, { kind: i.kind, data: d, name: isFile(i.kind) ? i.id : i.name });
      if (wrong) tell(wrong);
      else if (window.innerWidth < 900) close();
    });
  }
  // --- held by a finger -----------------------------------------------------------------
  let held: { i: Entry; id: number; x: number; y: number } | undefined,
    ghost = $state.raw<{ i: Entry; x: number; y: number; fits: boolean }>(),
    dragged = false;
  function grab(e: PointerEvent, i: Entry) {
    if (e.button) return;
    dragged = false;
    held = { i, id: e.pointerId, x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  const canGo = (i: Entry) => !["project", "panel"].includes(i.kind) && !!link.take;
  let panelBox = $state<HTMLElement>(),
    from = $state(46);
  // Play and Stop stay in sight above it.
  const settle = () => (from = Math.max(0, document.querySelector(".transport")?.getBoundingClientRect().bottom ?? 46));
  onMount(settle);
  function move(e: PointerEvent) {
    if (held?.id !== e.pointerId) return;
    if (!ghost && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 7) return;
    dragged = true;
    const outside = e.clientX > (panelBox?.getBoundingClientRect().right ?? 0);
    ghost = { i: held.i, x: e.clientX, y: e.clientY, fits: canGo(held.i) && outside && !!link.over?.(e) };
  }
  async function letGo(e: PointerEvent, take = true) {
    if (held?.id !== e.pointerId) return;
    const { i } = held,
      was = ghost,
      outside = e.clientX > (panelBox?.getBoundingClientRect().right ?? 0);
    held = ghost = undefined;
    link.over?.(undefined);
    if (!take || !was || !outside) return;
    if (was.fits) {
      const its = itemOf(i.key),
        d = its ? await admitted(its, isFile(i.kind) ? undefined : dataOf(i.key)) : dataFor(i);
      if (isFile(i.kind) || d) link.take?.(i.kind, d, isFile(i.kind) ? i.id : i.name, e);
    } else {
      const not = ways(i.kind, p)[0].not;
      show(i.key);
      tell(not ? `${not} Start a project with it instead.` : i.kind === "project" ? "A project is opened, and not put in another one." : i.kind === "panel" ? "A panel is not a module. Press “Use it for this project”." : "Open Patch first, and let go of it there.");
    }
  }
  const press = (i: Entry) => (dragged ? (dragged = false) : swap ? offer(i) : several ? (several = several.includes(i.key) ? several.filter((k) => k !== i.key) : [...several, i.key]) : show(i.key));
  // --- what is said about it --------------------------------------------------------------
  const note = (more: Partial<Notes>) => it && tried(() => say(it.key, more));
  async function name() {
    if (!it) return;
    const i = it,
      next = await askName(`Rename ${i.name}`, i.name, { yes: "Rename", wrong: (n) => (!isFile(i.kind) && !["project", "portable"].includes(i.kind) && taken(i.kind, n, i.key) ? "There is one with that name already." : undefined) });
    if (next) await tried(async () => (open = await rename(i.key, next)));
  }
  async function gone() {
    if (!it) return;
    const i = it;
    if (isFile(i.kind)) {
      const users = usersOf(i.kind as FileKind, i.id).filter((u) => !itemOf(u.key)?.notes.hidden);
      if (users.length) {
        const names = users.slice(0, 6).map((u) => `${u.name} (${kindOf(u.kind).title.toLowerCase()})`).join(", ") + (users.length > 6 ? ` and ${users.length - 6} more` : "");
        if (!(await askSure(`Take ${i.name} out of the library?`, `${names} ${users.length === 1 ? "plays" : "play"} it. The file stays in this browser for ${users.length === 1 ? "it" : "them"}, so nothing goes silent. It is only not listed here any more.`, "Take it out", false))) return;
        await tried(() => remove(i.key, false));
        return (open = "");
      }
    }
    const copies = i.kind === "portable" ? copiesOf(i.id) : [];
    // Nothing is asked, since it can be had back.
    if (i.kind === "project") return leave(), void (await tried(() => remove(i.key)));
    const text =
      isFile(i.kind) ? "Nothing in this browser plays it. It cannot be brought back."
      : copies.length ? `${copies.map((c) => c.name).join(", ")} ${copies.length === 1 ? "has a copy of its own and keeps it" : "have copies of their own and keep them"}. This one cannot be brought back.`
      : "Projects that have it keep the copy they have. This one cannot be brought back.";
    if (!(await askSure(`Delete ${i.name}?`, text, "Delete"))) return;
    leave();
    try {
      await remove(i.key);
    } catch (e) {
      show(i.key);
      tell(e instanceof Error ? e.message : String(e));
    }
  }
  // --- lost files ---------------------------------------------------------------------------
  function choose(accept: string, then: (f: File) => Promise<unknown>) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => input.files?.[0] && void tried(() => then(input.files![0]));
    input.click();
  }
  const accepts = { sound: "audio/*", picture: "image/*", film: "video/*", model: ".glb" };
  const take = (k: FileKind, f: File) => (k === "sound" ? adopt(f) : k === "picture" ? adoptPhoto(f, clips.names) : k === "film" ? adoptClip(f, photos.names) : adoptModel(f));
  function find(n: { kind: FileKind; key: string }) {
    const key = it!.key;
    choose(accepts[n.kind], async (f) => {
      const to = await take(n.kind, f);
      await relink(key, { [n.key]: to });
      tell(`${to.replace(/^own_/, "")} is played in its place.`);
    });
  }
  const others = (k: FileKind) => stock.items.filter((i) => i.kind === k);
  // --- more of them ---------------------------------------------------------------------------
  async function bring(e: Event & { currentTarget: HTMLInputElement }) {
    const files = [...(e.currentTarget.files ?? [])];
    e.currentTarget.value = "";
    for (const f of files) {
      if (/\.(phase|phase-backup|json)$/i.test(f.name)) return arrive(f);
      await tried(async () => {
        const k: FileKind = clipFile(f) ? "film" : /\.glb$/i.test(f.name) ? "model" : f.type.startsWith("image/") ? "picture" : "sound",
          to = await take(k, f);
        view.source = "mine";
        await say(`${k}/${to}`, { changed: Date.now(), ...(view.searches.mine.folder ? { folder: view.searches.mine.folder } : {}), hidden: undefined });
        show(`${k}/${to}`);
      });
    }
  }
  const panelHere = $derived(p.surface?.controls.length);
  let keeping = $state(false);
  const chosen = () => link.chosen?.();
  async function keepPanel() {
    keeping = false;
    const surface = $state.snapshot(p.surface)!;
    const to = await link.keep?.("panel", { name: "", surface, bpm: p.bpm, ...(p.patch && p.patch.code === p.code ? { patch: $state.snapshot(p.patch) } : {}) }, p.name);
    if (to) (view.source = "mine"), show("panel/" + to);
  }
  async function newFolder() {
    const n = await askName("New folder", "", { yes: "Make it" });
    if (n) await tried(async () => { await folder(n); view.searches.mine.folder = n; });
  }
  async function renameFolder() {
    const was = look.folder,
      n = await askName(`Rename ${was}`, was, { yes: "Rename" });
    if (n) await tried(async () => { await refold(was, n); look.folder = n; });
  }
  async function dropFolder() {
    if (!(await askSure(`Take away the folder ${look.folder}?`, "What is in it stays in the library.", "Take away", false))) return;
    await tried(async () => { await unfold(look.folder); look.folder = ""; });
  }
  const inWords = $derived(!it || !data ? [] : it.kind === "logic" ? rulesInWords(data) : it.kind === "machine" || it.kind === "mechanism" ? machineInWords(data) : it.kind === "panel" ? panelInWords(data) : it.kind === "project" ? projectInWords(data) : []);
  let picture = $state("");
  $effect(() => {
    const i = it;
    picture = "";
    if (i?.kind !== "picture" && i?.kind !== "film") return;
    let url = "",
      off = false;
    void bytesOf(i.kind, i.id).then((f) => { if (f && !off) picture = url = URL.createObjectURL(new Blob([f.data], { type: f.type })); });
    return () => ((off = true), url && URL.revokeObjectURL(url));
  });
  let saving = $state(false);
  async function keepSearch() {
    saving = false;
    const n = await askName("Save this search", look.query, { yes: "Save", says: (n) => (view.saved.some((s) => s.name === n) ? `Update ${n}` : undefined) });
    if (n) saveSearch(n);
  }
  function rove(e: KeyboardEvent) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key) || !(e.target as HTMLElement).closest(".all")) return;
    const rows = [...list!.querySelectorAll<HTMLElement>(".all .row")],
      at = rows.findIndex((r) => r.closest("li") === (e.target as HTMLElement).closest("li")),
      next = e.key === "Home" ? 0 : e.key === "End" ? rows.length - 1 : at + (e.key === "ArrowDown" ? 1 : -1);
    if (!rows[next]) return;
    e.preventDefault();
    rows[next].focus();
  }
  function keys(e: KeyboardEvent) {
    if (e.key !== "Escape" || document.querySelector("dialog[open], .paper")) return;
    if (ghost) (held = ghost = undefined), link.over?.(undefined);
    else if (saving) saving = false;
    else if (swap && !open) swap.cancel(), document.querySelector<HTMLElement>(".stage")?.focus({ preventScroll: true });
    else if (open) leave();
    else if (beside || struck) stop();
    else if (out && shelf?.back()) void 0;
    else close();
    e.stopPropagation();
    e.preventDefault();
  }
</script>

{#snippet row(i: Entry)}
  <li class={{ out: why.has(i.key) }}>
    <button class={["row", { chosen: swap ? swap.candidate?.key === i.key : several?.includes(i.key) }]} data-key={i.key} aria-pressed={swap ? swap.candidate?.key === i.key : several ? several.includes(i.key) : undefined} onpointerdown={(e) => grab(e, i)} onpointermove={move} onpointerup={(e) => letGo(e)} onpointercancel={(e) => letGo(e, false)} onclick={() => press(i)}>
      <Glyph kind={i.kind} shot={shotFor(i)} look={lookOf(i)} drawing={pictureOf(i.key)} large={view.gallery} />
      <span class="said"><b>{i.name}</b><small>{why.get(i.key) ?? kindOf(i.kind).title + (i.source === "factory" ? (i.about ? " · " + i.about : "") : (i.by ? " · " + i.by : "") + (i.folder && !look.folder ? " · " + i.folder : ""))}</small></span>
    </button>
    {#if swap}<button class="star" title="More about it" aria-label={`More about ${i.name}`} onclick={() => show(i.key)}><Info /></button>
    {:else}
      {#if !several && i.kind !== "picture" && i.kind !== "film"}<button class="star" title="Try it by itself" aria-label={`Try ${i.name}`} onclick={() => { show(i.key); const e = i; void tick().then(() => attempt(e)); }}><Play /></button>{/if}
      <button class={["star", { on: i.fav }]} title={i.fav ? "Not a favourite any more" : "Make it a favourite"} aria-label={`Favourite, ${i.name}`} aria-pressed={i.fav} onclick={() => (i.source === "factory" ? star(i.key) : tried(() => say(i.key, { fav: !i.fav })))}><Star /></button>
    {/if}
  </li>
{/snippet}
{#snippet listen(e: Entry)}
  {#if e.kind === "sound"}
    <div class="wave">{#if shape}<svg viewBox="0 0 64 20" preserveAspectRatio="none" role="img" aria-label={"The shape of " + e.name}>{#each shape as v, i}<rect x={i} y={10 - v * 9.5} width=".7" height={Math.max(0.4, v * 19)} />{/each}</svg>{:else}<small>{e.id.startsWith("syn:") ? "Made while it plays, so there is no recording to look at." : "Its shape is drawn when it has been fetched."}</small>{/if}
      {#if e.source === "mine" || recordings(e.id).length}<button class="bordered" onclick={() => strike(e)}><Play />Play it once</button>{/if}</div>
  {/if}
  {#if swap}<button class="bordered strong" disabled={!!unfit(e, swap)} onclick={() => { leave(); offer(e); }}>Hear it in the place of {swap.name}</button>{#if unfit(e, swap)}<p class="warn">{unfit(e, swap)}</p>{/if}
  {:else if playing && hearable && bench.swap && !itemOf(e.key)?.notes.guest}
    <div class="does">
      {#if onlyFx && bench.from}<button class="bordered" aria-pressed={beside?.key === e.key} onclick={() => inTime(e, bench.from!.id)}>{beside?.key === e.key ? "Stop hearing it" : `Hear ${bench.from.name} through it`}</button>
      {:else if !onlyFx}<button class="bordered" aria-pressed={beside?.key === e.key} title="It comes in at the next bar, at the tempo and in the key of the project, and leaves the patch as it is" onclick={() => inTime(e)}>{beside?.key === e.key ? "Stop hearing it" : "Hear it in time with the project"}</button>
      {:else}<small>Choose something that sounds in the patch, and hear it through this.</small>{/if}
    </div>
    {#if beside?.key === e.key}<p role="status" class={{ warn: beside.state === "wrong" }}>{beside.state === "wrong" ? beside.why : beside.state === "loading" ? "It comes in at the next bar." : "It plays along. Your patch has not changed."}</p>{/if}
  {/if}
{/snippet}

<svelte:window onkeydowncapture={keys} onresize={settle} />
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<aside class={["stock", { wide: view.gallery && !swap && !open && !out, seeking }]} aria-label="Library" bind:this={panelBox} style:top={(eye?.top ?? from) + "px"} style:height={eye && eye.height + "px"} style:bottom={eye && "auto"}>
  <div class="top">
    {#if open}<button class="back" onclick={leave}><ArrowLeft />{source === "factory" ? "Factory" : "Mine"}</button>{:else}<h2 class="sr">Library</h2><div class="tabs" role="group" aria-label="Where to look"><button class="tab" title="What you have made and kept, in this browser" aria-pressed={source === "mine"} onclick={() => turnTo("mine")}>Mine</button><button class="tab" title="What Phase comes with" aria-pressed={source === "factory"} onclick={() => turnTo("factory")}>Factory</button><button class="tab" title="What others have given out" aria-pressed={out} onclick={() => turnTo("exchange")}>Exchange</button></div>{/if}
    <span class="grow"></span>
    {#if !open && !out && !swap}<button title="Your projects by themselves: what you worked on last, versions, sets, archive and trash" onclick={() => (remember(), doors.collect())}><FolderOpen />Projects</button>{/if}
    <button aria-label="Close the library" title="Close" onclick={close}><X /></button>
  </div>
  {#if swap}<SwapBar {swap} joins={music?.joinsAt} {step} {apply} />{/if}
  {#if been}<div class={["away", { gone: !out || !!open }]}><Exchange bind:this={shelf} start={there} {playing} {quiet} take={wanted} version={(key) => send([key])} level={view.level} tries={(name) => (away = name)} swapping={swap?.name} /></div>{/if}
  {#if !out || open}
  {#if !open}
    <label class="seek"><Search /><input type="search" placeholder="Find by name, maker, tag or what it does" aria-label="Find in the library" bind:value={look.query} oninput={() => (limit = 60)} />
      <button type="button" title={view.gallery ? "Show it as a list" : "Show it as pictures"} aria-label={view.gallery ? "Show it as a list" : "Show it as pictures"} aria-pressed={view.gallery} onclick={() => setGallery(!view.gallery)}>{#if view.gallery}<List />{:else}<LayoutGrid />{/if}</button></label>
    <div class={["sorts", { one: !!swap }]} role="group" aria-label="Kind">
      <button aria-pressed={look.facet === "all"} onclick={() => (look.facet = "all")}>All<small>{fitting.length}</small></button>
      <button aria-pressed={look.facet === "fav"} onclick={() => (look.facet = "fav")}>Favourites<small>{fitting.filter((i) => i.fav).length}</small></button>
      {#if heardAt.size}{const n = $derived(fitting.filter((i) => heardAt.has(i.key)).length)}<button aria-pressed={look.facet === "heard"} title="What you tried last. Only this browser knows" onclick={() => (look.facet = "heard")}>Heard<small>{n}</small></button>{/if}
      {#each facets as k}{const n = $derived(fitting.filter((i) => i.facets.includes(k.facet)).length)}{#if n || look.facet === k.facet}<button aria-pressed={look.facet === k.facet} title={k.says} onclick={() => ((look.facet = k.facet), (limit = 60))}>{k.many}<small>{n}</small></button>{/if}{/each}
    </div>
    <div class="places">
      {#if source === "mine"}<Folder /><select aria-label="Folder" bind:value={look.folder}><option value="">Every folder</option>{#each stock.folders as f}<option>{f}</option>{/each}</select>
      {#if look.folder}<button aria-label="Rename the folder" title="Rename the folder" onclick={renameFolder}><Pencil /></button><button aria-label="Take away the folder" title="Take away the folder" onclick={dropFolder}><Trash2 /></button>{/if}
      <button aria-label="New folder" title="New folder" onclick={newFolder}><FolderPlus /></button>{/if}
      {#if tags.length}<select aria-label="Tag" bind:value={look.tag}><option value="">Any tag</option>{#each tags as t}<option>{t}</option>{/each}</select>{/if}
      {#if makers.length > 1}<select aria-label="Maker" bind:value={look.by}><option value="">Any maker</option>{#each makers as t}<option>{t}</option>{/each}</select>{/if}
      <select aria-label="Order" bind:value={look.order}>{#each Object.entries(orders).filter(([k]) => source === "mine" || k !== "changed") as [k, v]}<option value={k}>{v}</option>{/each}{#if source === "factory"}<option value="changed">As Phase lists them</option>{/if}</select>
      <span class="holds"><button aria-label="Saved searches" title="Saved searches" aria-expanded={saving} onclick={() => (saving = !saving)}><Bookmark /></button>
        {#if saving}<div class="menu keepers"><button disabled={sameSearch(look, everything())} onclick={keepSearch}>{sameSearch(look, everything()) ? "Search or filter first, then save it here" : "Save this search"}</button>{#each view.saved as s (s.name)}<div class="saved"><button onclick={() => { saving = false; if (s.songs) return doors.collect("saved:" + s.name); turnTo(s.source); view.searches[s.source] = { ...s.search }; }}>{s.name}<small>{s.songs ? "Projects" : s.source === "mine" ? "Mine" : s.source === "factory" ? "Factory" : "Exchange"}</small></button><button aria-label={`Forget the search ${s.name}`} title="Forget it" onclick={() => dropSearch(s.name)}><X /></button></div>{/each}</div>{/if}
      </span>
      <span class="grow"></span>
      {#if look.facet === "heard"}<button onclick={() => { forgetHeard(); look.facet = "all"; }}>Forget these</button>
      {:else if source === "mine" && !swap}<button title={several ? "Done" : "Choose several"} aria-label={several ? "Done" : "Choose several"} aria-pressed={!!several} onclick={() => (several = several ? undefined : [])}>{#if several}<Check />{:else}<ListChecks />{/if}</button>{/if}
      {#if !sameSearch({ ...look, order: "changed" }, everything())}<button onclick={() => (view.searches[source] = { ...everything(), order: look.order })}>Clear</button>{/if}
    </div>
    {#if view.full}<p class="hint">This browser has no room to remember what you heard and searched for. Everything else works.</p>{/if}
  {/if}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="rows" bind:this={list} onkeydown={rove}>
    {#if notice}<p class="notice" role="status">{notice}</p>{/if}
    {#if !stock.ready && source === "mine"}<p>Looking at your shelves…</p>
    {:else if from_ && entry}
      {const f = $derived(from_)}
      {const e = $derived(entry)}
      {#key f.key}
        <div class="card">
          <div class="who"><Glyph kind={f.kind} look={lookOf(e)} drawing={known_.get(f.key)?.drawing} /><div><h3>{f.name}</h3><small>{kindOf(f.kind).title} by {f.by}. Comes with Phase</small></div>
            <button class={["star", { on: view.stars.includes(f.key) }]} aria-label="Favourite" aria-pressed={view.stars.includes(f.key)} title="Favourite" onclick={() => star(f.key)}><Star /></button></div>
          <p>{f.about}</p>
          {#if trying && wants}
            <Try name={f.name} level={view.level} dry={dry ? fx : []} load={() => parcelOf(f.kind, stuff, f.kind === "sound" ? f.id : f.name, wants!, bytesOf, { by: f.by }, atHand)} />
            <small>It plays on its own here, and has not touched your project.</small>
          {/if}
          <div class="does">
            <button class="bordered" aria-pressed={trying} onclick={() => attempt(e)}>{trying ? "Stop trying it" : "Try it"}</button>
            {#if trying && fx.length}<button class="bordered" aria-pressed={dry} onclick={() => (dry = !dry)}>{dry ? "Without the effect" : "With the effect"}</button>{/if}
            {#if !swap}{#each ways(f.kind, p) as w (w.to)}<button class={["bordered", { strong: w === ways(f.kind, p)[0] || !w.not }]} disabled={!!w.not} onclick={() => placeMade(w.to)}>{w.to === "open" ? "Open a copy of it" : w.label}</button>{/each}{/if}
          </div>
          {@render listen(e)}
          {#each ways(f.kind, p).filter((w) => w.not) as w}<p class="warn">{w.not}</p>{/each}
          {#if f.kind !== "sound"}<div class="tasks"><button onclick={copyIt}><Copy />Make a copy in Mine</button></div>{#if copies.length}<p>You have {copies.map((c) => c.name).join(" and ")}, made from it.</p>{/if}{/if}
          {#if f.tags.length}<div class="does tags">{#each f.tags as t}<button onclick={() => { view.searches.factory = { ...everything(), tag: t }; leave(); }}>{t}</button>{/each}</div>{/if}
          <dl><dt>Terms</dt><dd>{f.licence}</dd>
            {#if wants?.library.length}<dt>Fetches</dt><dd>{wants.library.map((l) => l.name).join(", ")} from the free sound library, the first time it is heard</dd>{:else}<dt>Fetches</dt><dd>Nothing. It is here already</dd>{/if}
            {#if f.kind === "preset" && stuff.nodes.length > 1}<dt>In it</dt><dd>{stuff.nodes.map((n: any) => title(n)).join(", ")}</dd>{/if}</dl>
        </div>
      {/key}
    {:else if it}
      {#key it.key}
        <div class="card">
          <div class="who"><Glyph kind={it.kind} shot={shotOf(it)} look={lookOf(it)} drawing={pictureOf(it.key)} /><div><h3>{it.name}</h3><small>{kindOf(it.kind).title}{it.notes.by ? " by " + it.notes.by : ""}{it.notes.version !== "1" ? " · version " + it.notes.version : ""}</small></div>
            <button class={["star", { on: it.notes.fav }]} aria-label="Favourite" aria-pressed={!!it.notes.fav} title={it.kind === "project" ? "Favourite. It is pinned under the name of the project too" : "Favourite"} onclick={() => note({ fav: !it!.notes.fav })}><Star /></button></div>
          {#if it.notes.about}<p>{it.notes.about}</p>{/if}
          {#if it.notes.how}<p><b>How to play it.</b> {it.notes.how}</p>{/if}
          {#if it.kind === "picture" && picture}<img class="large" src={picture} alt={it.name} />
          {:else if it.kind === "film" && picture}<!-- svelte-ignore a11y_media_has_caption --><video class="large" src={picture} controls playsinline></video>
          {:else if trying && needs}
            {const i = $derived(it)}
            <Try name={i.name} level={view.level} dry={dry ? fx : []} shot={["project", "shader", "world", "model", "panel"].includes(i.kind) && !shotOf(i) ? (d) => void say(i.key, { shot: d }).catch(() => {}) : undefined} load={() => parcelOf(i.kind, data, isFile(i.kind) ? i.id : i.name, needs!, bytesOf, { by: i.notes.by }, atHand)} />
            <small>It plays on its own here, and has not touched your project.</small>
          {/if}
          <div class="does">
            {#if it.kind !== "picture" && it.kind !== "film"}<button class="bordered" aria-pressed={trying} onclick={() => entry && attempt(entry)}>{trying ? "Stop trying it" : "Try it"}</button>{/if}
            {#if trying && fx.length}<button class="bordered" aria-pressed={dry} onclick={() => (dry = !dry)}>{dry ? "Without the effect" : "With the effect"}</button>{/if}
            {#if !swap}{#each ways(it.kind, p) as w (w.to)}<button class={["bordered", { strong: w === ways(it!.kind, p)[0] || !w.not }]} disabled={!!w.not} onclick={() => place(it!, w.to)}>{w.label}</button>{/each}{/if}
          </div>
          {#if entry}{@render listen(entry)}{/if}
          {#each ways(it.kind, p).filter((w) => w.not) as w}<p class="warn">{w.not}</p>{/each}
          {#if it.notes.guest}<p class="warn">It has code that somebody else wrote. You are asked before it runs in your project. When you try it here it runs behind glass.</p>{/if}
          {#if inWords.length}<ul class="words">{#each inWords.slice(0, more ? 200 : 8) as w}<li>{w}</li>{/each}</ul>{#if inWords.length > 8 && !more}<button onclick={() => (more = true)}>Show all {inWords.length}</button>{/if}{/if}
          {#if needs && !isFile(it.kind) && (needs.files.length || needs.library.length || needs.requests.length)}
            <h4>What it needs</h4>
            {#each needs.files as f (f.key)}
              <div class={["need", { bad: f.missing }]}><b>{f.notes.title || f.name.replace(/^own_/, "")}</b><small>{kindOf(f.kind).title}, {f.by.join(", ")}{f.missing ? ". It is not in this browser, so " + (f.kind === "sound" ? "it is silent." : "it is empty.") : ""}</small>
                <button onclick={() => find(f)}>{f.missing ? "Find the file" : "Use another file"}</button>
                {#if others(f.kind).length > (f.missing ? 0 : 1)}<select aria-label={"Use another for " + f.name} value="" onchange={(e) => { const to = e.currentTarget.value; if (to) void tried(() => relink(it!.key, { [f.key]: to })); }}><option value="">Use one of yours…</option>{#each others(f.kind).filter((o) => o.id !== f.name) as o}<option value={o.id}>{o.name}</option>{/each}</select>{/if}</div>
            {/each}
            {#if needs.library.length}<p>From the free sound library: {needs.library.map((l) => l.name).join(", ")}.</p>{/if}
            {#each needs.requests as r}<p class="warn">Asks for {r}</p>{/each}
          {/if}
          <div class="tasks">
            <button onclick={name}><Pencil />Rename</button>
            {#if it.kind === "project"}<button onclick={() => doors.collect("song:" + it!.id)}><History />Versions, notes and sets</button>{/if}
            {#if !isFile(it.kind)}<button onclick={() => tried(async () => show(await duplicate(it!.key)))}><Copy />Duplicate</button>{/if}
            <button onclick={() => send([it!.key])}><Download />Make a package</button>
            <button onclick={gone}><Trash2 />{it.kind === "project" ? "Move to trash" : "Delete"}</button>
          </div>
          <h4>What is said about it</h4>
          <div class="form">
            <label>Made by<input maxlength="80" value={it.notes.by} placeholder="Nobody is named unless you write it" onchange={(e) => note({ by: e.currentTarget.value })} /></label>
            <label>Version<input maxlength="20" value={it.notes.version} onchange={(e) => note({ version: e.currentTarget.value })} /></label>
            <label>Folder<select aria-label="Folder" value={it.notes.folder} onchange={(e) => note({ folder: e.currentTarget.value })}><option value="">None</option>{#each stock.folders as f}<option>{f}</option>{/each}</select></label>
            <label>Tags<input value={it.notes.tags.join(", ")} placeholder="dark, slow" onchange={(e) => note({ tags: e.currentTarget.value.split(",") })} /></label>
            <label class="broad">What others may do with it<select value={it.notes.licence} onchange={(e) => note({ licence: e.currentTarget.value })}><option value="">Not said</option>{#each licences as l}<option value={l.name}>{l.name}: {l.says}</option>{/each}</select></label>
            <label class="broad">Credits<textarea rows="2" maxlength="1000" value={it.notes.credit} onchange={(e) => note({ credit: e.currentTarget.value })}></textarea></label>
            <label class="broad">What it is<textarea rows="2" maxlength="1000" value={it.notes.about} onchange={(e) => note({ about: e.currentTarget.value })}></textarea></label>
            <label class="broad">How to play it<textarea rows="2" maxlength="2000" value={it.notes.how} onchange={(e) => note({ how: e.currentTarget.value })}></textarea></label>
          </div>
          {#if it.notes.origin}<p>Made from <b>{it.notes.origin.name}</b>{it.notes.origin.by ? " by " + it.notes.origin.by : ""}{it.notes.origin.licence ? ", " + it.notes.origin.licence : ""}.{#if cameFrom(it.notes.origin.url)} <button class="link" onclick={() => { const to = cameFrom(it!.notes.origin!.url)!; open = ""; trying = false; there = to; been = true; view.source = "exchange"; void shelf?.see(to); }}>See it on the Exchange</button>{:else if it.notes.origin.url} <a href={it.notes.origin.url} target="_blank" rel="noreferrer">See the first one</a>{/if}</p>{/if}
        </div>
      {/key}
    {:else}
      <ul class={["all", { gallery: view.gallery }]}>{#each found.slice(0, limit) as i (i.key)}{@render row(i)}{/each}</ul>
      {#if found.length > limit}<button class="further" onclick={() => (limit += 60)}>Show {Math.min(60, found.length - limit)} more</button>{/if}
      {#if source === "mine" && !swap && all.length && sameSearch({ ...look, order: "changed" }, everything())}<button class="further" title="One file with all of it, to keep somewhere else. Bring it in to have it back" onclick={() => doors.sheet({ is: "backup" })}>Save a copy of everything</button>{/if}
      {#if swap && why.size}<button class="further" aria-pressed={strangers} onclick={() => (strangers = !strangers)}>{strangers ? "Show only what fits" : `Show ${why.size} that ${why.size === 1 ? "does" : "do"} not fit, and why`}</button>{/if}
      {#if !found.length}<p class="none">{look.facet === "fav" && !look.query ? "Press the star on something, and it is here." : swap && answered.length ? `Nothing here fits in the place of ${swap.name}.` : all.length && !sameSearch({ ...look, order: "changed" }, everything()) ? "Nothing here answers to that." : "Nothing is kept yet. What Phase comes with is under Factory."}</p>{/if}
    {/if}
  </div>
  {#if several && !open}<div class="chosen-bar"><small>{several.length} chosen</small><span class="grow"></span><button class="bordered" onclick={() => (several = found.map((i) => i.key))}>All of these</button><button class="bordered strong" disabled={!several.length} onclick={() => send(several!)}><Download />Make a package</button></div>
  {:else if !open && !swap && !hearing}<div class="foot"><p>Press one to see it, or drag it into the patch.</p>{#if source === "mine"}
      <span class="holds"><button aria-expanded={keeping} title="Keep something from this project" onclick={() => (keeping = !keeping)}><Plus />Keep</button>
        {#if keeping}{const c = $derived(chosen())}<div class="menu keepers"><button disabled={!c} onclick={() => ((keeping = false), c?.keep())}>{c ? `“${c.name}” from the patch` : "Choose something in Patch to keep it"}</button><button disabled={!panelHere} onclick={keepPanel}>{panelHere ? "The panel of this project" : "This project has no panel"}</button></div>{/if}
      </span>
      <label class="bring" title="A package, a portable, a project, a sound, a picture, a film or a model"><Import />Bring in<input type="file" multiple accept=".phase,.phase-backup,.json,.glb,audio/*,image/*,video/*" onchange={bring} /></label>
{/if}</div>{/if}
  {/if}
  {#if hearing}
    <div class="heard" role="group" aria-label="What you are trying"><button class="bordered strong" onclick={stop}><Square />Stop</button><span><small>Trying</small><b>{hearing}</b></span>
      <label title="How loud what you try is. It is kept apart from the project"><Volume2 /><input type="range" aria-label="How loud what you try is" min="0" max="1" step="0.01" value={view.level} oninput={(e) => louder(+e.currentTarget.value)} /></label></div>
  {/if}
</aside>
{#if ghost}<div class={["ghost", { fits: ghost.fits }]} style:left={ghost.x + "px"} style:top={ghost.y + "px"}><Glyph kind={ghost.i.kind} shot={shotFor(ghost.i)} look={lookOf(ghost.i)} drawing={pictureOf(ghost.i.key)} /><b>{ghost.i.name}</b></div>{/if}

<style>
  .stock {
    position: fixed;
    z-index: 31;
    left: 0;
    bottom: 0;
    display: flex;
    flex-direction: column;
    width: min(430px, 100vw);
    background: var(--panel);
    border-right: 2px solid var(--ink);
    font: 12px var(--ui);
  }
  .top,
  .places,
  .chosen-bar {
    display: flex;
    align-items: center;
    flex: none;
    gap: 2px;
    padding: 6px 8px 6px 14px;
  }
  .sorts.one {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .sorts.one button {
    flex: none;
  }
  /* There is room to look around while nothing in the patch is waited for. */
  .stock.wide {
    width: min(780px, 100vw);
  }
  .foot {
    display: flex;
    align-items: center;
    flex: none;
    gap: 4px;
    padding: 6px 8px 6px 14px;
    color: var(--sub);
    border-top: 1px solid var(--line);
  }
  .foot p {
    flex: 1;
  }
  .foot .keepers {
    top: auto;
    bottom: 42px;
  }
  .places {
    flex-wrap: wrap;
  }
  .places > :global(svg:first-child) {
    margin-right: 6px;
    color: var(--sub);
  }
  .tabs {
    gap: 6px;
    display: flex;
  }
  :global(.stock.receives) {
    outline: 3px solid var(--accent);
    outline-offset: -3px;
  }
  .away {
    display: contents;
  }
  .away.gone {
    display: none;
  }
  .heard {
    display: flex;
    align-items: center;
    flex: none;
    gap: 10px;
    padding: 8px 14px;
    border-top: 2px solid var(--accent);
  }
  .heard > span {
    display: grid;
    flex: 1;
    min-width: 0;
  }
  .heard b {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--ink);
  }
  .heard label {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .heard input {
    width: 90px;
    accent-color: var(--accent);
  }
  .saved {
    display: flex;
  }
  .saved > :first-child {
    flex: 1;
    display: flex;
    justify-content: space-between;
    gap: 8px;
  }
  li.out .row {
    opacity: 0.6;
  }
  .wave {
    display: grid;
    gap: 8px;
    justify-items: start;
  }
  .wave svg {
    width: 100%;
    height: 72px;
    background: var(--bg);
    fill: var(--accent);
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 5px 14px;
    margin: 0;
  }
  dt {
    color: var(--sub);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .all.gallery {
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 8px;
  }
  .gallery li {
    flex-wrap: wrap;
    justify-content: flex-end;
    align-content: space-between;
  }
  .gallery .row {
    flex: 1 0 100%;
    flex-direction: column;
    align-items: stretch;
    height: auto;
  }
  .top .back {
    margin-left: -8px;
  }
  h2 {
    font: 800 24px/1 var(--display);
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
  }
  .tab {
    padding: 4px 6px 4px 0;
    font: 800 18px/1 var(--display);
    color: var(--faint);
  }
  .tab[aria-pressed="true"],
  .tab:hover:hover {
    color: var(--ink);
    background: none;
  }
  .link {
    padding: 0;
    color: var(--ink);
    text-decoration: underline;
  }
  h3 {
    font: 750 20px/1.15 var(--display);
    overflow-wrap: anywhere;
  }
  h4 {
    margin-top: 8px;
    font: 750 14px/1.2 var(--display);
  }
  .grow {
    flex: 1;
  }
  .bring {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 9px;
    color: var(--soft);
    font-size: 12.5px;
    cursor: pointer;
  }
  .bring input {
    position: absolute;
    inset: 0;
    width: 100%;
    opacity: 0;
    cursor: pointer;
  }
  .bring:focus-within {
    outline: 2px solid var(--accent);
  }
  .holds {
    position: relative;
  }
  .keepers {
    position: absolute;
    right: 0;
    top: 36px;
    width: 270px;
  }
  .keepers button {
    white-space: normal;
    text-align: left;
    justify-content: start;
  }
  .seek {
    display: flex;
    align-items: center;
    flex: none;
    gap: 9px;
    margin: 0 14px;
    padding: 0 11px;
    height: 40px;
    background: var(--lift);
    color: var(--sub);
  }
  .seek input {
    flex: 1;
    min-width: 0;
    height: 100%;
    background: none;
    border: 0;
    outline: none;
    color: var(--ink);
    font: 13px var(--ui);
  }
  .seek:focus-within {
    outline: 1px solid var(--ink);
  }
  .sorts {
    display: flex;
    flex-wrap: wrap;
    flex: none;
    gap: 4px;
    padding: 9px 14px 3px;
  }
  .sorts button {
    gap: 6px;
    padding: 5px 8px;
    border: 1px solid var(--line);
    font-size: 11.5px;
  }
  .sorts small {
    color: var(--sub);
    font-size: 10.5px;
  }
  .sorts button[aria-pressed="true"],
  .places button[aria-pressed="true"] {
    background: var(--ink);
    color: var(--bg);
  }
  .sorts button[aria-pressed="true"] small {
    color: inherit;
  }
  .places select {
    min-width: 0;
    max-width: 128px;
    font: 12px var(--ui);
  }
  .rows {
    flex: 1;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding: 6px 14px 20px;
  }
  .all {
    display: grid;
    gap: 5px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    min-width: 0;
  }
  .all li {
    display: flex;
    border: 1px solid var(--line);
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: start;
    flex: 1;
    gap: 11px;
    min-width: 0;
    padding: 6px;
    text-align: left;
    cursor: grab;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    touch-action: pan-y;
  }
  .row.chosen {
    background: var(--on);
    outline: 1px solid var(--accent);
  }
  .said {
    display: grid;
    gap: 3px;
    min-width: 0;
  }
  .said b,
  .said small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .said b {
    font: 700 14px/1.15 var(--display);
    color: var(--ink);
  }
  .said small,
  .card small {
    font: 11px/1.4 var(--ui);
    color: var(--sub);
  }
  .star {
    flex: none;
    width: 40px;
    color: var(--faint);
  }
  .star.on {
    color: var(--accent);
  }
  .star.on :global(svg) {
    fill: currentColor;
  }
  .hint,
  .none {
    flex: none;
    padding: 9px 14px;
    color: var(--sub);
    border-top: 1px solid var(--line);
  }
  .none {
    border: 0;
    padding: 24px 0;
  }
  .notice {
    padding: 9px 11px;
    margin-bottom: 8px;
    line-height: 1.5;
    color: var(--ink);
    border: 1px solid var(--accent);
  }
  .chosen-bar {
    padding: 8px 14px;
    gap: 6px;
    border-top: 1px solid var(--line);
  }
  .further {
    width: 100%;
    margin-top: 8px;
    border: 1px solid var(--line);
  }
  .card {
    display: grid;
    gap: 10px;
    line-height: 1.55;
    color: var(--soft);
  }
  .who {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .who > div {
    flex: 1;
    min-width: 0;
  }
  .large {
    display: block;
    width: 100%;
    max-height: 320px;
    object-fit: contain;
    background: #000;
  }
  .does,
  .tasks {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .does button {
    min-height: 38px;
    padding: 0 13px;
  }
  .does.tags button {
    min-height: 28px;
    padding: 0 9px;
    border: 1px solid var(--line);
    font-size: 11.5px;
  }
  .strong:not(:disabled),
  .strong:not(:disabled):hover:hover {
    background: var(--accent);
    color: #050506;
    font-weight: 650;
  }
  .tasks {
    gap: 2px;
    margin: 0 -8px;
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
    padding: 4px 0;
  }
  .warn {
    color: var(--warn);
  }
  .words {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0 0 0 16px;
    list-style: square;
  }
  .need {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 8px;
    padding: 8px 10px;
    border: 1px solid var(--line);
  }
  .need small {
    flex: 1 0 100%;
  }
  .need button {
    padding-left: 0;
  }
  .need select {
    max-width: 190px;
    font: 12px var(--ui);
  }
  .need.bad {
    border: 1px dashed var(--warn);
  }
  .form {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 9px;
  }
  .form label {
    display: grid;
    gap: 4px;
    min-width: 0;
    font-size: 11.5px;
    color: var(--sub);
  }
  .broad {
    grid-column: 1 / -1;
  }
  .form :is(input, textarea, select) {
    width: 100%;
    min-width: 0;
    padding: 8px;
    color: var(--ink);
    background: var(--bg);
    border: 1px solid var(--line);
    font: 13px var(--ui);
    resize: vertical;
  }
  a {
    color: var(--ink);
    text-decoration: underline;
  }
  .ghost {
    position: fixed;
    z-index: 40;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 12px 6px 6px;
    transform: translate(-50%, -50%);
    pointer-events: none;
    background: var(--panel);
    border: 2px dashed var(--faint);
    opacity: 0.85;
  }
  .ghost.fits {
    border: 2px solid var(--accent);
    opacity: 1;
  }
  @media (pointer: coarse) {
    .stock button,
    .does.tags button,
    .bring {
      min-height: 38px;
    }
  }
  .seeking .top,
  .seeking .sorts,
  .seeking .places,
  .seeking .foot {
    display: none;
  }
  .seeking .seek {
    margin-top: 8px;
  }
  /* With a keyboard on the screen, what was found comes first. */
  @media (max-height: 560px) {
    .sorts,
    .places {
      flex-wrap: nowrap;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .sorts button {
      flex: none;
    }
    .foot,
    .places:not(:focus-within) {
      display: none;
    }
  }
</style>
