<script lang="ts">
  // One portable, large enough to play, and the shelf it came from.
  import { onMount } from "svelte";
  import { ArrowLeft, ArrowDownToLine, BookmarkPlus, Download, FolderOpen, LayoutDashboard, Octagon, PackageOpen, PencilRuler, Play, Redo2, RefreshCw, SlidersVertical, Trash2, Undo2 } from "lucide-svelte";
  import { panel as cable } from "../midi.svelte";
  import { hands, type Hands } from "../panel/hands";
  import type { Project } from "../projects";
  import { find, knob, title, type Group, type Knob, type Patch, type Values } from "../patch/graph";
  import { moduleOf } from "../patch/modules";
  import { scope } from "../patch/sound/preview";
  import { askSure } from "../question.svelte";
  import Designer from "./Designer.svelte";
  import { drafted } from "./draft";
  import Machine from "./Machine.svelte";
  import Plugs from "./Plugs.svelte";
  import type { Port } from "./ports";
  import Mini from "./Mini.svelte";
  import { far } from "../engine";
  import { bodies, critters, type Look } from "./look";
  import { KNOBS, allowed, dialsOf, fromFile, groupOf, handwritten, hollow, lacking, packed, players, says, stepsOf, toFile, turnedTo, valueOf, voiceOf, withSteps, type Dial, type Portable } from "./portable";
  import { factory, shelf, shelve, unshelve } from "./shelf";
  let {
    graph, id, grip, edit, turn, at, begin, end, time, loud, status, undoable, redoable, undo, redo, close, go, put, inside, toPanel, incoming, back: home = "Patch", designing = $bindable(false), openLab, reveal,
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
    /** A file that was dropped on the patch. */
    incoming?: Portable;
    /** The case is being designed, and does not play. */
    designing?: boolean;
    /** Open an animation in Shader Lab. */
    openLab: (node: string) => void;
    /** Show one module in the patch. */
    reveal: (node: string) => void;
  } = $props();
  const mine = $derived((graph.groups ?? []).find((g) => g.id === id && g.look)),
    here = $derived((graph.groups ?? []).filter((g) => g.look));
  let kept = $state.raw<Portable[]>(shelf());
  const ready = factory.map((f) => ({ blurb: f.blurb, it: f.make() }));
  // svelte-ignore state_referenced_locally
  let trial = $state.raw<Portable>(incoming ?? kept[0] ?? ready[0].it);
  $effect(() => void (incoming && (trial = incoming)));
  const p = $derived(mine ? graph : trial.patch),
    g = $derived(mine ?? groupOf(trial.patch)),
    dials = $derived(dialsOf(p, g)),
    onShelf = $derived(kept.some((k) => k.id === (mine ? mine.from : trial.id)));
  const alone = hands(() => ({ patch: trial.patch }) as Project, () => []);
  let device = $state<Machine>(),
    leaf = $state(""),
    socket = $state.raw<Port>(),
    choosing = $state(false),
    notice = $state(""),
    noticed: ReturnType<typeof setTimeout>;
  /** What the way to the ear adds, when that is what makes the keys slow. */
  let away = $state(0);
  function tell(text: string) {
    notice = text;
    clearTimeout(noticed);
    noticed = setTimeout(() => (notice = ""), 6000);
  }
  /** Change the one that is open, in the patch or on trial. */
  function change(next: Patch) {
    if (mine) return edit(next);
    earlier = [...earlier.slice(-99), trial];
    later = [];
    trial = { ...trial, name: groupOf(next).name, patch: next };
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
  const forget = () => ((earlier = []), (later = []), (socket = undefined), (leaf = ""));
  const own = $derived(g.look?.case);
  // Undone all the way back to the ready-made case, there is nothing to design.
  const drawing = $derived(designing && !!own);
  function design() {
    silence();
    choosing = false;
    socket = undefined;
    if (!designing && !own) dress({ case: drafted(p, g) });
    designing = !drawing;
  }
  function plug(q: Port) {
    if (mine) socket = q;
    else tell("Add it to the patch first. Then it can be cabled to other machines.");
  }
  const regroup = (more: Partial<Group>) => change({ ...p, groups: p.groups!.map((k) => (k.id === g.id ? { ...k, ...more } : k)) });
  const dress = (more: Partial<Look>) => regroup({ look: { ...g.look!, ...more } });
  const values = (node: string, more: Values) => {
    if (mine) turn(node, more);
    else trial = { ...trial, patch: { ...p, nodes: p.nodes.map((n) => (n.id === node ? { ...n, values: { ...n.values, ...more } } : n)) } };
  };
  const silence = () => (grip.panic(), alone.panic());
  function open(it: Portable) {
    silence();
    forget();
    designing = false;
    trial = it;
    choosing = false;
    go("");
  }
  function visit(to: string) {
    silence();
    forget();
    designing = false;
    choosing = false;
    go(to);
  }
  /** What is open now, as it would lie on the shelf. */
  const parcel = (): Portable => {
    const it = mine ? packed(graph, mine.id)! : trial;
    // What came with Phase stays as it is. This is a copy.
    return it.id.startsWith("phase-") ? { ...it, id: "p" + Math.random().toString(36).slice(2, 10) } : it;
  };
  function keep(anew: boolean) {
    const from = parcel(),
      it = anew ? { ...from, id: "p" + Math.random().toString(36).slice(2, 10) } : from,
      wrong = shelve(it);
    if (wrong) return tell(wrong);
    kept = shelf();
    if (mine) regroup({ from: it.id });
    else trial = it;
    tell(anew || !onShelf ? `${it.name} is on the shelf, for every patch in this browser.` : `The one on the shelf is like this now. Copies in other patches stay as they are.`);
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
  onMount(() => {
    const was = cable.note;
    cable.note = (n, force) => (device?.note(n, force), true);
    ear.on([]);
    const listen = setInterval(() => (away = Math.round(far() * 100) * 10), 1000);
    return () => {
      cable.note = was;
      clearInterval(listen);
      ear.off();
      silence();
      clearTimeout(noticed);
    };
  });
  function keys(e: KeyboardEvent) {
    if ((e.target as Element).closest?.("input, select, textarea, dialog") || document.querySelector("dialog[open]")) return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (choosing) choosing = false;
      else if (socket) socket = undefined;
      else if (drawing) design();
      else close();
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") (e.preventDefault(), (e.shiftKey ? canRedo : canUndo) && back(e.shiftKey));
  }
</script>

<svelte:window onkeydown={keys} />

<section class="view" aria-label="Portables">
  <header>
    <button class="back" onclick={close}><ArrowLeft />{home}</button>
    <button class={["draw", { on: drawing }]} title={drawing ? "Nothing can be moved, and it plays" : "Lay out a case of your own: its shape, its parts and what they turn"} onclick={design}>{#if drawing}<Play />Play it{:else}<PencilRuler />Design{/if}</button>
    <input class="title" aria-label="Name of the portable" maxlength="40" value={g.name} onchange={(e) => { const name = e.currentTarget.value.trim(); if (name) regroup({ name }); else e.currentTarget.value = g.name; }} />
    {#if mine}
      {#if onShelf}
        <button title="Make the one on the shelf like this one" onclick={() => keep(false)}><RefreshCw />Update shelf</button>
        <button title="Keep this one beside the one that is there" onclick={() => keep(true)}><BookmarkPlus />Keep as new</button>
      {:else}<button class="strong" title="Keep it in this browser, for every patch" onclick={() => keep(false)}><BookmarkPlus />Put on the shelf</button>{/if}
      <button title="Put it on the panel, to play it there and in Player" onclick={() => tell(toPanel(mine.id) ?? "")}><LayoutDashboard />To the panel</button>
      <button title="See the modules in it" onclick={() => inside(mine.id)}><PackageOpen />Look inside</button>
    {:else}
      <button class="strong" onclick={() => put(trial)}><ArrowDownToLine />Add to patch</button>
      {#if !onShelf}<button title="Keep it in this browser, for every patch" onclick={() => keep(false)}><BookmarkPlus />Put on the shelf</button>{/if}
    {/if}
    <button title="Save it as a file, to give to somebody or to move it" onclick={save}><Download />Save a file</button>
    <span class="grow"></span>
    {#if mine || drawing || earlier.length || later.length}
      <button aria-label="Undo" title="Undo" disabled={!canUndo} onclick={() => back(false)}><Undo2 /></button>
      <button aria-label="Redo" title="Redo" disabled={!canRedo} onclick={() => back(true)}><Redo2 /></button>
    {/if}
    <button title="Silence every key that is held" onclick={silence}><Octagon />Silence</button>
  </header>
  {#if drawing}
    {#key mine?.id ?? trial.id}
      <Designer {p} {g} machine={{ hands: mine ? grip : alone, at: mine ? at : undefined, time: () => (mine ? time() : -1), loud: () => (mine ? loud(mine.id) : 0) }} change={(next) => dress({ case: next })} revise={change} bare={() => (dress({ case: undefined }), (designing = false))} lab={mine ? openLab : undefined} visit={mine ? reveal : undefined} bind:page={leaf} />
    {/key}
  {:else}
  <div class={["floor", { roomy: own }]}>
    <aside aria-label="Shelf">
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
    </aside>
    <div class="table">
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
            begin={() => mine && begin()}
            end={() => mine && end()}
            time={() => (mine ? time() : -1)}
            loud={() => (mine ? loud(mine.id) : ear.read().loud * 2.5)}
            write={(more, node) => { const id = node ?? steps()?.id; if (!id) return; if (mine && !node) begin(); values(id, more); if (mine && !node) end(); }}
            socket={plug}
            addSteps={hollow(p, g) ? () => change(withSteps(p, g)) : undefined}
            typing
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
      {#if own}<div class="bench"><button class="bordered" onclick={design}><PencilRuler />Change the case</button></div>{:else}<div class="bench">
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
    height: 46px;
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
    flex: 0 1 190px;
    min-width: 90px;
    margin: 0 6px;
    padding: 5px 8px;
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
  .draw {
    padding: 8px 12px;
    border: 1px solid var(--edge);
    color: var(--ink);
  }
  .draw.on,
  .draw.on:hover:hover {
    color: var(--bg);
    background: var(--accent);
    font-weight: 650;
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
  @media (max-width: 900px) {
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
