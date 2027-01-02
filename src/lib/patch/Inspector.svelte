<script lang="ts" module>
  import type { Cable, Node, Patch } from "./graph";
  import type { Facts } from "./explain";
  import type { Ev } from "./live";
  /** What the Inspector looks at. A cable is known by its two ends. */
  export type Spot = { kind: "module"; id: string } | { kind: "value"; id: string; key: string } | { kind: "socket"; id: string; port: string } | { kind: "cable"; c: Cable } | { kind: "group"; id: string };
  export type Lane = { name: string; through: boolean; list: Ev[] };
  export type Beat = { cycle: number; cps: number; lanes: Lane[] };
  /** What the patch does for it, and tells it. Everything that is measured comes from the engine. */
  export type Api = {
    status: () => string;
    facts: (n: Node, key: string) => Facts;
    /** Where a value stands this moment, 0 to 1. */
    now: (id: string, key: string) => number | undefined;
    /** Where the movement in a cable stands, or how far a sound pushes, 0 to 1. */
    level: (c: Cable) => number | undefined;
    /** How loud it is, where a cable carries the sound of a channel. */
    loud: (c: Cable) => number | undefined;
    beat: (c: Cable) => Beat | undefined;
    /** Why nothing comes through, when that is known. */
    quiet: (c: Cable) => string;
    /** What would let it come through again. */
    mend: (c: Cable) => { name: string; run: () => void } | undefined;
    go: (to: Spot) => void;
    back: () => void;
    hold: () => void;
    close: () => void;
    begin: () => void;
    end: () => void;
    cancel: () => void;
    set: (id: string, key: string, v: any) => void;
    reset: (id: string, key: string) => void;
    node: (id: string, change: Partial<Node>) => void;
    cable: (c: Cable, change: Partial<Cable>) => void;
    area: (id: string, change: Record<string, any> | undefined) => void;
    cut: (c: Cable) => void;
    insert: (c: Cable) => void;
    connect: (id: string, port: string) => void;
    /** The editor of its own that a module has, if any. */
    deeper: (n: Node) => { name: string; open: () => void } | undefined;
    sheet: (id: string) => void;
    rename: (n: Node) => void;
    /** Other places where the same value can be turned. */
    places: (id: string, key: string) => { name: string; of: string; open?: () => void }[];
    arrange: (id: string) => void;
    code: (id: string) => void;
    tidy: (ids: string[]) => void;
    pick: (ids: string[]) => void;
    /** Try something else in its place, or in the place of one drum. Undefined where nothing can be tried. */
    swap?: (id: string, row?: number) => void;
    grow: () => void;
  };
</script>

