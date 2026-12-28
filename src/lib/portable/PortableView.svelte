<script lang="ts">
  // One portable, large enough to play, and the four ways to work on it: what is in
  // it, what it looks like, what goes with what, and playing it. The name, the
  // sound, the history and the way out are in the same place in all of them.
  import { onMount, untrack } from "svelte";
  import { ArrowLeft, ArrowDownToLine, Blocks, Cable, FolderOpen, Library, Octagon, PanelLeftClose, PencilRuler, Piano, Play, Plus, Redo2, Send, SlidersVertical, Square, Trash2, Undo2, X } from "lucide-svelte";
  import { panel as cord } from "../midi.svelte";
  import { hands, type Hands } from "../panel/hands";
  import { link } from "../panel/link";
  import type { Project } from "../projects";
  import { find, knob, title, type Group, type Knob, type Patch, type Values } from "../patch/graph";
  import { moduleOf } from "../patch/modules";
  import { scope } from "../patch/sound/preview";
  import { askSure } from "../question.svelte";
  import { notesOf, refresh, restoreStock, say, copiesOf } from "../stock/stock.svelte";
  import { audition } from "./audition.svelte";
  import Build from "./Build.svelte";
  import type { Case } from "./case";
  import type { Finding } from "./check";
  import Connect from "./Connect.svelte";
  import Designer from "./Designer.svelte";
  import { drafted } from "./draft";
  import { alike, dropDraft, drafts, putDraft, type Draft, type View } from "./drafts";
  import Machine from "./Machine.svelte";
  import Plugs from "./Plugs.svelte";
  import type { Port } from "./ports";
  import { untouched, withKnobs } from "./propose";
  import Save from "./Save.svelte";
  import Mini from "./Mini.svelte";
  import { far } from "../engine";
  import { bodies, critters, type Look } from "./look";
  import { joined, neighbours, type Stop, type Test } from "./signal";
  import { newId as freshId } from "./templates";
  import { KNOBS, allowed, dialsOf, fromFile, groupOf, handwritten, hollow, lacking, packed, pedal, players, says, stepsOf, toFile, turnedTo, valueOf, voiceOf, withSteps, type Dial, type Portable } from "./portable";
  import { factory, shelf, shelve, unshelve } from "./shelf";
  import { assigned, clashes, cleared, exposed, freed, lost, nameOf, uncabled, type Clash } from "./wires";
  let {
    graph, id, grip, edit, turn, at, begin, end, time, loud, status, undoable, redoable, undo, redo, close, go, put, inside, toPanel, incoming, born = false, view = $bindable("play"), back: home = "Patch", openLab, reveal, create,
  }: {
    graph: Patch;
    /** The one in the patch that is open. Without it the shelf is. */
    id: string;
    grip: Hands;
    edit: (next: Patch) => void;
    turn: (node: string, change: Values) => void;
    at: (d: Dial) => number;
    begin: () => void;
    end: () => void;
    time: () => number;
    /** How strong the one in the patch is now. */
    loud: (id: string) => number;
    status: string;
    undoable: boolean;
    redoable: boolean;
    undo: () => void;
    redo: () => void;
    close: () => void;
    /** Open another one in the patch, or the shelf. */
    go: (id: string) => void;
    /** Set one from the shelf down in the patch. */
    put: (it: Portable) => void;
    /** See the modules in it. */
    inside: (id: string) => void;
    /** Says how it went. */
    toPanel: (id: string) => string | undefined;
    /** What it goes back to. */
    back?: string;
    /** A file that was dropped on the patch, or an instrument that has just been made. */
    incoming?: Portable;
    /** It is new, so it is a draft until somebody keeps it. */
    born?: boolean;
    view?: View;
    /** Open an animation in Shader Lab. */
    openLab: (node: string) => void;
    /** Show one module in the patch. */
    reveal: (node: string) => void;
    /** Make another one. */
    create: () => void;
  } = $props();
  const mine = $derived((graph.groups ?? []).find((g) => g.id === id && g.look)),
    here = $derived((graph.groups ?? []).filter((g) => g.look));
  let kept = $state.raw<Portable[]>(shelf()),
    waiting = $state.raw<Draft[]>(drafts());
  const ready = factory.map((f) => ({ blurb: f.blurb, it: f.make() }));
  // svelte-ignore state_referenced_locally
  let trial = $state.raw<Portable>(incoming ?? kept[0] ?? ready[0].it),
    /** Somebody has made something of it that is not kept anywhere. */
    // svelte-ignore state_referenced_locally
    rough = $state(!!incoming && born);
  // Only another one that comes in takes the place of this one.
  // svelte-ignore state_referenced_locally
  let came = incoming;
  $effect(() => void (incoming && incoming !== came && ((trial = came = incoming), (rough = born))));
  // Undone all the way back to before it was made, there is nothing here to see.
  $effect(() => void (id && !(graph.groups ?? []).some((g) => g.id === id) && untrack(close)));
  const p = $derived(mine ? graph : trial.patch),
    g = $derived(mine ?? groupOf(trial.patch)),
    dials = $derived(dialsOf(p, g)),
    parcelled = $derived(mine ? packed(graph, mine.id)! : trial),
    lib = $derived(kept.find((k) => k.id === (mine ? mine.from : trial.id)));
  const alone = hands(() => ({ patch: trial.patch }) as Project, () => []);
  const listen = audition(() => parcelled);
  let device = $state<Machine>(),
    leaf = $state(""),
    picked = $state.raw<string[]>([]),
    focus = $state(""),
    socket = $state.raw<Port>(),
    choosing = $state(false),
    saving = $state(false),
    listed = $state(true),
    notice = $state(""),
    noticed: ReturnType<typeof setTimeout>;
  /** What the way to the ear adds, when that is what makes the keys slow. */
  let away = $state(0);
  function tell(text: string) {
    notice = text;
    clearTimeout(noticed);
    noticed = setTimeout(() => (notice = ""), 7000);
  }
  /** Change the one that is open, in the patch or on trial. */
  function change(next: Patch) {
    if (mine) return edit(next);
    earlier = [...earlier.slice(-99), trial];
    later = [];
    trial = { ...trial, name: groupOf(next).name, patch: next };
    rough = true;
  }
  /** One that is not in the patch yet has a history of its own. */
  let earlier = $state.raw<Portable[]>([]),
    later = $state.raw<Portable[]>([]);
  const canUndo = $derived(mine ? undoable : earlier.length > 0),
    canRedo = $derived(mine ? redoable : later.length > 0);
  function back(forward: boolean) {
    if (mine) return forward ? redo() : undo();
    const from = forward ? later : earlier,
      it = from.at(-1);
    if (!it) return;
    if (forward) (later = later.slice(0, -1)), (earlier = [...earlier, trial]);
    else (earlier = earlier.slice(0, -1)), (later = [...later, trial]);
    trial = it;
  }
  const forget = () => ((earlier = []), (later = []), (socket = undefined), (leaf = ""), (picked = []), (focus = ""), (learning = undefined), (rough = false));
  const own = $derived(g.look?.case);
  // Undone all the way back to the ready-made case, there is nothing to design.
  const now = $derived<View>((view === "design" || view === "connect") && !own ? "play" : view);
  /** Keys held by the pin go on in the other views, so the machine stays where it is. */
  let pinned = $state(false);
  function show(to: View) {
    if (to === now) return;
    pinned = now === "play" ? !!device?.pinned() : pinned;
    choosing = saving = false;
    socket = undefined;
    if (to !== "build") learning = undefined;
    if ((to === "design" || to === "connect") && !own) dress({ case: drafted(p, g) });
    view = to;
  }
  function plug(q: Port) {
    if (mine) socket = q;
    else tell("Add it to the patch first. Then it can be cabled to other machines.");
  }
  const regroup = (more: Partial<Group>, from = p) => change({ ...from, groups: from.groups!.map((k) => (k.id === g.id ? { ...k, ...more } : k)) });
  const dress = (more: Partial<Look>, from = p) => regroup({ look: { ...g.look!, ...more } }, from);
  const values = (node: string, more: Values) => {
    if (mine) turn(node, more);
    else (stirred = true), (trial = { ...trial, patch: { ...p, nodes: p.nodes.map((n) => (n.id === node ? { ...n, values: { ...n.values, ...more } } : n)) } });
  };
  /** From the first finger until the last is one change, here as in the patch. */
  let stood: Portable | undefined,
    stirred = false,
    fingers = 0;
  function start() {
    if (mine) return begin();
    if (!fingers++) (stood = trial), (stirred = false);
  }
  function finish() {
    if (mine) return end();
    if (!fingers || --fingers) return;
    if (stirred && stood) (earlier = [...earlier.slice(-99), stood]), (later = []);
    stood = undefined;
  }
  const silence = () => (grip.panic(), alone.panic(), listen.end());
  function open(it: Portable, as: View = "play") {
    silence();
    forget();
    view = as;
    trial = it;
    choosing = saving = false;
    go("");
  }
  function visit(to: string) {
    silence();
    forget();
    view = "play";
    choosing = saving = false;
    go(to);
  }
  const resume = (d: Draft) => (open(d.it, d.view), (leaf = d.page), (rough = true));
  async function discardDraft(d: Draft) {
    if (!(await askSure(`Throw away the draft of ${d.it.name}?`, "It is not in your library, so it cannot be found again.", "Throw it away"))) return;
    dropDraft(d.it.id);
    waiting = drafts();
    if (!mine && trial.id === d.it.id) open(kept[0] ?? ready[0].it);
  }

  // --- what is kept, and what is not --------------------------------------------------
  type Kept = "same" | "changed" | "none" | "phase";
  let saved = $state<Kept>("none");
  /** Read when the hands are still, since a large case takes a moment to go through. */
  $effect(() => {
    const it = parcelled,
      l = lib,
      f = !l && it.id.startsWith("phase-") ? ready.find((r) => r.it.id === it.id)?.it : undefined;
    const t = setTimeout(() => (saved = l ? (alike(it, l) ? "same" : "changed") : f ? "phase" : "none"), 160);
    return () => clearTimeout(t);
  });
  const stated = $derived(saved === "same" ? "Saved in library" : saved === "changed" ? "Changed since saved" : saved === "phase" ? "From Phase" : mine ? "Only in this patch" : rough ? "Draft, not saved" : "Not saved");
  let draftless = $state(false);
  function hold() {
    if (!mine && rough) draftless = !putDraft(trial, now, leaf);
  }
  $effect(() => {
    void [trial, rough, now, leaf, mine];
    const t = setTimeout(hold, 350);
    return () => clearTimeout(t);
  });
  /** What is open now, as it would lie on the shelf. */
  const parcel = (): Portable => {
    // What came with Phase stays as it is. This is a copy.
    return parcelled.id.startsWith("phase-") ? { ...parcelled, id: freshId() } : parcelled;
  };
  async function keep(anew: boolean) {
    const from = parcel(),
      it = anew ? { ...from, id: freshId() } : from,
      had = !!lib,
      wrong = shelve(it);
    if (wrong) return tell(wrong);
    kept = shelf();
    dropDraft(from.id);
    waiting = drafts();
    rough = false;
    if (mine) regroup({ from: it.id });
    else trial = it;
    tell(anew || !had ? `${it.name} is on the shelf, for every patch in this browser.` : `The one on the shelf is like this now. Copies in other patches stay as they are.`);
    // Who made the first one, and on what terms, is true of the copy as well.
    await restoreStock().catch(() => {});
    if (anew) {
      const { by, licence, credit, about, how, tags, origin } = notesOf("portable/" + from.id);
      if (by || licence || credit || origin) await say("portable/" + it.id, { by, licence, credit, about, how, tags: [...tags], ...(origin ? { origin: { ...origin } } : {}) }).catch(() => {});
    }
    refresh();
  }
  async function discard(it: Portable) {
    if (!(await askSure(`Take ${it.name} off the shelf?`, "Patches that have it keep their copy. A file is the only way to get this one back.", "Take away"))) return;
    const wrong = unshelve(it.id);
    if (wrong) return tell(wrong);
    kept = shelf();
    if (!mine && trial.id === it.id) trial = kept[0] ?? ready[0].it;
  }
  function save() {
    const it = parcel(),
      url = URL.createObjectURL(new Blob([toFile(it)], { type: "application/json" })),
      a = document.createElement("a");
    a.href = url;
    a.download = (it.name.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "Portable") + ".portable.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    const gone = lacking(it);
    tell(gone.length ? `${gone.map((n) => n.replace(/^own_/, "")).join(", ")} is not in the file. Send the sound along with it.` : `${it.name} is in a file. Open it here, or drop it on a patch, in any browser.`);
  }
  function browse() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        if (file.size > 2e6) throw Error("This is not a portable from Phase");
        const it = fromFile(await file.text());
        if (await trusted(it)) open(allowed(it));
      } catch (e) {
        tell(e instanceof Error ? e.message : String(e));
      }
    };
    input.click();
  }
  /** Code in it runs here as soon as it is played, so somebody has to say yes. */
  const trusted = async (it: Portable) => !handwritten(it).length || (await askSure(`${it.name} has code of its own`, "It runs in this browser when you open or play it. Go on only if you trust whoever made it:\n\n" + handwritten(it).map((n) => n.values.code).join("\n\n").slice(0, 600), "Open it"));
  function putDown() {
    silence();
    dropDraft(trial.id);
    rough = false;
    put(trial);
  }

  // --- what is in it, and what goes with what ----------------------------------------------
  const near = $derived(mine ? neighbours(graph, mine) : []);
  /** As long as nobody has laid out a panel, it follows what is in the case. */
  function rebuild(next: Patch) {
    change(untouched(p, g) || (!own && !g.knobs.length) ? withKnobs(next, g.id) : next);
  }
  function gone(name: string, controls: string[]) {
    if (controls[0] === "*") return tell(`${name} is the only module in it. Add another one first, or take the whole instrument away in the patch.`);
    tell(controls.length ? `${name} is not in the case any more. ${controls.join(", ")} had it. Undo puts it back.` : `${name} is not in the case any more. Undo puts it back.`);
  }
  const lame = $derived(own ? lost(p, g, own) : []);
  let learning = $state.raw<{ part: string; name: string; i?: number; from: View }>(),
    clash = $state.raw<{ part: string; d: Dial; i?: number; list: Clash[] }>();
  function learn(part: string, i?: number) {
    learning = { part, i, name: nameOf(own!.parts.find((k) => k.id === part)!), from: now };
    pinned = false;
    view = "build";
  }
  function learned(d: Dial) {
    const l = learning;
    if (!l) return;
    learning = undefined;
    view = l.from;
    picked = [l.part];
    connect(l.part, d, l.i);
  }
  function unlearn() {
    const l = learning;
    learning = undefined;
    if (l) view = l.from;
  }
  function connect(part: string, d: Dial, i?: number) {
    const list = clashes(p, own!, part, d);
    if (list.length) clash = { part, d, i, list };
    else tie(part, d, i);
  }
  function tie(part: string, d: Dial, i?: number, how: "both" | "move" | "cut" = "both") {
    const to = `node/${d.node}/${d.key}`,
      from: Case = how === "both" ? own! : freed(own!, to, part),
      next = assigned(from, part, d, i);
    clash = undefined;
    dress({ case: next }, how === "cut" ? uncabled(p, d) : p);
    tell(`${nameOf(next.parts.find((k) => k.id === part)!)} turns ${d.param.full ?? d.label} on ${title(d.n)}. Undo takes it back.`);
  }
  function mend() {
    const l = lame[0];
    show("connect");
    if (l.page) leaf = l.page;
    picked = [l.part];
  }
  const take = (s: Stop) => (rebuild(joined(p, g.id, s.id, s.can.includes("in") ? "in" : "copy")), tell(`${s.name} is in the case. Everything on the panel is as it was.`));
  function follow(to: NonNullable<Finding["go"]>) {
    saving = false;
    show(to.view);
    if (to.node) focus = to.node;
    const k = to.part && own?.parts.find((q) => q.id === to.part);
    if (k) (picked = [k.id]), k.page && (leaf = k.page);
  }
  const sounds: [Test, string][] = [["pluck", "Plucks"], ["drums", "Drums"]];
  const tabs: { v: View; name: string; icon: typeof Play; says: string }[] = [
    { v: "build", name: "Build", icon: Blocks, says: "What is in it, and what the sound goes through" },
    { v: "design", name: "Design", icon: PencilRuler, says: "Lay out the panel: its shape, its parts and its colours" },
    { v: "connect", name: "Connect", icon: Cable, says: "What each control moves, and how far" },
    { v: "play", name: "Play", icon: Piano, says: "Nothing can be moved, and it plays" },
  ];

  // --- knobs ------------------------------------------------------------------------
  const has = (k: Knob) => g.knobs.some((a) => a.node === k.node && a.key === k.key);
  const candidates = $derived(
    g.members.flatMap((m) => {
      const n = find(p, m),
        keys = n ? (n.type === "macro" ? ["value"] : moduleOf(n).params.map((a) => a.key)) : [];
      return n && keys.length ? [{ n, keys }] : [];
    }),
  );
  const toggle = (k: Knob) => (has(k) ? regroup({ knobs: g.knobs.filter((a) => a.node !== k.node || a.key !== k.key) }) : g.knobs.length < KNOBS ? regroup({ knobs: [...g.knobs, k] }) : tell(`There is room for ${KNOBS} knobs. Take one away first.`));
  const voices = $derived(players(p, g));
  const steps = () => stepsOf(p, g);

  const ear = scope();
  /** Keys on a cable that went down while no machine was on the screen. */
  const corded = new Set<number>();
  onMount(() => {
    const was = cord.note;
    cord.note = (n, force) => {
      const h = mine ? grip : alone,
        v = voiceOf(p, g);
      if (force <= 0 && corded.delete(n)) h.lift("cord" + n);
      else if (device && now === "play") device.note(n, force);
      else if (force > 0 && v) corded.add(n), void h.press("cord" + n, v.id, v.type === "drums" ? 48 : n, force, v.type === "drums" ? n % 5 : 0);
      return true;
    };
    ear.on([]);
    const listening = setInterval(() => (away = Math.round(far() * 100) * 10), 1000);
    addEventListener("pagehide", hold);
    return () => {
      hold();
      cord.note = was;
      clearInterval(listening);
      removeEventListener("pagehide", hold);
      ear.off();
      silence();
      clearTimeout(noticed);
    };
  });
  function keys(e: KeyboardEvent) {
    if ((e.target as Element).closest?.("input:not([type=range]), select, textarea, dialog") || document.querySelector("dialog[open]")) return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (clash) clash = undefined;
      else if (saving) saving = false;
      else if (learning) unlearn();
      else if (choosing) choosing = false;
      else if (socket) socket = undefined;
      else if (now !== "play") show("play");
      else close();
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") (e.preventDefault(), (e.shiftKey ? canRedo : canUndo) && back(e.shiftKey));
  }
