<script lang="ts">
  // One rule: when this happens, only if that holds, do these things. Closed it is a
  // sentence. Open, every word of the sentence can be exchanged.
  import { ArrowDown, ArrowUp, ChevronDown, Copy, Plus, Trash2, X } from "lucide-svelte";
  import { broken, called, groupAt, outOf, partOf, read, type Action, type Cond, type Machine, type Rule, type When } from "./machine";
  import { boundsOf, deedsFor, doers, eventOf, eventsOf, itIs, keysOf, nameOf, readsOf, saysAct, saysCond, saysRule, signs, tags, targets, words, type Deed } from "./words";
  import NumBox from "./NumBox.svelte";

  let { m, r, open, lit, missed, full, all, set, once, begin, end, toggle, remove, copy, shift, look }: {
    m: Machine; r: Rule;
    open: boolean;
    /** It has just fired. */
    lit: boolean;
    /** Why it did not, the last time something happened. */
    missed?: string;
    /** Every choice is shown, and not only those that are made and those that most would make. */
    full: boolean; all: () => void;
    set: (r: Rule) => void;
    once: (r: Rule) => void;
    begin: () => void; end: () => void;
    toggle: () => void; remove: () => void; copy: () => void;
    /** Earlier or later in the order that the rules are asked. */
    shift: (by: number) => void;
    look: (ids: string[]) => void;
  } = $props();

  const wrong = $derived(broken(m).filter((k) => k.rule === r.id).map((k) => k.says));
  const event = $derived(eventOf(m, r.when));
  const kinds: [string, string][] = $derived([["", "the machine, or any dot"], ...tags(m).map((t): [string, string] => [t, called(m, t)]), ...m.parts.filter((k) => eventsOf(m, k.id).length).map((k): [string, string] => [k.id, called(m, k.id)]), ...m.knobs.map((k): [string, string] => [k.id, k.name + " (knob)"])]);
  function waitFor(of: string) {
    const list = eventsOf(m, of), same = list.find((e) => e.on === r.when.on) ?? list[0], next: When = { on: same.on };
    if (of) next.of = of;
    if (same.by && r.when.by) next.by = r.when.by;
    once({ ...r, when: filled(next) });
  }
  const filled = (w: When): When => {
    const e = eventOf(m, w);
    return { ...w, ...(e?.asks === "passes" ? { read: w.read ?? readsOf(m, w.of ?? "").find((k) => ["value", "count", "y", "alive", "swing"].includes(k)) ?? readsOf(m, w.of ?? "")[0], level: w.level ?? 1 } : {}), ...(e?.asks === "near" ? { level: w.level ?? 1 } : {}), ...(e?.asks === "long" ? { long: w.long ?? 0.25 } : {}) };
  };
  const cond = (i: number, k: Cond, done = true) => (done ? once : set)({ ...r, if: r.if.map((q, n) => (n === i ? k : q)) });
  const act = (i: number, a: Action, done = true) => (done ? once : set)({ ...r, do: r.do.map((q, n) => (n === i ? a : q)) });
  const freshCond = (is: string): Cond => (is === "chance" ? { is, p: 0.5 } : is === "every" ? { is, n: 4, at: 0 } : { is: "compare", a: read(readsOf(m, "it", r.when)[0] ?? "value", readsOf(m, "it", r.when).length ? "it" : (m.parts[0]?.id ?? "it")), op: ">", b: 0 });
  /** The first thing that can be done to it, with what that needs. */
  function newly(to: string, d: Deed | undefined, old?: Action): Action {
    const a: Action = { do: d?.do ?? "play", ...(to ? { to } : {}), ...(d?.with ?? {}) };
    if (a.do === "play") Object.assign(a, { pitch: old?.pitch ?? 0, force: old?.force ?? 0.8 });
    if (d?.asks?.includes("key")) (a.key = keysOf(m, to).some(([k]) => k === old?.key) ? old!.key : keysOf(m, to)[0]?.[0], a.value = old?.value ?? (a.do === "times" ? 1 : 1));
    else if (d?.asks?.includes("value")) a.value = d.value?.or ?? 1;
    if (d?.asks?.includes("path")) a.key = m.parts.find((k) => k.kind === "path" || (k.kind === "joint" && k.o.form !== "spring"))?.id;
    if (old?.after) a.after = old.after;
    if (old?.each) a.each = old.each;
    return a;
  }
  function aim(i: number, to: string) {
    const old = r.do[i], list = deedsFor(m, to, r.when);
    act(i, newly(to, list.find((d) => d.do === old.do) ?? list[0], old));
  }
  function addAct() {
    const o = m.outs[0];
    once({ ...r, do: [...r.do, newly(o.id, deedsFor(m, o.id, r.when)[0])] });
  }
  const chords: [string, string][] = [["", "one note"], ["0,2", "a third"], ["0,4", "a fifth"], ["0,2,4", "a triad"], ["0,2,4,6", "a seventh chord"], ["0,7", "an octave"]];
  const holds = $derived(m.parts.filter((k) => k.kind === "cells" || k.kind === "plant"));
  /** A rule that is opened comes into sight, also when it is new and last in a long list. */
  let card = $state<HTMLElement>();
  $effect(() => {
    if (!open || !card) return;
    const list = card.closest(".scroll");
    if (!list) return;
    const a = card.getBoundingClientRect(), b = list.getBoundingClientRect();
    if (a.top < b.top || a.bottom > b.bottom) list.scrollBy({ top: a.top - b.top - 8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  const deed = (a: Action) => deedsFor(m, a.to, r.when).find((d) => d.do === a.do);
  const about = $derived([r.when.of, r.when.by, ...r.do.map((a) => a.to)].filter((k): k is string => !!k && !!partOf(m, k)));
</script>

<article bind:this={card} class={["rule", { lit, off: r.off || groupAt(m, r.id)?.off }]} data-rule={r.id}>
  <div class="heads">
    <button class="says" aria-expanded={open} onclick={toggle} onpointerenter={() => look(about)} onpointerleave={() => look([])}>
      {#if r.name}<b>{r.name}</b>{/if}<span>{saysRule(m, r)}</span>
      {#if groupAt(m, r.id)}<small>in {groupAt(m, r.id)!.name}</small>{/if}
      {#if missed}<small class="missed">Not the last time: {missed}</small>{/if}
      {#each wrong as w}<small class="wrong">{w}</small>{/each}
    </button>
    <button class={["small", { out: r.off }]} aria-pressed={!r.off} title={r.off ? "Use this rule again" : "Leave it out for now"} onclick={() => once({ ...r, off: r.off ? undefined : true })}>{r.off ? "Off" : "On"}</button>
  </div>
  {#if open}
    <div class="body">
      <h4>When</h4>
      <div class="line"><span class="tag">what</span>
        <select aria-label="What it waits for" value={r.when.of ?? ""} onchange={(e) => waitFor(e.currentTarget.value)}>
          {#if r.when.of && !kinds.some(([k]) => k === r.when.of)}<option value={r.when.of}>something that is gone</option>{/if}
          {#each kinds as [k, name] (k)}<option value={k}>{name}</option>{/each}
        </select>
      </div>
      <div class="line"><span class="tag">does this</span>
        <select aria-label="What happens to it" value={r.when.on} onchange={(e) => once({ ...r, when: filled({ on: e.currentTarget.value, ...(r.when.of ? { of: r.when.of } : {}), ...(r.when.by ? { by: r.when.by } : {}) }) })}>
          {#each eventsOf(m, r.when.of) as e (e.on)}<option value={e.on}>{e.says.replace("%", r.when.by ? called(m, r.when.by) : "a dot")}</option>{/each}
        </select>
      </div>
        {#if event?.ways && (full || r.when.way)}
          <div class="line"><span class="tag">which way</span><select aria-label="Which way" value={r.when.way ?? ""} onchange={(e) => { const { way: _, ...w } = r.when; once({ ...r, when: e.currentTarget.value ? { ...w, way: e.currentTarget.value } : w }); }}>{#each event.ways as [k, name] (k)}<option value={k}>{name}</option>{/each}</select></div>
        {/if}
        {#if (event?.by || (r.when.on === "hit" && !r.when.of)) && (full || r.when.by)}
          <div class="line"><span class="tag">who</span><select aria-label="By whom" value={r.when.by ?? ""} onchange={(e) => { const { by: _, ...w } = r.when; once({ ...r, when: e.currentTarget.value ? { ...w, by: e.currentTarget.value } : w }); }}><option value="">by any dot</option>{#each doers(m) as k (k)}<option value={k}>only {called(m, k)}</option>{/each}</select></div>
        {/if}
      {#if event?.asks === "passes"}
        <div class="line"><span class="tag">watched</span><select aria-label="Which value is watched" value={r.when.read ?? "value"} onchange={(e) => once({ ...r, when: { ...r.when, read: e.currentTarget.value } })}>{#each (r.when.of ? readsOf(m, r.when.of) : []) as k (k)}<option value={k}>{nameOf(k)}</option>{/each}</select></div>
        <NumBox {m} label="passes" value={r.when.level ?? 0} set={(v) => set({ ...r, when: { ...r.when, level: v } })} {begin} {end} min={-100} max={100} step={0.01} />
      {:else if event?.asks === "near"}
        <NumBox {m} label="nearer than" value={r.when.level ?? 1} set={(v) => set({ ...r, when: { ...r.when, level: v } })} {begin} {end} min={0} max={20} step={0.05} />
      {:else if event?.asks === "long"}
        <NumBox {m} label="for" unit="bars" value={r.when.long ?? 0.25} set={(v) => set({ ...r, when: { ...r.when, long: v as number } })} {begin} {end} min={0} max={16} step={0.0625} log still />
      {/if}

      <h4>Only if</h4>
      {#each r.if as k, i (i)}
        <div class="block">
          <div class="line">
            <select aria-label="Kind of condition" value={k.is} onchange={(e) => cond(i, freshCond(e.currentTarget.value))}><option value="compare">a number is</option><option value="every">it is one of so many</option><option value="chance">the dice say yes</option></select>
            {#if i}<button class="word" title="All of them, or one is enough" onclick={() => once({ ...r, any: r.any ? undefined : true })}>{r.any ? "or" : "and"}</button>{/if}
            <button class="small" aria-label="Without this condition" title="Without this condition" onclick={() => once({ ...r, if: r.if.filter((_, n) => n !== i) })}><X /></button>
          </div>
          {#if k.is === "chance"}<NumBox {m} label="how often" value={k.p} set={(p) => cond(i, { ...k, p }, false)} {begin} {end} when={r.when} />
          {:else if k.is === "every"}
            <NumBox {m} label="of every" value={k.n} set={(n) => cond(i, { ...k, n: Math.round(n as number), at: Math.min(k.at, Math.round(n as number) - 1) }, false)} {begin} {end} min={1} max={64} step={1} still />
            <NumBox {m} label="number" value={(k.at % k.n) + 1} set={(n) => cond(i, { ...k, at: Math.round(n as number) - 1 }, false)} {begin} {end} min={1} max={k.n} step={1} still />
          {:else}
            <NumBox {m} label="this" value={k.a} set={(a) => cond(i, { ...k, a }, false)} {begin} {end} min={-100} max={100} when={r.when} />
            <div class="line"><select aria-label="Compared how" value={k.op} onchange={(e) => cond(i, { ...k, op: e.currentTarget.value as "<" })}>{#each Object.entries(signs) as [o, s] (o)}<option value={o}>{s}</option>{/each}</select></div>
            <NumBox {m} label="than" value={k.b} set={(b) => cond(i, { ...k, b }, false)} {begin} {end} min={-100} max={100} when={r.when} />
          {/if}
          <p class="hint">{saysCond(m, k, r.when)}</p>
        </div>
      {/each}
      {#if r.if.length < 8}<div class="line"><button class="more" onclick={() => once({ ...r, if: [...r.if, freshCond("compare")] })}><Plus />A number</button><button class="more" onclick={() => once({ ...r, if: [...r.if, freshCond("every")] })}><Plus />Every so many</button><button class="more" onclick={() => once({ ...r, if: [...r.if, freshCond("chance")] })}><Plus />Dice</button></div>{/if}
      {#if full || r.rest}<NumBox {m} label="rests for" unit="bars" says="The same thing cannot set it off again before that" value={r.rest} set={(v) => set({ ...r, rest: v as number })} {begin} {end} min={0} max={16} step={0.0078125} log still />{/if}

      <h4>Then</h4>
      {#each r.do as a, i (i)}
        {const d = $derived(deed(a))}
        {const o = $derived(outOf(m, a.to))}
        {const name = $derived(a.to === "it" ? itIs(m, r.when) : called(m, a.to))}
        <div class="block">
          <div class="line">
            <select aria-label="What it does something to" value={a.to ?? ""} onchange={(e) => aim(i, e.currentTarget.value)}>
              {#each targets(m, r.when) as [group, list] (group)}{#if list.length}<optgroup label={group}>{#each list as [k, says] (k)}<option value={k}>{says}</option>{/each}</optgroup>{/if}{/each}
            </select>
            <button class="small" aria-label="Without this" title="Without this" onclick={() => once({ ...r, do: r.do.filter((_, n) => n !== i) })}><X /></button>
          </div>
          <div class="line"><select aria-label="What it does" value={a.do} onchange={(e) => act(i, newly(a.to ?? "", deedsFor(m, a.to, r.when).find((k) => k.do === e.currentTarget.value), a))}>{#each deedsFor(m, a.to, r.when) as k (k.do)}<option value={k.do}>{k.says.replace("%", name || "it")}</option>{/each}</select></div>
          {#if a.do === "play"}
            {#if o?.kind === "notes"}
              <NumBox {m} label="step" says="Which step of the scale. 0 is the root." value={a.pitch ?? 0} set={(v) => act(i, { ...a, pitch: v }, false)} {begin} {end} min={-21} max={21} step={1} when={r.when} each={a.each} />
              {#if full || a.chord?.length}<div class="line"><span class="tag">sounds with</span><select aria-label="What sounds with it" value={(a.chord ?? []).join(",")} onchange={(e) => { const { chord: _, ...rest } = a; act(i, e.currentTarget.value ? { ...rest, chord: e.currentTarget.value.split(",").map(Number) } : rest); }}>{#if a.chord?.length && !chords.some(([k]) => k === a.chord!.join(","))}<option value={a.chord.join(",")}>steps {a.chord.join(" ")}</option>{/if}{#each chords as [k, says] (k)}<option value={k}>{says}</option>{/each}</select></div>{/if}
            {/if}
            <NumBox {m} label="how hard" value={a.force ?? 0.8} set={(v) => act(i, { ...a, force: v }, false)} {begin} {end} when={r.when} each={a.each} />
            {#if o?.kind === "notes" && (full || a.until || a.long !== undefined)}
              <div class="line"><span class="tag">lasts</span><select aria-label="How long it sounds" value={a.until ? a.until : a.long === undefined ? "out" : "own"} onchange={(e) => { const { until: _u, long: _l, ...rest } = a, v = e.currentTarget.value; act(i, v === "out" ? rest : v === "own" ? { ...rest, long: 0.25 } : { ...rest, until: v as "leave" }); }}><option value="out">as long as the output says</option><option value="own">so long</option>{#if r.when.on === "enter"}<option value="leave">until it leaves again</option>{/if}<option value="release">until a rule lets go of it</option></select></div>
              {#if a.long !== undefined}<NumBox {m} label="length" unit="bars" value={a.long} set={(v) => act(i, { ...a, long: v }, false)} {begin} {end} min={0.01} max={8} step={0.01} log when={r.when} each={a.each} />{/if}
            {/if}
          {/if}
          {#if d?.asks?.includes("key")}
            {const b = $derived(boundsOf(m, a.to, a.key))}
            <div class="line"><span class="tag">its</span><select aria-label="Which value is changed" value={a.key} onchange={(e) => { const key = e.currentTarget.value, { text: _, ...rest } = a; act(i, ["scale", "root"].includes(key) ? { do: "set", to: a.to, key, text: "" } : { ...rest, key, value: rest.value ?? 0 }); }}>{#each keysOf(m, a.to) as [k, says] (k)}<option value={k}>{says}</option>{/each}</select></div>
            {#if a.key === "scale" || a.key === "root"}<div class="line"><span class="tag">to</span><select aria-label="New value" value={a.text ?? ""} onchange={(e) => act(i, { ...a, text: e.currentTarget.value })}>{#each words(a.key) as [k, says] (k)}<option value={k}>{says}</option>{/each}</select></div>
            {:else}
              <NumBox {m} label={a.do === "set" ? "to" : "by"} unit={a.do === "times" ? "×" : b.unit} value={a.value ?? 0} set={(v) => act(i, { ...a, value: v }, false)} {begin} {end} min={a.do === "times" ? -4 : a.do === "add" ? -Math.max(Math.abs(b.min), b.max) : b.min} max={a.do === "times" ? 4 : a.do === "add" ? Math.max(Math.abs(b.min), b.max) : b.max} step={a.do === "times" ? 0.01 : b.step} when={r.when} each={a.each} />
              {#if full || a.glide}<NumBox {m} label="gets there in" unit="bars" value={a.glide ?? 0} set={(v) => { const { glide: _, ...rest } = a; act(i, v ? { ...rest, glide: v as number } : rest, false); }} {begin} {end} min={0} max={16} step={0.01} log still />{/if}
            {/if}
          {:else if d?.asks?.includes("value") && d.value}
            <NumBox {m} label={d.value.label} value={a.value ?? d.value.or} set={(v) => act(i, { ...a, value: v }, false)} {begin} {end} min={d.value.min} max={d.value.max} step={d.value.step} when={r.when} each={a.each} />
          {/if}
          {#if d?.text}<div class="line"><span class="tag">which</span><select aria-label="Which" value={a.text ?? d.text[0][0]} onchange={(e) => act(i, { ...a, text: e.currentTarget.value })}>{#each d.text as [k, says] (k)}<option value={k}>{says}</option>{/each}</select></div>{/if}
          {#if d?.asks?.includes("path")}<div class="line"><span class="tag">which</span><select aria-label="On which path" value={a.key ?? ""} onchange={(e) => act(i, { ...a, key: e.currentTarget.value })}>{#each m.parts.filter((k) => k.kind === "path" || k.kind === "joint") as k (k.id)}<option value={k.id}>{called(m, k.id)}</option>{/each}</select></div>{/if}
          {#if d?.asks?.includes("place")}<div class="line"><span class="tag">where</span><select aria-label="To what place" value={a.key ?? ""} onchange={(e) => { const { key: _, ...rest } = a; act(i, e.currentTarget.value ? { ...rest, key: e.currentTarget.value } : rest); }}><option value="">where it happened</option>{#each m.parts.filter((k) => "x" in k.v || k.kind === "switch") as k (k.id)}<option value={k.id}>{called(m, k.id)}</option>{/each}</select></div>{/if}
          {#if a.do === "write"}
            <div class="line"><span class="tag">where</span><select aria-label="Which cell" value={a.column === undefined ? "" : "own"} onchange={(e) => { const { column: _c, row: _r, ...rest } = a; act(i, e.currentTarget.value ? { ...rest, column: 0, row: 0 } : rest); }}><option value="">under where it happened</option><option value="own">this column and row</option></select></div>
            {#if a.column !== undefined}<NumBox {m} label="column" value={a.column} set={(v) => act(i, { ...a, column: v }, false)} {begin} {end} min={0} max={31} step={1} when={r.when} /><NumBox {m} label="row" value={a.row ?? 0} set={(v) => act(i, { ...a, row: v }, false)} {begin} {end} min={0} max={31} step={1} when={r.when} />{/if}
          {/if}
          {#if a.do === "play" && ((full && holds.length + tags(m).length > 0) || a.each)}
            <div class="line"><span class="tag">once</span><select aria-label="For which of many" value={a.each ?? ""} onchange={(e) => { const { each: _, column: _c, row: _r, ...rest } = a, k = e.currentTarget.value; act(i, k ? { ...rest, each: k, ...(partOf(m, k)?.kind === "cells" ? { pitch: read("row", "it", [11, 0], [0, 11]) } : {}) } : rest); }}><option value="">for what happened</option>{#each holds as k (k.id)}<option value={k.id}>for each living part of {called(m, k.id)}</option>{/each}{#each tags(m) as t (t)}<option value={t}>for {called(m, t)}</option>{/each}{#each m.parts.filter((k) => k.kind === "body" && (k.id === a.each || r.when.on === "tick")) as k (k.id)}<option value={k.id}>where {called(m, k.id)} is</option>{/each}</select></div>
            {#if partOf(m, a.each)?.kind === "cells"}
              <div class="line"><span class="tag">in</span><select aria-label="In which cells" value={a.column !== undefined ? "column" : a.row !== undefined ? "row" : ""} onchange={(e) => { const { column: _c, row: _r, ...rest } = a, k = e.currentTarget.value; act(i, k ? { ...rest, [k]: 0 } : rest); }}><option value="">all of it</option><option value="column">one column</option><option value="row">one row</option></select></div>
              {#if a.column !== undefined}<NumBox {m} label="column" value={a.column} set={(v) => act(i, { ...a, column: v }, false)} {begin} {end} min={0} max={31} step={1} when={r.when} />{/if}
              {#if a.row !== undefined}<NumBox {m} label="row" value={a.row} set={(v) => act(i, { ...a, row: v }, false)} {begin} {end} min={0} max={31} step={1} when={r.when} />{/if}
            {/if}
          {/if}
          {#if a.do !== "release" && (full || a.after)}<NumBox {m} label="waits" unit="bars" value={a.after ?? 0} set={(v) => { const { after: _, ...rest } = a; act(i, v ? { ...rest, after: v } : rest, false); }} {begin} {end} min={0} max={16} step={0.0078125} log when={r.when} />{/if}
        </div>
      {/each}
      {#if r.do.length < 12}<button class="more" onclick={addAct}><Plus />And also</button>{/if}

      <button class="rest" aria-expanded={full} onclick={all}><ChevronDown />{full ? "Only what matters most" : "Everything about it"}</button>
      <div class="foot">
        <input aria-label="Name of the rule" placeholder="A name for it" maxlength="60" value={r.name ?? ""} onchange={(e) => once({ ...r, name: e.currentTarget.value.trim() || undefined })} />
        <button class="small" aria-label="Earlier" title="Asked earlier than the others" onclick={() => shift(-1)}><ArrowUp /></button>
        <button class="small" aria-label="Later" title="Asked later than the others" onclick={() => shift(1)}><ArrowDown /></button>
        <button class="small" aria-label="Another one like it" title="Another one like it" onclick={copy}><Copy /></button>
        <button class="small" aria-label="Remove this rule" title="Remove this rule" onclick={remove}><Trash2 /></button>
      </div>
    </div>
  {/if}
</article>

<style>
  .rule { margin-bottom: 7px; background: var(--surface); box-shadow: 0 0 0 1px var(--line); border-left: 3px solid var(--edge); transition: border-color 0.25s; }
  .rule.lit { border-left-color: var(--accent); transition: none; }
  .rule.off .says { opacity: 0.45; }
  .heads { display: flex; align-items: flex-start; }
  .says { flex: 1; min-width: 0; display: block; padding: 8px 6px 8px 10px; text-align: left; white-space: normal; line-height: 1.45; color: var(--soft); }
  .says b { display: block; color: var(--ink); }
  .says small { display: block; margin-top: 3px; color: var(--sub); }
  .says .missed { color: var(--warn); }
  .says .wrong { color: var(--bad); }
  .body { padding: 0 10px 8px; }
  h4 { padding: 8px 0 3px; font: 750 12px var(--display); color: var(--ink); }
  .line { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; padding: 2px 0; }
  .tag { width: 84px; flex-shrink: 0; color: var(--sub); }
  .block { margin-bottom: 7px; padding: 5px 7px; background: var(--lift); }
  select { flex: 1; min-width: 0; max-width: 100%; height: 28px; padding: 0 20px 0 7px; font: 12px var(--ui); color: var(--ink); border: 1px solid var(--edge); background-color: var(--panel); }
  .line > .tag + select { flex-basis: 0; }
  button { font: 12px var(--ui); gap: 4px; }
  button[aria-pressed="true"] { color: var(--ink); background: transparent; }
  .small { padding: 8px 7px; color: var(--sub); flex-shrink: 0; }
  .small.out { color: var(--warn); }
  .small:hover { color: var(--ink); }
  .rest { width: 100%; margin-top: 6px; padding: 8px 0 4px; justify-content: flex-start; color: var(--sub); border-radius: 0; }
  .rest:hover { color: var(--ink); background: transparent; }
  .rest[aria-expanded="true"] :global(svg) { transform: rotate(180deg); }
  .word { padding: 5px 9px; border: 1px solid var(--edge); }
  .more { padding: 6px 8px; border: 1px dashed var(--edge); color: var(--sub); }
  .hint { padding: 3px 0 2px; color: var(--sub); line-height: 1.4; }
  .foot { display: flex; align-items: center; margin-top: 8px; border-top: 1px solid var(--line); padding-top: 4px; }
  .foot input { flex: 1; min-width: 0; padding: 6px; font: 12px var(--ui); color: var(--ink); background: transparent; border: 1px solid transparent; outline: none; user-select: text; -webkit-user-select: text; }
  .foot input:focus { border-color: var(--ink); }
  @media (pointer: coarse) { select { height: 38px; } .small { padding: 12px 9px; } .more { padding: 10px; } }
</style>