<script lang="ts">
  import { untrack } from "svelte";
  import { ArrowLeft, ArrowLeftRight, ArrowRight, ChevronRight, FoldVertical, Lock, LockOpen, Minus, Pause, Pencil, Pin, PinOff, Play, Plus, Power, RotateCcw, Scissors, SlidersVertical, Ungroup, WandSparkles, X } from "lucide-svelte";
  import { MIXER, accepts, branched, find, inputs, kindOf, place, placed, same, tints, title, turnable, gives, exitsOf, kindAt, rowNames } from "./graph";
  import { drumRows, moduleOf, shown, type Param } from "./modules";
  import { effectOf, formal, layersOf, longName, purpose, range, wayOut, written, type Layer } from "./explain";
  import { isValue, kinds, portName, ports, wordOf } from "./wiring";
  import { surface } from "./canvas";
  import { fixed } from "./swap";
  import Kind from "./Kind.svelte";
  import Sheet from "./Sheet.svelte";
  import Wire from "./Wire.svelte";
  let { graph, spot, held, trail, here, looks, api }: { graph: Patch; spot?: Spot; held: boolean; /** How many steps there are to go back. */ trail: number; here: number; looks: string[]; api: Api } = $props();

  const cable = $derived(spot?.kind === "cable" ? graph.cables.find((c) => same(c, spot.c)) : undefined),
    area = $derived(spot?.kind === "group" ? graph.areas?.find((a) => a.id === spot.id) : undefined),
    node = $derived(spot && "id" in spot && spot.kind !== "group" ? find(graph, spot.id) : undefined),
    param = $derived(spot?.kind === "value" && node ? moduleOf(node).params.find((a) => a.key === spot.key) : undefined),
    fed = $derived(param && node ? inputs(graph, node.id, param.key)[0] : undefined);
  const nameOf = (id: string) => title(find(graph, id)!);
  /** The cable whose signal is shown: the one looked at, or the one that moves the value. */
  const watched = $derived(cable ?? fed);
  const inside = $derived(watched ? inputs(graph, watched.from) : []);

  // --- live ------------------------------------------------------------------
  // It asks only for what is on screen, thirty times a second at the most, and remembers
  // a few seconds of it. When it is closed, or the page is out of sight, it asks for nothing.
  const LONG = 5000;
  let trace: { t: number; u: number }[] = [];
  let layers = $state.raw<Layer[]>([]),
    level = $state<number>(),
    status = $state("Stopped"),
    quiet = $state(""),
    loud = $state<number>(),
    last = $state("");
  const subject = $derived(JSON.stringify([spot, watched && [watched.from, watched.to, watched.port]]));
  let was = "",
    /** What the numbers belong to. Until the new ones are there, none are shown. */
    seen = $state("");
  function look() {
    status = api.status();
    seen = subject;
    if (subject !== was) (was = subject), (trace = []), (last = "");
    const now = performance.now();
    if (node && param) {
      layers = layersOf(graph, node, param, api.facts(node, param.key));
      level = param.options ? undefined : api.now(node.id, param.key);
    } else {
      layers = [];
      level = watched ? api.level(watched) : undefined;
    }
    quiet = watched ? api.quiet(watched) : "";
    loud = watched && !param ? api.loud(watched) : undefined;
    const shown_ = level ?? loud;
    if (status === "Playing" && shown_ !== undefined) {
      trace.push({ t: now, u: shown_ });
      while (trace.length > 200 || (trace.length && now - trace[0].t > LONG)) trace.shift();
    } else if (status === "Stopped") trace = [];
  }
  const watching = (el: HTMLCanvasElement) => {
    let frame = 0,
      at = 0;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (document.hidden || now - at < (status !== "Playing" ? 250 : calm.matches ? 500 : 33)) return;
      at = now;
      look();
      if (el.offsetParent) draw(el, now);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  };
  const hits = $derived(!!watched && (!!watched.how || ["rhythm", "notes", "sound"].includes(gives(graph, watched))));
  /** The drums that push, where a cable is from a drum machine. */
  const strikers = $derived(cable?.how && find(graph, cable.from)?.type === "drums" ? (cable.rows ?? (cable.how === "loud" ? [] : ["kick"])) : []);
  const kit = $derived(!!watched && find(graph, watched.from)?.type === "drums" && (!!watched.how || !!watched.rows));
  const tall = $derived((hits ? (kit ? 5 * 15 + 6 : 22) : 0) + (hits && !watched?.how && !param ? (loud !== undefined ? 34 : 0) : 54));
  function draw(el: HTMLCanvasElement, now: number) {
    const w = el.clientWidth,
      css = getComputedStyle(el),
      c = surface(el, w, tall, devicePixelRatio),
      ink = css.getPropertyValue("--ink").trim() || "#fff",
      sub = css.getPropertyValue("--sub").trim() || "#888",
      mark = css.color;
    const beat = hits && watched && status === "Playing" ? api.beat(watched) : undefined,
      lanes = kit ? 5 * 15 + 6 : 22,
      top = hits ? lanes : 0,
      line = tall - top;
    if (line > 10) {
      c.strokeStyle = sub;
      c.globalAlpha = 0.25;
      c.strokeRect(0.5, top + 0.5, w - 1, line - 1);
      c.globalAlpha = 1;
      const y = (u: number) => top + line - 5 - Math.max(0, Math.min(1, u)) * (line - 10);
      if (trace.length > 1) {
        c.beginPath();
        trace.forEach((k, i) => c[i ? "lineTo" : "moveTo"](w - ((now - k.t) / LONG) * w, y(k.u)));
        c.strokeStyle = mark;
        c.lineWidth = 1.6;
        c.stroke();
      }
      if (level !== undefined || loud !== undefined) {
        c.fillStyle = ink;
        c.beginPath();
        c.arc(w - 3, y(level ?? loud!), 3, 0, 7);
        c.fill();
      }
    }
    if (!beat) return;
    let latest = { s: -1, name: "" };
    beat.lanes.forEach((l, i) => {
      const y = 9 + i * 15;
      if (kit) {
        c.font = "10px ui-monospace, monospace";
        c.fillStyle = l.through ? ink : sub;
        c.globalAlpha = l.through ? 1 : 0.6;
        c.fillText(l.name, 0, y + 3);
      }
      const from = kit ? 46 : 0;
      for (const e of l.list) {
        const x = w - (((beat.cycle - e.s) / beat.cps) * 1000 * (w - from)) / LONG;
        if (x < from || x > w || e.s > beat.cycle) continue;
        if (l.through && e.s > latest.s) latest = { s: e.s, name: l.name };
        const force = Math.min(1, Number(e.v?.velocity ?? 1));
        c.globalAlpha = l.through ? 0.35 + 0.65 * force : 0.4;
        c.fillStyle = l.through ? mark : sub;
        if (l.through) c.fillRect(x - 1.5, y - 5, 3, 10);
        else c.fillRect(x - 0.5, y - 2, 1, 4);
      }
      c.globalAlpha = 1;
    });
    if (latest.name !== last) last = latest.name;
  }

  // --- editing ----------------------------------------------------------------
  const u = $derived(param && !param.options && node ? Math.max(0, Math.min(1, place(param, node.values[param.key]))) : 0);
  function put(a: Param, v: number) {
    if (!node) return;
    api.set(node.id, a.key, a.log ? +Math.max(a.min!, Math.min(a.max!, v)).toFixed(4) : +Math.max(a.min!, Math.min(a.max!, a.min! + Math.round((v - a.min!) / a.step!) * a.step!)).toFixed(5));
  }
  function once(fn: () => void) {
    api.begin();
    fn();
    api.end();
  }
  /** One small step: the smallest there is, or a hundredth of the way for what is counted in doublings. */
  const step = (a: Param, by: number) => once(() => (a.log ? put(a, placed(a, u + by * 0.01)) : put(a, node!.values[a.key] + by * a.step!)));
  let wrong = $state("");
  function typed(e: Event & { currentTarget: HTMLInputElement }) {
    const el = e.currentTarget,
      v = param && written(param, el.value);
    if (!param || !node) return;
    if (v === undefined) wrong = `Write a number from ${range(param).replace(" to ", " up to ")}.`;
    else {
      wrong = "";
      if (shown(param, v) !== shown(param, node.values[param.key])) once(() => api.set(node!.id, param!.key, v));
    }
    el.value = shown(param, node.values[param.key]);
  }
  const top = $derived(layers.find((l) => l.state === "now")),
    pushes = $derived(layers.find((l) => l.state === "adds"));
  const words: Record<string, string> = { now: "decides", adds: "pushes", under: "no effect now", idle: "waiting", paused: "paused" };
  const pinnedHere = $derived(!!(node && param && node.pins?.includes(param.key)));
  const reads = $derived(param && seen === subject && level !== undefined ? shown(param, placed(param, level)) : undefined);
  const saysWhere = $derived(
    status === "Stopped" ? "Stopped. This is where it begins." : status === "Paused" ? "Paused. This is where it was." : quiet && pushes ? "" : pushes ? `${pushes.name} pushes it.` : top ? (top.by === "set" ? "Nothing moves it. It stands where you set it." : top.by === "cable" ? `${top.name} moves it.` : top.by === "sections" ? `${top.name} decides.` : `${top.name} decides.`) : "",
  );
  /** Where a signal is from, in a sentence. A pattern is asked, a sound is measured. */
  const source = $derived.by(() => {
    const from = watched && find(graph, watched.from);
    if (!from) return "";
    if (from.type === "listen" || watched!.how === "loud") return "Measured in the sound that is playing.";
    if (from.type === "motion") return "Measured in the World.";
    return watched!.how || kindOf(graph, from.id) !== "mod" ? "The hits of the same pattern that you hear." : "Read from the same pattern that you hear.";
  });
  const heading = $derived(cable ? "Cable" : area ? "Group" : spot?.kind === "socket" ? "Socket" : param ? "Value" : node ? "Module" : "Inspector");
  const reach = $derived(node && param ? wayOut(graph, node.id) : []);
  // The keyboard of an iPad lies over the page. What is under it can be scrolled up.
  let covered = $state(0);
  $effect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const fit = () => (covered = Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)));
    v.addEventListener("resize", fit);
    v.addEventListener("scroll", fit);
    return () => (v.removeEventListener("resize", fit), v.removeEventListener("scroll", fit));
  });
  let body = $state<HTMLElement>();
  $effect(() => {
    void subject;
    untrack(look);
    body?.scrollTo({ top: 0 });
    wrong = "";
  });