</script>

<svelte:window onkeydown={keys} />

<section class="view" aria-label="Portables">
  <header>
    <button class="back" onclick={close}><ArrowLeft /><span>{home}</span></button>
    <div class="who">
      <input class="title" aria-label="Name of the portable" maxlength="40" value={g.name} onchange={(e) => { const name = e.currentTarget.value.trim(); if (name) regroup({ name }); else e.currentTarget.value = g.name; }} />
      <small class="stated" role="status">{stated}</small>
    </div>
    <div class="views" role="group" aria-label="View">
      {#each tabs as t (t.v)}<button aria-pressed={now === t.v} title={t.says} onclick={() => show(t.v)}><t.icon /><span>{t.name}</span></button>{/each}
    </div>
    <span class="grow"></span>
    <button class={["listen", { on: listen.on }]} aria-pressed={listen.on} aria-label={listen.on ? "Stop listening" : "Listen"} title={listen.on ? "Stop" : "Hear it by itself, whatever is on the screen"} onclick={() => listen.toggle()}>{#if listen.on}<Square />{:else}<Play />{/if}<span>Listen</span></button>
    <button aria-label="Undo" title="Undo" disabled={!canUndo} onclick={() => back(false)}><Undo2 /></button>
    <button aria-label="Redo" title="Redo" disabled={!canRedo} onclick={() => back(true)}><Redo2 /></button>
    <button aria-label="Silence" title="Silence every key that is held" onclick={silence}><Octagon /></button>
    {#if !mine}<button class="bordered" title="Put a copy in the patch that is open" onclick={putDown}><ArrowDownToLine /><span>Add to patch</span></button>{/if}
    <button class="strong" aria-label="Save & Share" aria-haspopup="dialog" onclick={() => (saving = true)}><Send /><span>Save &amp; Share</span></button>
  </header>
  {#if lame.length && now !== "connect"}
    <div class="lame" role="alert"><p><b>{lame.length > 1 ? `${lame.length} connections lead nowhere.` : "A connection leads nowhere."}</b> {[...new Set(lame.map((l) => l.text))].slice(0, 5).join(". ")}.</p><button class="bordered" onclick={mend}>Repair</button><button class="bordered" onclick={() => dress({ case: cleared(p, g, own!) })}>Take the connections away</button>{#if canUndo}<button class="bordered" onclick={() => back(false)}>Undo</button>{/if}</div>
  {/if}
  {#if draftless}<div class="lame" role="alert"><p>This browser has no room left for a draft. Save a file to be certain.</p></div>{/if}
  {#if now !== "play" && notice}<p class="notice above" role="status">{notice}</p>{/if}
  {#if listen.on && pedal(p, g)}<div class="feed"><span>A test sound goes through it. It is never saved with it.</span><div class="seg" role="group" aria-label="Test sound">{#each sounds as [k, name] (k)}<button aria-pressed={listen.test === k} onclick={() => (listen.test = k)}>{name}</button>{/each}</div></div>{/if}
  {#if now === "build"}
    {#key mine?.id ?? trial.id}
      <Build {p} {g} inPatch={!!mine} edit={rebuild} turn={values} at={(d) => (mine ? at(d) : turnedTo(d))} begin={start} end={finish} bind:focus inside={mine ? () => inside(mine!.id) : undefined} learning={learning?.name} {learned} cancel={unlearn} reveal={mine ? reveal : undefined} openLab={mine ? openLab : undefined} {gone} />
    {/key}
  {:else if now === "design"}
    {#key mine?.id ?? trial.id}
      <Designer {p} {g} machine={{ hands: mine ? grip : alone, at: mine ? at : undefined, time: () => (mine ? time() : -1), loud: () => (mine ? loud(mine.id) : 0) }} change={(next) => dress({ case: next })} revise={change} bare={() => (dress({ case: undefined }), (view = "play"))} lab={mine ? openLab : undefined} visit={mine ? reveal : undefined} {learn} {near} {take} bind:page={leaf} bind:picked />
    {/key}
  {:else if now === "connect"}
    {#key mine?.id ?? trial.id}
      <Connect {p} {g} machine={{ hands: mine ? grip : alone, at: mine ? at : undefined, time: () => (mine ? time() : -1), loud: () => (mine ? loud(mine.id) : ear.read().loud * 2.5) }} change={(next) => dress({ case: next })} {connect} turn={(d, u) => values(d.node, { [d.key]: valueOf(d, u) })} begin={start} end={finish} {learn} {near} {take} {tell} bind:page={leaf} bind:picked />
    {/key}
  {/if}
  {#if now === "play" || pinned}
  <div class={["floor", { roomy: own, away: now !== "play" }]} inert={now !== "play"}>
    {#if listed}<aside aria-label="Shelf">
      <button class="file make" onclick={create}><Plus />Create Portable</button>
      {#if waiting.some((d) => mine || d.it.id !== trial.id)}
        <h3>Drafts</h3>
        {#each waiting.filter((d) => mine || d.it.id !== trial.id) as d (d.it.id)}<div class="own"><button class="item" onclick={() => resume(d)}><Mini look={groupOf(d.it.patch).look} /><b>{d.it.name}</b></button><button class="gone" title="Throw this draft away" aria-label={"Throw away the draft of " + d.it.name} onclick={() => discardDraft(d)}><X /></button></div>{/each}
      {/if}
      {#if here.length}
        <h3>In this patch</h3>
        {#each here as k (k.id)}<button class="item" aria-pressed={mine?.id === k.id} onclick={() => visit(k.id)}><Mini look={k.look} /><b>{k.name}</b></button>{/each}
      {/if}
      <h3>Your shelf</h3>
      {#each kept as k (k.id)}
        <div class="own">
          <button class="item" aria-pressed={!mine && trial.id === k.id} onclick={() => open(k)}><Mini look={groupOf(k.patch).look} /><b>{k.name}</b></button>
          <button class="gone" title={"Take " + k.name + " off the shelf"} aria-label={"Take " + k.name + " off the shelf"} onclick={() => discard(k)}><Trash2 /></button>
        </div>
      {:else}<p>Empty so far. Portables you keep are here in every patch.</p>{/each}
      <button class="file" onclick={browse}><FolderOpen />Open a file</button>
      <h3>From Phase</h3>
      {#each ready as r (r.it.id)}<button class="item" title={r.blurb} aria-pressed={!mine && trial.id === r.it.id} onclick={() => open(r.it)}><Mini look={groupOf(r.it.patch).look} /><b>{r.it.name}</b></button>{/each}
    </aside>{/if}
    <div class="table">
      <button class="fold" aria-expanded={listed} aria-label={listed ? "Hide the shelf" : "Show the shelf"} title={listed ? "Hide the shelf" : "Show the shelf"} onclick={() => (listed = !listed)}>{#if listed}<PanelLeftClose />{:else}<Library />{/if}</button>
      <div class="spot">
        {#key mine?.id ?? trial.id}
          <Machine
            bind:this={device}
            {p}
            {g}
            {dials}
            hands={mine ? grip : alone}
            turn={(d, u) => values(d.node, { [d.key]: valueOf(d, u) })}
            at={mine ? at : (d) => turnedTo(d)}
            says={(d, u) => says(d, valueOf(d, u))}
            begin={start}
            end={finish}
            still={now !== "play"}
            time={() => (mine ? time() : -1)}
            loud={() => (mine ? loud(mine.id) : ear.read().loud * 2.5)}
            write={(more, node) => { const id = node ?? steps()?.id; if (!id) return; if (mine && !node) begin(); values(id, more); if (mine && !node) end(); }}
            socket={plug}
            addSteps={hollow(p, g) ? () => change(withSteps(p, g)) : undefined}
            typing={now === "play" && !saving}
          />
        {/key}
        {#if socket && mine}<Plugs p={graph} g={mine} port={socket} edit={(next) => edit(next)} close={() => (socket = undefined)} />{/if}
      </div>
      {#if notice}<p class="notice" role="status">{notice}</p>
      {:else if status === "Paused"}<p class="notice">The song is paused, and the keys with it. Press Play or Stop above.</p>
      {:else if away >= 90}<p class="notice">Your headphones or speakers are about {away} ms late, as most are without a cable. The keys feel direct with a cable, or in the speakers of the computer.</p>
      {:else if !voices.length}<p class="notice">{mine ? "It changes the sound of others. Press the socket where sound goes in, or cable it in the patch." : "It makes no sound of its own. Add it to the patch, and send another machine through it."}</p>
      {:else if !mine}<p class="notice">Try it on the keys. {steps() ? "Its steps play once it is in the patch." : ""}</p>
      {:else if status !== "Playing" && steps()}<p class="notice">Press Play above to hear the steps.</p>
      {:else}<p class="notice">Play it on A to P. Z and X change the octave.</p>{/if}
      {#if !own}<div class="bench">
        <div class="pick" role="group" aria-label="Case">
          {#each Object.entries(bodies) as [k, b]}<button class="swatch" title={b.title} aria-label={b.title} aria-pressed={g.look?.body === k} style:background={`linear-gradient(135deg, ${b.shell[0]} 50%, ${b.keys} 50%)`} onclick={() => dress({ body: k })}></button>{/each}
        </div>
        <div class="pick" role="group" aria-label="Who lives on the screen">
          {#each Object.entries(critters) as [k, c]}<button class="beast" title={c.title} aria-label={c.title} aria-pressed={g.look?.critter === k} onclick={() => dress({ critter: k })}><svg viewBox="0 0 14 10" aria-hidden="true">{#each c.frames[0] as line, y}{#each [...line] as dot, x}{#if dot === "#"}<rect {x} {y} width="1.04" height="1.04" />{/if}{/each}{/each}</svg></button>{/each}
        </div>
        {#if voices.length > 1}<label>Keys play<select value={voiceOf(p, g)?.id} onchange={(e) => (silence(), regroup({ plays: e.currentTarget.value }))}>{#each voices as n}<option value={n.id}>{title(n)}</option>{/each}</select></label>{/if}
        <button class="bordered" aria-expanded={choosing} onclick={() => (choosing = !choosing)}><SlidersVertical />Knobs<small>{Math.min(KNOBS, g.knobs.length)} of {KNOBS}</small></button>
      </div>{/if}
      {#if choosing}
        <div class="choose" role="group" aria-label="Knobs on the case">
          {#each candidates as c (c.n.id)}
            <div><small>{title(c.n)}</small>
              {#each c.keys as key}<button aria-pressed={has({ node: c.n.id, key })} onclick={() => toggle({ node: c.n.id, key })}>{c.n.type === "macro" ? "amount" : knob(p, { node: c.n.id, key })?.label}</button>{/each}
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </div>
  {/if}
  {#if clash}
    {const what = $derived(`${clash.d.param.full ?? clash.d.label} on ${title(clash.d.n)}`)}
    {const c = $derived(clash)}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="shade" onclick={() => (clash = undefined)}></div>
    <div class="clash" role="alertdialog" aria-label="Something is in the way">
      <h3>{what} is taken</h3>
      {#each c.list as l}<p>{l.text}</p>{/each}
      <div class="acts">
        {#if c.list.some((l) => l.kind === "moved")}<button class="strong" onclick={() => tie(c.part, c.d, c.i, "cut")}>Take the cable away and connect</button>
        {:else}<button class="strong" onclick={() => tie(c.part, c.d, c.i, "move")}>Move it here</button>{/if}
        <button class="bordered" onclick={() => tie(c.part, c.d, c.i)}>{c.list.some((l) => l.kind === "moved") ? "Connect anyway" : "Use both"}</button>
        <button class="bordered" onclick={() => (clash = undefined)}>Cancel</button>
      </div>
    </div>
  {/if}
  {#if saving}
    <Save {notice} it={parcelled} inPatch={!!mine} state={saved} {lib} copies={lib ? copiesOf(lib.id).length : 0} around={mine ? { p: graph, g: mine } : undefined} close={() => (saving = false)} keep={(anew) => void keep(anew)} file={save} put={putDown} toPanel={() => { saving = false; tell(toPanel(mine!.id) ?? ""); }} inside={() => inside(mine!.id)} send={link.send && lib ? () => { saving = false; link.send!(["portable/" + lib!.id]); } : link.send ? () => {} : undefined} go={follow} expose={(o) => change(exposed(p, g.id, o.into, o.port))} />
  {/if}
</section>

<style>
  .view {
    position: absolute;
    inset: 0;
    z-index: 30;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    font: 12px var(--ui);
  }
  header {
    flex: none;
    gap: 2px;
    height: 52px;
    padding: 0 8px 0 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  header button {
    flex: none;
  }
  .back {
    height: 100%;
    padding: 0 16px;
    border-right: 1px solid var(--line);
  }
  .title {
    width: 100%;
    min-width: 0;
    padding: 3px 7px;
    background: none;
    border: 1px solid transparent;
    font: 750 18px/1.1 var(--display);
    color: var(--ink);
  }
  .title:hover,
  .title:focus {
    border-color: var(--edge);
  }
  .strong,
  .strong:hover:hover {
    color: var(--bg);
    background: var(--accent);
    font-weight: 650;
  }
  .bordered {
    min-height: 40px;
    border: 1px solid var(--edge);
  }
  .who {
    flex: 0 1 200px;
    display: grid;
    min-width: 84px;
    margin: 0 6px;
  }
  .stated {
    padding: 0 8px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11px;
    color: var(--sub);
  }
  .views {
    flex: none;
    display: flex;
    border: 1px solid var(--edge);
  }
  .views button {
    min-height: 40px;
    padding: 6px 13px;
  }
  .views button[aria-pressed="true"],
  .views button[aria-pressed="true"]:hover:hover {
    color: var(--bg);
    background: var(--ink);
    font-weight: 650;
  }
  .listen.on,
  .listen.on:hover:hover {
    color: var(--bg);
    background: var(--accent);
  }
  .away {
    display: none;
  }
  .lame,
  .feed {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
    border-bottom: 2px solid #ffbf78;
    background: var(--panel);
  }
  .feed {
    border-bottom: 1px solid var(--line);
    color: var(--soft);
  }
  .lame p {
    flex: 1;
    min-width: 220px;
    line-height: 1.45;
    color: var(--soft);
  }
  .lame b {
    color: #ffbf78;
  }
  .seg {
    display: flex;
    border: 1px solid var(--edge);
  }
  .seg button {
    min-height: 38px;
  }
  .seg button[aria-pressed="true"] {
    color: var(--bg);
    background: var(--ink);
  }
  .fold {
    position: absolute;
    left: 6px;
    top: 6px;
    z-index: 2;
    min-width: 42px;
    min-height: 42px;
    color: var(--sub);
  }
  .make {
    border-color: var(--accent);
    color: var(--ink);
  }
  .shade {
    position: absolute;
    inset: 0;
    z-index: 40;
    background: #0009;
  }
  .clash {
    position: absolute;
    z-index: 41;
    left: 50%;
    top: 18%;
    width: min(480px, 92%);
    padding: 20px 22px;
    transform: translateX(-50%);
    border: 1px solid var(--edge);
    background: var(--panel);
  }
  .clash h3 {
    margin: 0 0 8px;
    font-size: 19px;
  }
  .clash p {
    margin: 0 0 10px;
    line-height: 1.5;
    color: var(--soft);
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .acts button {
    min-height: 44px;
  }
  .grow {
    flex: 1;
  }
  .floor {
    flex: 1;
    display: flex;
    min-height: 0;
  }
  aside {
    flex: none;
    width: 214px;
    overflow: auto;
    padding: 6px 10px 20px;
    border-right: 1px solid var(--line);
    background: var(--panel);
    overscroll-behavior: contain;
  }
  h3 {
    margin: 14px 4px 6px;
    font: 750 14px/1.1 var(--display);
    color: var(--ink);
  }
  aside p {
    padding: 0 4px 6px;
    line-height: 1.45;
    color: var(--sub);
  }
  .item {
    width: 100%;
    min-width: 0;
    justify-content: start;
    gap: 11px;
    padding: 6px;
  }
  .item b {
    overflow: hidden;
    text-overflow: ellipsis;
    font: 650 13px var(--ui);
  }
  .item[aria-pressed="true"] {
    color: var(--ink);
    background: var(--rail);
    box-shadow: inset 3px 0 0 var(--accent);
  }
  .own {
    display: flex;
  }
  .gone {
    padding: 8px;
    color: var(--sub);
  }
  .file {
    width: 100%;
    margin: 6px 0;
    padding: 9px;
    border: 1px solid var(--line);
  }
  .table {
    position: relative;
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    /* A pool of light on the table it lies on. */
    background: radial-gradient(ellipse 60% 55% at 50% 45%, color-mix(in srgb, var(--accent) 17%, var(--bg)), var(--bg));
  }
  .spot {
    position: relative;
    flex: 1;
    min-height: 0;
    padding: 18px;
  }
  .notice {
    flex: none;
    min-height: 34px;
    padding: 4px 16px 10px;
    text-align: center;
    line-height: 1.4;
    color: var(--soft);
  }
  /* Over what is worked on, which must not move under a finger. */
  .notice.above {
    position: absolute;
    left: 50%;
    bottom: 12px;
    z-index: 30;
    width: max-content;
    max-width: min(560px, 90%);
    min-height: 0;
    margin: 0;
    padding: 9px 16px;
    border: 1px solid var(--edge);
    background: var(--panel);
    transform: translateX(-50%);
    pointer-events: none;
  }
  .bench {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px 22px;
    padding: 10px 14px;
    border-top: 1px solid var(--line);
    background: var(--panel);
  }
  .pick {
    display: flex;
    gap: 6px;
  }
  .swatch,
  .beast {
    width: 36px;
    height: 36px;
    padding: 0;
  }
  .swatch {
    border-radius: 50%;
  }
  .beast {
    border-radius: 8px;
    padding: 6px;
    fill: currentColor;
  }
  .beast svg {
    width: 100%;
  }
  .swatch[aria-pressed="true"],
  .beast[aria-pressed="true"] {
    color: var(--ink);
    box-shadow: 0 0 0 3px var(--panel), 0 0 0 5px var(--ink);
  }
  .bench label {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .choose {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    gap: 8px 26px;
    max-height: 168px;
    overflow: auto;
    padding: 10px 16px 14px;
    border-top: 1px solid var(--line);
    background: var(--panel);
  }
  .choose div {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
  }
  .choose small {
    margin-right: 5px;
    color: var(--sub);
  }
  .choose button {
    border: 1px solid var(--line);
  }
  .choose button[aria-pressed="true"] {
    color: var(--bg);
    background: var(--ink);
  }
  /* The words give way before the instrument does. */
  @media (max-width: 1240px) {
    .listen span,
    .back span {
      display: none;
    }
  }
  @media (max-width: 1080px) {
    header .strong span,
    header .bordered span {
      display: none;
    }
    .views button {
      padding: 6px 10px;
    }
  }
  @media (max-width: 900px) {
    .views button :global(svg) {
      display: none;
    }
    header button {
      min-width: 38px;
      padding-inline: 7px;
    }
    aside {
      width: 168px;
    }
    .item {
      --mini: 46px;
    }
  }
  /* A case of its own keeps its shape, so on a narrow screen it gets all of the width. */
  @media (max-width: 860px) {
    .roomy {
      flex-direction: column;
    }
    .roomy aside {
      display: flex;
      align-items: center;
      gap: 4px;
      width: auto;
      padding: 6px 10px;
      overflow: auto hidden;
      border-right: 0;
      border-bottom: 1px solid var(--line);
    }
    .roomy aside > :global(*) {
      flex: none;
      width: auto;
      margin: 0 6px;
    }
    .roomy aside p {
      display: none;
    }
    .roomy .spot {
      padding: 6px 0;
    }
  }
</style>