</script>

{#snippet end(id: string, what: string)}
  <button class="end" onclick={() => api.go({ kind: "module", id })}><small>{what}</small><strong>{nameOf(id)}</strong><ChevronRight /></button>
{/snippet}
{#snippet row(c: Cable, back: boolean)}
  {const other = $derived(back ? c.from : c.to)}
  <button class={["line", { off: c.off }]} onclick={() => api.go({ kind: "cable", c })} title={`See the cable ${nameOf(c.from)} to ${nameOf(c.to)}`}>
    <Kind kind={gives(graph, c)} /><strong>{nameOf(other)}</strong>
    <span>{back ? portName(find(graph, c.to)!, c.port) : c.to === MIXER ? "to be heard" : portName(find(graph, c.to)!, c.port)}{c.rows ? " · " + rowNames(graph, c) : ""}{c.off ? " · paused" : ""}</span><ChevronRight />
  </button>
{/snippet}
{#snippet signal()}
  <div class={["pulse", hits ? "sound" : "mod", { how: !!watched?.how }]}>
    <canvas style:height={tall + "px"} aria-hidden="true" {@attach watching}></canvas>
    <p role="status">{status === "Stopped" ? "Stopped. Press Play to see it move." : quiet || (hits ? (last ? (kit ? `Last through: ${last}.` : "It is coming through.") : "Nothing has come through in the last seconds.") : level === undefined && loud === undefined ? "There is no value to show here." : "")}{#if status === "Playing" && !quiet}<small>{source}</small>{/if}</p>
    {#if quiet && watched}{const fix = $derived(api.mend(watched))}{#if fix}<div class="deeds"><button onclick={fix.run}>{fix.name}</button></div>{/if}{/if}
  </div>
{/snippet}

<aside class="inspector" aria-label="Inspector" style:--covered={covered + "px"}>
  <header>
    <button title="Back to what you looked at before" aria-label="Back" disabled={!trail} onclick={api.back}><ArrowLeft /></button>
    <strong>{heading}</strong>
    <button title={held ? "Follow what I choose in the patch again" : "Stay with this, whatever I choose in the patch"} aria-label="Keep this in the Inspector" aria-pressed={held} onclick={api.hold}>{#if held}<PinOff />{:else}<Pin />{/if}</button>
    <button title="Close" aria-label="Close the Inspector" onclick={api.close}><X /></button>
  </header>
  <div class="body" bind:this={body}>
    {#if node && param}
      <button class="crumb" onclick={() => api.go({ kind: "module", id: node.id })}><Kind kind={kindOf(graph, node.id)} />{title(node)}<ChevronRight /></button>
      <h2>{longName(param)}</h2>
      {#if formal(node, param.key)}<p class="range">Also called {formal(node, param.key)}.</p>{/if}
      <p>{purpose(node, param.key)}</p>
      <section aria-label="Now">
        <div class="applied"><small>applied now</small><output aria-label="Applied now">{param.options ? shown(param, node.values[param.key]) : (reads ?? "–")}</output></div>
        {#if !param.options}
          <p class="where">{saysWhere}</p>
          {@render signal()}
        {/if}
      </section>
      <section aria-label="What decides">
        <h3>What decides</h3>
        <ol>
          {#each layers as l (l.by)}
            <li class={l.state}>
              <div><i aria-hidden="true"></i><strong>{l.name}</strong><em>{words[l.state]}</em>{#if l.value !== undefined && l.state !== "paused"}<b>{shown(param, l.value)}</b>{/if}</div>
              <p>{l.text}</p>
              {#if l.cable}
                <div class="deeds">
                  <button onclick={() => api.go({ kind: "cable", c: l.cable! })}>See the cable</button>
                  <button onclick={() => api.go({ kind: "module", id: l.cable!.from })}>Go to {nameOf(l.cable.from)}</button>
                  {#if !find(graph, l.cable.from)?.off}<button aria-pressed={!!l.cable.off} onclick={() => api.cable(l.cable!, { off: l.cable!.off ? undefined : true })}>{#if l.cable.off}<Play />Let it through{:else}<Pause />Pause it{/if}</button>{/if}
                </div>
              {:else if l.by === "curve"}<div class="deeds"><button onclick={() => api.arrange(node.id)}>Open Arrange</button></div>{/if}
            </li>
          {/each}
        </ol>
      </section>
      <section aria-label="Set by you">
        <h3>Set by you</h3>
        {#if param.options}
          <div class="choices" role="group" aria-label={longName(param)}>
            {#each param.options as o}<button aria-pressed={node.values[param.key] === o} onclick={() => once(() => api.set(node.id, param.key, o))}>{shown(param, o)}</button>{/each}
          </div>
        {:else}
          <div class="exact">
            <button aria-label="A little less" title="A little less" onclick={() => step(param, -1)}><Minus /></button>
            {#key subject + node.values[param.key]}<input type="text" inputmode="text" enterkeyhint="done" autocomplete="off" aria-label={longName(param) + ", exact"} aria-invalid={!!wrong} value={shown(param, node.values[param.key])} onfocus={(e) => e.currentTarget.select()} onkeydown={(e) => (e.stopPropagation(), e.key === "Enter" ? e.currentTarget.blur() : e.key === "Escape" && ((e.currentTarget.value = shown(param, node.values[param.key])), e.currentTarget.blur()))} onblur={typed} />{/key}
            <button aria-label="A little more" title="A little more" onclick={() => step(param, 1)}><Plus /></button>
            <button title="Back to where it was from the beginning" aria-label="Reset" onclick={() => api.reset(node.id, param.key)}><RotateCcw /></button>
          </div>
          <input type="range" aria-label={longName(param)} min="0" max="1" step="0.001" style:--v={u * 100 + "%"} value={u} onpointerdown={api.begin} onchange={api.end} onpointercancel={api.cancel} oninput={(e) => put(param, placed(param, +e.currentTarget.value))} />
          {#if wrong}<p class="wrong" role="alert">{wrong}</p>{/if}
        {/if}
        <p>{effectOf(layers, param)}</p>
        <p class="range">{param.options ? "Choices" : "Range"}: {range(param)}</p>
        {#if moduleOf(node).mutate}<button class="wide" aria-pressed={pinnedHere} onclick={() => once(() => { const pins = pinnedHere ? node.pins!.filter((k) => k !== param.key) : [...(node.pins ?? []), param.key]; api.node(node.id, { pins: pins.length ? pins : undefined }); })}>{#if pinnedHere}<Lock />Mutate leaves it alone{:else}<LockOpen />Mutate may change it{/if}</button>{/if}
      </section>
      {#if turnable(param)}
        <section aria-label="Section by section">
          <h3>Section by section</h3>
          {#if graph.sections.length > 1}
            <Sheet {graph} {node} {here} {looks} only={param.key} begin={api.begin} end={api.end} cancel={api.cancel} set={(change) => api.node(node.id, change)} change={(key, v) => api.set(node.id, key, v)} reset={(key) => api.reset(node.id, key)} grow={api.grow} close={() => {}} />
            <p>{graph.sections.map((s) => s.name).join(", ")}. Drag in one, and only that section changes.{top?.by === "cable" ? ` ${top.name} decides now, so this is not heard until its cable is paused.` : ""}</p>
          {:else}
            <p>With more than one section the value can go its own way through the song.</p>
            <button class="wide" onclick={api.grow}><Plus />Add a section</button>
          {/if}
        </section>
      {/if}
      <section aria-label="Where it leads">
        <h3>Where it leads</h3>
        <p>{reach.length ? [title(node), ...reach].join(" → ") : `${title(node)} is not connected to anything after it.`}</p>
        {#if param.mod && !fed}<button class="wide" onclick={() => api.connect(node.id, param.key)}><Plus />Let something move it</button>{/if}
        {#each api.places(node.id, param.key) as k}<button class="line" disabled={!k.open} onclick={k.open}><strong>{k.name}</strong><span>{k.of}</span>{#if k.open}<ChevronRight />{/if}</button>{/each}
      </section>
    {:else if cable}
      {const kind = $derived(gives(graph, cable))}
      {const to = $derived(find(graph, cable.to)!)}
      <div class="ends">{@render end(cable.from, "from")}<ArrowRight />{@render end(cable.to, "to")}</div>
      <p>
        {#if cable.how}{cable.how === "loud" ? "The loudness of" : "Every hit from"} {nameOf(cable.from)}{strikers.length ? ` (${strikers.join(", ")})` : ""} pushes{" "}{:else}<Kind {kind} word />{cable.rows ? ` from ${rowNames(graph, cable)}` : ""} goes into{" "}{/if}<button class="inline" onclick={() => api.go(isValue(to, cable.port) ? { kind: "value", id: cable.to, key: cable.port } : { kind: "socket", id: cable.to, port: cable.port })}>{portName(to, cable.port)}</button>.
        {#if cable.how}What it is set to stays, and it falls back there.{:else}It carries {kinds[(kind === "any" ? "notes" : kind) as keyof typeof kinds]?.carries}.{/if}</p>
      <div class="deeds main">
        <button aria-pressed={!!cable.off} title={cable.off ? "Let it through again, with the settings it had" : "Nothing goes through until you let it. The settings are kept"} onclick={() => api.cable(cable, { off: cable.off ? undefined : true })}>{#if cable.off}<Play />Let it through{:else}<Pause />Pause{/if}</button>
        <button title="Put a module in this cable" onclick={() => api.insert(cable)}><Plus />Insert</button>
        <button title="Take the cable away. Undo brings it back" onclick={() => api.cut(cable)}><Scissors />Disconnect</button>
      </div>
      <section aria-label="What passes"><h3>What passes</h3>{@render signal()}</section>
      {#if cable.how || kind === "mod" || (find(graph, cable.from)?.type === "drums" && accepts(to, cable.port).includes("rhythm"))}
        <section aria-label="How it works">
          <h3>{cable.how ? "How it pushes" : kind === "mod" ? "How far it goes" : "Which drums"}</h3>
          <Wire {graph} c={cable} begin={api.begin} end={api.end} set={(change) => api.cable(cable, change)} close={() => {}} inside />
        </section>
      {/if}
      {#if inside.length}<section aria-label="Upstream"><h3>What feeds {nameOf(cable.from)}</h3>{#each inside as c (c.from + c.port)}{@render row(c, true)}{/each}</section>{/if}
    {:else if spot?.kind === "socket" && node}
      {const out = $derived(spot.port.startsWith("out"))}
      {const list = $derived(out ? graph.cables.filter((c) => c.from === node.id && (spot.port === "out" || c.rows?.includes(spot.port.slice(4)))) : inputs(graph, node.id, spot.port))}
      <button class="crumb" onclick={() => api.go({ kind: "module", id: node.id })}><Kind kind={kindOf(graph, node.id)} />{title(node)}<ChevronRight /></button>
      <h2>{portName(node, spot.port)}</h2>
      {#if out}<p>{spot.port === "out" ? `Here ${title(node)} gives ` : branched(node.type) ? `${exitsOf(node).find((o) => "out." + o.id === spot.port)?.name ?? "This output"} gives ` : "Here one drum gives "}<Kind kind={kindAt(graph, node.id, spot.port)} word />. It can go to as many places as you like.</p>
      {:else}<p>Takes {#each accepts(node, spot.port) as k, i}{i ? ", " : ""}<Kind kind={k} word />{/each}. {isValue(node, spot.port) ? purpose(node, spot.port) : node.id === MIXER || moduleOf(node).inputs.find((i) => i.port === spot.port)?.many ? "Several cables can go in here." : "One cable goes in here. A new one takes the place of the old."}</p>{/if}
      <button class="wide strong" onclick={() => api.connect(node.id, spot.port)}><Plus />{out ? "Connect it to something" : list.length ? "Connect something else" : "Connect something"}</button>
      <section aria-label="Connected"><h3>{out ? "Where it leads" : "What is connected"}</h3>{#each list as c (c.from + c.to + c.port)}{@render row(c, !out)}{:else}<p>Nothing yet.</p>{/each}</section>
      {#if isValue(node, spot.port)}<button class="wide" onclick={() => api.go({ kind: "value", id: node.id, key: spot.port })}>See the value itself</button>{/if}
    {:else if area}
      <h2>{area.name}</h2>
      <p>A frame round {area.members.length} modules. It changes nothing that you hear, and nothing in the code.</p>
      <section aria-label="The group">
        <label>name<input type="text" maxlength="40" value={area.name} onkeydown={(e) => (e.stopPropagation(), e.key === "Enter" && e.currentTarget.blur())} onchange={(e) => api.area(area.id, { name: e.currentTarget.value.trim() || area.name })} /></label>
        <label>note<textarea rows="4" maxlength="400" value={area.note ?? ""} placeholder="What is this part for?" onkeydown={(e) => e.stopPropagation()} onchange={(e) => api.area(area.id, { note: e.currentTarget.value.trim() || undefined })}></textarea></label>
        <div class="tints" role="group" aria-label="Colour">{#each tints as t}<button class={t} aria-label={t} title={t} aria-pressed={area.tint === t} onclick={() => api.area(area.id, { tint: t })}></button>{/each}</div>
        <div class="deeds main">
          <button aria-pressed={!!area.shut} onclick={() => api.area(area.id, { shut: area.shut ? undefined : true })}><FoldVertical />{area.shut ? "Unfold" : "Fold together"}</button>
          <button onclick={() => api.tidy(area.members)}><WandSparkles />Tidy inside</button>
          <button title="Take the frame away. The modules stay" onclick={() => api.area(area.id, undefined)}><Ungroup />Ungroup</button>
        </div>
      </section>
      <section aria-label="Modules"><h3>In it</h3>{#each area.members as id (id)}<button class="line" onclick={() => api.go({ kind: "module", id })}><Kind kind={kindOf(graph, id)} /><strong>{nameOf(id)}</strong><span>{moduleOf(find(graph, id)!).title}</span><ChevronRight /></button>{/each}</section>
    {:else if node}
      {const m = $derived(moduleOf(node))}
      {const deep = $derived(api.deeper(node))}
      {const into = $derived(inputs(graph, node.id))}
      {const out = $derived(graph.cables.filter((c) => c.from === node.id))}
      {const free = $derived(ports(node).filter((k) => !isValue(node, k) && !into.some((c) => c.port === k)))}
      <h2>{title(node)}</h2>
      <p>{m.blurb}. {m.hint}</p>
      {#if node.id !== MIXER}
        <div class="deeds main">
          {#if deep}<button class="strong" onclick={deep.open}><Pencil />{deep.name}</button>{/if}
          <button aria-pressed={!!node.off} title="Let what comes in go past it, untouched" onclick={() => once(() => api.node(node.id, { off: node.off ? undefined : true }))}><Power />{node.off ? "Bypassed" : "Bypass"}</button>
          <button aria-pressed={!!node.still} title="Tidy leaves it where it is" onclick={() => once(() => api.node(node.id, { still: node.still ? undefined : true }))}><Pin />{node.still ? "Stays put" : "Pin its place"}</button>
          {#if api.swap && !fixed(graph, { id: node.id })}<button title="Hear other things in its place before you choose one" onclick={() => api.swap!(node.id)}><ArrowLeftRight />Swap</button>{/if}
        </div>
        {#if api.swap && node.type === "drums"}<div class="deeds" role="group" aria-label="Swap one drum">{#each drumRows as r, i}<button title={`Hear another ${r} in the kit`} onclick={() => api.swap!(node.id, i)}><ArrowLeftRight />{r}</button>{/each}</div>{/if}
      {/if}
      {#if m.params.length}
        <section aria-label="Values">
          <h3>Values</h3>
          {#each m.params as a (a.key)}
            {const c = $derived(inputs(graph, node.id, a.key)[0])}
            <button class="line value" data-value={a.key} onclick={() => api.go({ kind: "value", id: node.id, key: a.key })}>
              <strong>{longName(a)}</strong>
              <span>{#if c}{c.off ? "paused: " : c.how ? "pushed by " : "moved by "}{nameOf(c.from)}{:else if graph.sections.length > 1 && node.turns?.[a.key]}changes with the sections{/if}</span>
              <b>{c && !c.how && !c.off ? "∿" : shown(a, node.values[a.key])}</b><ChevronRight />
            </button>
          {/each}
          <button class="wide" onclick={() => api.sheet(node.id)}><SlidersVertical />All of them, section by section</button>
        </section>
      {/if}
      {#if m.inputs.length}
        <section aria-label="What comes in">
          <h3>What comes in</h3>
          {#each into.filter((c) => !isValue(node, c.port)) as c (c.from + c.port)}{@render row(c, true)}{/each}
          {#each free as k (k)}<button class="line free" onclick={() => api.go({ kind: "socket", id: node.id, port: k })}><Kind kind={accepts(node, k)[0]} /><strong>{portName(node, k)}</strong><span>nothing connected</span><ChevronRight /></button>{/each}
        </section>
      {/if}
      {#if m.out !== "none"}
        <section aria-label="What goes out">
          <h3>What goes out</h3>
          {#each out as c (c.to + c.port)}{@render row(c, false)}{/each}
          <button class="wide" onclick={() => api.connect(node.id, "out")}><Plus />Connect it to {out.length ? "more" : "something"}</button>
        </section>
      {/if}
    {:else}
      <p>Press a module, one of its values, a socket or a cable. Here you see what it does, what moves it and where it leads.</p>
      <p>Looking changes nothing. A value is turned only when you drag it or write a number.</p>
    {/if}
  </div>
</aside>

<style>
  .inspector {
    width: 324px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-left: 1px solid var(--line);
    background: var(--panel);
    font: 12px/1.5 var(--ui);
    color: var(--ink);
    z-index: 5;
  }
  header {
    display: flex;
    align-items: center;
    gap: 2px;
    height: 44px;
    flex-shrink: 0;
    padding: 0 4px;
    border-bottom: 1px solid var(--line);
  }
  header strong {
    flex: 1;
    font: 750 15px var(--display);
  }
  header button {
    padding: 9px;
  }
  header button[aria-pressed="true"] {
    color: var(--accent);
  }
  .body {
    flex: 1;
    min-height: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
    padding: 12px 14px calc(24px + var(--covered, 0px));
    -webkit-overflow-scrolling: touch;
  }
  h2 {
    font: 800 24px/1.15 var(--display);
    margin: 4px 0 6px;
    overflow-wrap: anywhere;
  }
  h3 {
    margin: 0 0 6px;
    font: 600 12px var(--ui);
    color: var(--sub);
  }
  p {
    margin: 0 0 8px;
    color: var(--soft, var(--sub));
    overflow-wrap: anywhere;
  }
  section {
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--line);
  }
  button {
    font: 12px var(--ui);
    white-space: normal;
  }
  button:focus-visible,
  input:focus-visible,
  textarea:focus-visible {
    outline: 2px solid var(--ink);
    outline-offset: 1px;
  }
  .body :global(svg) {
    flex-shrink: 0;
  }
  .crumb {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-left: -6px;
    padding: 6px;
    color: var(--sub);
  }
  .applied {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }
  .applied small {
    color: var(--sub);
  }
  .applied output {
    font: 600 26px/1.2 var(--mono);
    font-variant-numeric: tabular-nums;
  }
  .where {
    margin: 2px 0 8px;
    color: var(--ink);
  }
  .pulse {
    color: #2fe0b5;
  }
  .pulse.sound {
    color: var(--accent);
  }
  .pulse.how {
    color: #ffb02e;
  }
  .pulse canvas {
    display: block;
    position: static;
    width: 100%;
  }
  .pulse p {
    min-height: 18px;
    margin: 6px 0 0;
    color: var(--ink);
  }
  .pulse small {
    display: block;
    color: var(--sub);
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: block;
    padding: 8px 0 8px 14px;
    border-left: 2px solid var(--line);
    margin-bottom: 2px;
  }
  li > div:first-child {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }
  li i {
    width: 8px;
    height: 8px;
    margin-left: -19px;
    margin-right: 3px;
    align-self: center;
    flex-shrink: 0;
    border: 1.5px solid var(--sub);
    border-radius: 50%;
    background: var(--panel);
  }
  li em {
    font-style: normal;
    color: var(--sub);
  }
  li b,
  .line b {
    margin-left: auto;
    font: 12px var(--mono);
  }
  li p {
    margin: 2px 0 0;
    color: var(--sub);
  }
  li.now,
  li.adds {
    border-color: var(--ink);
  }
  li:is(.now, .adds) i {
    background: var(--ink);
    border-color: var(--ink);
  }
  li:is(.now, .adds) em {
    color: var(--ink);
    font-weight: 600;
  }
  li:is(.under, .idle, .paused) strong {
    color: var(--sub);
  }
  li.under b {
    text-decoration: line-through;
    color: var(--sub);
  }
  .deeds {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 7px;
  }
  .deeds button,
  .wide,
  .choices button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 10px;
    border: 1px solid var(--edge);
    color: var(--ink);
  }
  :is(.deeds button, .choices button, .wide)[aria-pressed="true"] {
    color: var(--bg);
    background: var(--ink);
    border-color: var(--ink);
  }
  .wide {
    width: 100%;
    justify-content: center;
    margin-top: 7px;
  }
  .strong {
    font-weight: 600;
    border-color: var(--ink) !important;
  }
  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-bottom: 8px;
  }
  .exact {
    display: flex;
    gap: 5px;
    margin-bottom: 8px;
  }
  .exact button {
    width: 38px;
    justify-content: center;
    border: 1px solid var(--edge);
  }
  .exact input {
    flex: 1;
    min-width: 0;
    height: 38px;
    padding: 0 10px;
    text-align: center;
    border: 1px solid var(--edge);
    background: var(--lift, transparent);
    color: var(--ink);
    /* Smaller than this and Safari on iPad zooms the page in. */
    font: 16px var(--mono);
  }
  section > input[type="range"] {
    width: 100%;
    margin: 4px 0 10px;
  }
  .wrong {
    color: var(--bad);
  }
  .range {
    color: var(--sub);
  }
  .line {
    display: flex;
    align-items: center;
    gap: 8px;
    width: calc(100% + 12px);
    margin: 0 -6px;
    padding: 8px 6px;
    text-align: left;
    justify-content: start;
    border-radius: 0;
    border-bottom: 1px solid var(--line);
  }
  .line strong {
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .line span {
    color: var(--sub);
    min-width: 0;
  }
  .line > :global(svg:last-child) {
    width: 13px;
    margin-left: 0;
    color: var(--sub);
  }
  .line > span:not(.kind) {
    flex: 1;
  }
  .line.off {
    opacity: 0.6;
  }
  .line.free strong {
    font-weight: 400;
    color: var(--sub);
  }
  .ends {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 10px;
  }
  .end {
    flex: 1 1 0;
    min-width: 0;
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    padding: 8px 6px 8px 10px;
    border: 1px solid var(--edge);
    text-align: left;
    justify-items: start;
  }
  .end small {
    grid-column: 1/-1;
    color: var(--sub);
  }
  .end strong {
    font: 750 15px var(--display);
    overflow-wrap: anywhere;
  }
  .inline {
    display: inline;
    padding: 0;
    color: var(--ink);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  label {
    display: block;
    margin-bottom: 8px;
    color: var(--sub);
  }
  label :is(input, textarea) {
    display: block;
    width: 100%;
    margin-top: 4px;
    padding: 9px 10px;
    border: 1px solid var(--edge);
    background: var(--lift, transparent);
    color: var(--ink);
    font: 16px/1.4 var(--ui);
    resize: vertical;
    user-select: text;
    -webkit-user-select: text;
  }
  .tints {
    display: flex;
    gap: 6px;
    margin-bottom: 10px;
  }
  .tints button {
    width: 38px;
    height: 30px;
    background: var(--tint);
    border: 2px solid var(--panel);
    box-shadow: 0 0 0 1px var(--edge);
  }
  .tints button[aria-pressed="true"] {
    box-shadow: 0 0 0 2px var(--ink);
  }
  .blue { --tint: #57a0ff; }
  .green { --tint: #2fbf8f; }
  .amber { --tint: #e6a63a; }
  .rose { --tint: #e8638c; }
  .grey { --tint: #9a9aa8; }
  @media (max-width: 1180px) {
    .inspector {
      width: 300px;
    }
  }
  @media (pointer: coarse) {
    header button,
    .deeds button,
    .choices button,
    .wide {
      min-height: 42px;
      min-width: 42px;
    }
    .line {
      min-height: 44px;
    }
    .exact :is(button, input) {
      width: 44px;
      height: 44px;
    }
    .exact input {
      width: auto;
    }
    .inline,
    .crumb {
      padding-block: 10px;
    }
    .tints button {
      width: 48px;
      height: 42px;
    }
  }
  /* Where there is no room beside the patch it lies below. */
  @media (max-width: 760px) {
    .inspector {
      position: absolute;
      inset: auto 0 0;
      width: auto;
      height: 46%;
      border-left: 0;
      border-top: 2px solid var(--ink);
    }
  }
</style>
