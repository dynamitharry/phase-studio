<script lang="ts">
  // Logic Lab: what a module listens to, what it remembers, how it decides and
  // what it plays. Everything that is shown here is told by the code that plays.
  import { onMount } from "svelte";
  import { ArrowDown, ArrowLeft, ArrowUp, Bookmark, Dices, Pin, PinOff, Plus, Redo2, Save, SlidersVertical, Trash2, Undo2, X } from "lucide-svelte";
  import { askSure } from "../../question.svelte";
  import { drumRows } from "../modules";
  import { answers } from "../faces";
  import {
    MOST_CONDS, MOST_KNOBS, MOST_RULES, MOST_STATES, against, condOf, facts, holds, knobKey, knobbed, lengthsOf, moves, newId, ops, saysCond, saysWhy, starts, state as answer, stateOf, withoutState,
    type Cond, type Decision, type Fact, type Move, type Note, type Rule, type Rules, type State,
  } from "./rules";

  let { rules, values, steps, driven, fed, listens, status, undoable, redoable, set, load, turn, begin, end, undo, redo, close, told, here, keep }: {
    rules: Rules;
    values: Record<string, any>;
    /** What its notes are counted in. */
    steps: "scale" | "semitones" | "pitch";
    driven: Record<string, string>;
    /** The sockets that something is connected to. */
    fed: string[];
    /** Whether a drum machine is patched in to listen to. */
    listens: { drums: boolean; name: string; /** Something in it is played live by a World. */ live: boolean };
    status: string;
    undoable: boolean;
    redoable: boolean;
    set: (r: Rules) => void;
    /** Other rules altogether. */
    load: (r: Rules) => void;
    turn: (more: Record<string, any>) => void;
    begin: () => void;
    end: () => void;
    undo: () => void;
    redo: () => void;
    close: () => void;
    /** What was decided in a bar of the song. */
    told: (bar: number) => Decision | undefined;
    /** Where the song is, or -1. */
    here: () => number;
    /** These bars become notes of their own in the patch. */
    keep: (from: number, notes: Note[]) => void;
  } = $props();

  const once = (next: Rules) => (begin(), set(next), end());
  const hue = (id: string) => answers[Math.max(0, rules.states.findIndex((s) => s.id === id)) % answers.length];
  const heard = $derived(listens.drums && values.drum !== "every drum" ? values.drum : "hit");
  let notice = $state(""),
    noticed: ReturnType<typeof setTimeout>;
  function tell(text: string) {
    notice = text;
    clearTimeout(noticed);
    noticed = setTimeout(() => (notice = ""), 5000);
  }

  // --- the bars ----------------------------------------------------------------
  // The history is worked out from the rules and the parts, so it is there after
  // Stop and after a reload, and it changes at once when a rule does.
  const SHOWN = 16;
  let from = $state(0),
    picked = $state(-1),
    now = $state(-1),
    fresh = $state(0),
    choosing = $state(false),
    editing = $state("");
  const list = $derived.by(() => {
    void rules;
    void values;
    void fresh;
    return Array.from({ length: SHOWN }, (_, i) => told(from + i));
  });
  onMount(() => {
    let frame = 0,
      seen = "";
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const t = here();
      now = t;
      if (t >= 0 && picked < 0) {
        const page = Math.floor(t / SHOWN) * SHOWN;
        if (page !== from) from = page;
      }
      // What was changed plays a moment later, when it has become code.
      const sign = JSON.stringify([told(from + 1)?.seen, told(from + SHOWN - 1), told(from + 3)?.notes, told(from + 6)?.to]);
      if (sign !== seen) (seen = sign), fresh++;
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  });
  const bar = $derived(Math.floor(now));
  const shown = $derived(picked >= 0 ? told(picked) : (void fresh, now >= 0 ? told(bar) : list[0]));
  const at = $derived(shown?.bar ?? 0);
  const why = $derived(shown ? saysWhy(rules, shown, values, heard) : []);
  const go = (by: number) => {
    from = Math.max(0, from + by);
    if (picked < 0) picked = from;
    else picked = Math.max(from, Math.min(from + SHOWN - 1, picked));
  };
  function pin(d: Decision) {
    const s = stateOf(rules, d.to)!;
    if (!d.notes.length) return tell("Nothing was played in that bar.");
    if (steps === "pitch") return tell("The phrase and the chords are in different keys, so its steps cannot be counted from a root. Give them the same key to pin an answer.");
    // Its octave and how hard it is are still knobs of the answer, so they are not baked in.
    const up = s.plays === "echo" ? 0 : s.octave * d.size,
      notes = d.notes.map(([a, l, x, f]): Note => [a, l, x - d.root - up, +(f / s.force).toFixed(3)]);
    once({ ...rules, states: rules.states.map((k) => (k === s ? { ...k, kept: notes, steps, ...(s.plays === "echo" ? { octave: 0 } : {}) } : k)) });
    tell(`${s.name} plays the notes of bar ${d.bar + 1} from now on, moved to the chord there is.`);
  }
  function capture() {
    const start = picked >= 0 ? picked : Math.max(0, from + (now >= 0 ? Math.max(0, bar - from - 7) : 0));
    const notes = Array.from({ length: 8 }, (_, i) => told(start + i)).flatMap((d, i) => (d?.notes ?? []).map(([a, l, x, f]): Note => [a + i, l, x, f]));
    if (!notes.length) return tell("Nothing was played in those eight bars.");
    keep(start, notes);
  }

  // --- answers -------------------------------------------------------------------
  const change = (id: string, more: Partial<State>) => set({ ...rules, states: rules.states.map((s) => (s.id === id ? { ...s, ...more } : s)) });
  const changed = (id: string, more: Partial<State>) => (begin(), change(id, more), end());
  function addState() {
    const s = answer(newId("s"), "Answer " + (rules.states.length + 1), "phrase");
    once({ ...rules, states: [...rules.states, s] });
    editing = s.id;
  }
  async function removeState(s: State) {
    if (rules.rules.some((r) => r.to.some(([t]) => t === s.id)) && !(await askSure(`Remove ${s.name}?`, "The rules that lead to it go with it, or lead to the others they have.", "Remove"))) return;
    once(withoutState(rules, s.id));
  }
  const odds = (r: Rule) => r.to.reduce((a, [, w]) => a + w, 0) || 1;

  // --- rules ----------------------------------------------------------------------
  const changeRule = (id: string, more: Partial<Rule>) => set(knobbed({ ...rules, rules: rules.rules.map((r) => (r.id === id ? { ...r, ...more } : r)) }));
  const ruleOnce = (id: string, more: Partial<Rule>) => (begin(), changeRule(id, more), end());
  const changeCond = (r: Rule, c: Cond, more: Partial<Cond>) => changeRule(r.id, { when: r.when.map((k) => (k.id === c.id ? { ...k, ...more } : k)) });
  function addRule() {
    const to = rules.states.find((s) => s.id !== rules.otherwise) ?? rules.states[0];
    once({ ...rules, rules: [...rules.rules, { id: newId("r"), when: [newCond("hits")], to: [[to.id, 1]], cool: 0, now: false }] });
  }
  const START: Record<Fact, number> = { hits: 4, quiet: 1, count: 2, last: 1, stay: 2, place: 4, control: 50 };
  const newCond = (fact: Fact): Cond => ({ id: newId("c"), fact, op: fact === "last" || fact === "place" ? "exactly" : "at least", value: START[fact], of: ["count", "last"].includes(fact) ? rules.states[0].id : "", since: "", bars: fact === "place" ? 4 : 1 });
  function moveRule(i: number, by: number) {
    const next = [...rules.rules],
      [r] = next.splice(i, 1);
    next.splice(i + by, 0, r);
    once({ ...rules, rules: next });
  }
  /** A number on the way: its knob, if it has one, or the condition itself. */
  function number(r: Rule, c: Cond, v: number) {
    const f = facts[c.fact],
      n = Math.max(f.min, Math.min(f.max, Math.round(v)));
    if (rules.knobs.some((k) => k.id === c.id)) turn({ [knobKey(c.id)]: n });
    else changeCond(r, c, { value: n });
  }
  function knob(r: Rule, c: Cond) {
    const has = rules.knobs.some((k) => k.id === c.id);
    if (!has && rules.knobs.length >= MOST_KNOBS) return tell(`There is room for ${MOST_KNOBS} knobs.`);
    const v = against(values, c),
      label = { hits: "Busy from", quiet: "Quiet for", count: "After", last: "Last", stay: "Tired after", place: "Bar", control: "Control" }[c.fact];
    begin();
    set({ ...rules, knobs: has ? rules.knobs.filter((k) => k.id !== c.id) : [...rules.knobs, { id: c.id, label }], rules: rules.rules.map((k) => (k === r ? { ...k, when: k.when.map((q) => (q === c ? { ...q, value: v } : q)) } : k)) });
    end();
    if (!has) tell(`${label} is a knob on the module now.`);
  }
  const lit = (r: Rule) => shown?.why === r.id;
  const found = (r: Rule, i: number) => shown?.seen[r.id]?.[i + 2] as number | null | undefined;
  const memory = [
    [0, "from the start of the song"], [-1, "within each section"], [4, "4 bars at a time"], [8, "8 bars at a time"], [16, "16 bars at a time"], [32, "32 bars at a time"],
  ] as [number, string][];
  const bars = (n: number) => `${n} ${n === 1 ? "bar" : "bars"}`;
  const flat = (d: Decision | undefined) => {
    const all = list.flatMap((k) => k?.notes ?? []).map((n) => n[2]);
    const low = Math.min(...all),
      span = Math.max(7, Math.max(...all) - low);
    return (d?.notes ?? []).map(([a, l, x, f]) => ({ a, l, y: 1 - (x - low) / span, f }));
  };
  /** The states on a ring, and the ways between them that the rules make. */
  const places = $derived(rules.states.map((s, i) => {
    const a = (i / rules.states.length) * Math.PI * 2 - Math.PI / 2,
      far = rules.states.length < 2 ? 0 : 1;
    return { s, x: 130 + Math.cos(a) * 82 * far, y: 88 + Math.sin(a) * 56 * far };
  }));
  const spot = (id: string) => places.find((k) => k.s.id === id) ?? places[0];
  const before = $derived(shown && shown.bar > 0 ? told(shown.bar - 1) : undefined);
  function typed(e: KeyboardEvent) {
    if ((e.target as Element).closest?.("input, select, textarea, dialog") || document.querySelector("dialog[open]")) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") return void (e.preventDefault(), e.shiftKey ? redo() : undo());
    if (e.key === "Escape") {
      if (choosing) choosing = false;
      else if (picked >= 0) picked = -1;
      else close();
      e.preventDefault();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      if ((e.target as Element).closest?.("[role=slider]")) return;
      const next = Math.max(0, (picked < 0 ? at : picked) + (e.key === "ArrowLeft" ? -1 : 1));
      picked = next;
      from = Math.floor(next / SHOWN) * SHOWN;
      e.preventDefault();
    }
  }
</script>

<svelte:window onkeydown={typed} />

{#snippet count(label: string, value: number, put: (v: number) => void, min: number, max: number, show = String as (v: number) => string)}
  <span class="count" role="group" aria-label={label}>
    <button aria-label={`Less: ${label}`} disabled={value <= min} onclick={() => (begin(), put(value - 1), end())}>−</button>
    <output>{show(value)}</output>
    <button aria-label={`More: ${label}`} disabled={value >= max} onclick={() => (begin(), put(value + 1), end())}>+</button>
  </span>
{/snippet}

<div class="lab" data-lab="logic">
  <header>
    <button class="back" onclick={close}><ArrowLeft />Patch</button>
    <input class="title" aria-label="Name of the rules" maxlength="40" value={rules.name} onchange={(e) => { const name = e.currentTarget.value.trim(); if (name) once({ ...rules, name }); else e.currentTarget.value = rules.name; }} />
    <button aria-expanded={choosing} title="Begin from other rules" onclick={() => (choosing = !choosing)}><Bookmark />Rules to begin from</button>
    <span class="grow"></span>
    <button title="Eight bars as notes that can be edited, in a module of their own" onclick={capture}><Save />Keep 8 bars</button>
    <button aria-label="Undo" title="Undo" disabled={!undoable} onclick={undo}><Undo2 /></button>
    <button aria-label="Redo" title="Redo" disabled={!redoable} onclick={redo}><Redo2 /></button>
  </header>

  <section class="history" aria-label="What was decided">
    <button class="page" aria-label="Earlier bars" disabled={from === 0} onclick={() => go(-SHOWN)}>‹</button>
    <div class="bars">
      {#each list as d, i (i)}
        {const b = $derived(from + i)}
        <button
          class={["bar", { now: bar === b, on: at === b, forgot: d?.from === b && b > 0 }]}
          style:--hue={d ? hue(d.to) : "var(--line)"}
          aria-label={`Bar ${b + 1}: ${d ? stateOf(rules, d.to)?.name : "unknown"}`}
          title={d ? saysWhy(rules, d, values, heard).join(" → ") : ""}
          onclick={() => (picked = picked === b ? -1 : b)}
        >
          <small>{b + 1}</small>
          <span class="hits">{#each d?.hits ?? [] as t, k (k)}<i style:left={t * 100 + "%"}></i>{/each}</span>
          <b>{d ? stateOf(rules, d.to)?.name : ""}</b>
          <span class="notes">{#each flat(d) as n, k (k)}<i style:left={n.a * 100 + "%"} style:width={Math.max(3, n.l * 100 - 1.5) + "%"} style:top={n.y * 88 + "%"} style:opacity={0.35 + 0.65 * Math.min(1, n.f)}></i>{/each}</span>
          {#if bar === b}<u style:left={(now - bar) * 100 + "%"}></u>{/if}
        </button>
      {/each}
    </div>
    <button class="page" aria-label="Later bars" onclick={() => go(SHOWN)}>›</button>
  </section>

  <section class="why" aria-live={picked >= 0 ? "polite" : "off"}>
    <strong>Bar {at + 1}</strong>
    <p>{#each why as w, i (i)}{#if i}<span aria-hidden="true">→</span>{/if}<b class={{ last: i === why.length - 1 }} style:--hue={shown ? hue(shown.to) : ""}>{w}</b>{/each}</p>
    {#if shown}
      <button title="Play exactly these notes every time this answer comes, over whatever chord there is" onclick={() => shown && pin(shown)}><Pin />Pin this answer</button>
      {#if picked >= 0}<button onclick={() => (picked = -1)}>{now >= 0 ? "Follow the music" : "Let go"}</button>{/if}
    {/if}
  </section>

  <div class="body">
    <aside>
      <h3>Listen</h3>
      {#if !fed.includes("heard")}
        <p class="hint warn">Nothing is patched into “listens to”, so no hits can be counted. That is not the same as silence. Patch drums, a rhythm or notes into it.</p>
      {:else}
        <p class="hint">Listens to <b>{listens.name}</b>.</p>
        {#if listens.live}<p class="hint warn">A World plays part of this live, and what is live cannot be counted: it has not happened yet when the bar is decided. Record a take in Landings, and the take is counted.</p>{/if}
        {#if listens.drums}
          <label>Which drum<select value={values.drum} onchange={(e) => (begin(), turn({ drum: e.currentTarget.value }), end())}>{#each [...drumRows, "every drum"] as d}<option>{d}</option>{/each}</select></label>
        {/if}
      {/if}
      {#if !fed.includes("in")}<p class="hint warn">Patch a phrase into it for something to answer with.</p>{/if}
      {#if !fed.includes("chords")}<p class="hint warn">Without chords the root of the key is used.</p>{/if}
      <div class="heard"><b>{shown?.hits.length ?? 0}</b><span>{heard}{shown?.hits.length === 1 ? "" : "s"} in bar {at + 1}</span></div>
      <h3>Remember</h3>
      <label>Counts<select value={rules.reset} onchange={(e) => once({ ...rules, reset: +e.currentTarget.value })}>{#each memory as [v, name]}<option value={v}>{name}</option>{/each}</select></label>
      <div class="strip" title="The bars that are remembered here">
        {#each Array.from({ length: Math.min(16, at - (shown?.from ?? 0)) }, (_, i) => told(at - Math.min(16, at - (shown?.from ?? 0)) + i)) as d, i (i)}<i style:background={d ? hue(d.to) : ""} title={d ? `Bar ${d.bar + 1}: ${stateOf(rules, d.to)?.name}` : ""}></i>{:else}<small>Nothing yet: it begins here.</small>{/each}
      </div>
      <p class="hint">The same start, the same parts and the same dice give the same choices, after Stop and after a reload. Pause keeps the place. It begins afresh every 512 bars at the latest.</p>
      <h3>Dice</h3>
      <div class="line">{@render count("dice", values.seed, (v) => turn({ seed: v }), 0, 999)}<button title="Another throw" onclick={() => (begin(), turn({ seed: Math.floor(Math.random() * 1000) }), end())}><Dices />Throw again</button></div>
      {#if rules.rules.some((r) => r.when.some((c) => c.fact === "control")) || driven.control}
        <label>Control<input type="range" min="0" max="1" step="0.01" value={values.control} disabled={!!driven.control} onpointerdown={begin} onpointerup={end} oninput={(e) => turn({ control: +e.currentTarget.value })} /></label>
        {#if driven.control}<p class="hint">Moved by {driven.control}.</p>{/if}
      {/if}
      <label>Chooses<select value={rules.every} onchange={(e) => once({ ...rules, every: +e.currentTarget.value })}>{#each [1, 2, 4, 8] as v}<option value={v}>{v === 1 ? "every bar" : `every ${v} bars`}</option>{/each}</select></label>
      <label>Starts with<select value={rules.start} onchange={(e) => once({ ...rules, start: e.currentTarget.value })}>{#each rules.states as s (s.id)}<option value={s.id}>{s.name}</option>{/each}</select></label>
    </aside>

    <main>
      <div class="top"><h3>Decide</h3><small>The first rule that fits is the one that counts</small></div>
      {#each rules.rules as r, i (r.id)}
        <article class={["rule", { lit: lit(r), off: r.off }]} style:--hue={hue(r.to[0][0])}>
          <div class="when">
            <em>{i ? "or else, when" : "When"}</em>
            {#each r.when as c, k (c.id)}
              {const got = $derived(found(r, k))}
              {const value = $derived(against(values, c))}
              <div class={["cond", { yes: got !== undefined && holds(c, got, values) }]}>
                {#if k}<em>and</em>{/if}
                <select aria-label="What to look at" value={c.fact} title={facts[c.fact].says} onchange={(e) => ruleOnce(r.id, { when: r.when.map((q) => (q === c ? { ...newCond(e.currentTarget.value as Fact), id: c.id } : q)) })}>
                  {#each Object.entries(facts) as [f, what]}<option value={f}>{what.label}</option>{/each}
                </select>
                {#if c.fact === "count" || c.fact === "last"}
                  <select aria-label="Which answer" value={c.of} onchange={(e) => (begin(), changeCond(r, c, { of: e.currentTarget.value }), end())}>{#each rules.states as s (s.id)}<option value={s.id}>{s.name}</option>{/each}</select>
                {/if}
                {#if c.fact !== "last"}
                  <select aria-label="Compared how" value={c.op} onchange={(e) => (begin(), changeCond(r, c, { op: e.currentTarget.value as Cond["op"] }), end())}>{#each ops as o}<option>{o}</option>{/each}</select>
                  {@render count(facts[c.fact].label, value, (v) => number(r, c, c.fact === "control" ? value + (v - value) * 5 : v), facts[c.fact].min, facts[c.fact].max, (v) => v + (c.fact === "control" ? "%" : ""))}
                {/if}
                {#if c.fact === "hits" || c.fact === "place"}
                  <span>{c.fact === "hits" ? "in the last" : "of every"}</span>
                  {@render count("bars", c.bars, (v) => changeCond(r, c, { bars: v }), 1, 16, bars)}
                {:else if c.fact === "count"}
                  <span>since</span>
                  <select aria-label="Since which answer" value={c.since} onchange={(e) => (begin(), changeCond(r, c, { since: e.currentTarget.value }), end())}><option value="">the start</option>{#each rules.states.filter((s) => s.id !== c.of) as s (s.id)}<option value={s.id}>{s.name}</option>{/each}</select>
                {/if}
                {#if got !== undefined}
                  <span class="got" title="What it found in this bar">{#if got === null}not connected{:else if c.fact === "last"}{got ? "yes" : "no"}{:else}<meter min="0" max={Math.max(1, value, got)} value={got}></meter>{got}{c.fact === "control" ? "%" : ""}{/if}</span>
                {/if}
                {#if c.fact !== "last"}<button class="small" aria-label="Make it a knob on the module" title="Make it a knob on the module" aria-pressed={rules.knobs.some((q) => q.id === c.id)} onclick={() => knob(r, c)}><SlidersVertical /></button>{/if}
                <button class="small" aria-label="Remove this condition" title="Remove this condition" onclick={() => ruleOnce(r.id, { when: r.when.filter((q) => q !== c) })}><X /></button>
              </div>
            {:else}<span class="always">nothing else has fitted, always</span>{/each}
            {#if r.when.length < MOST_CONDS}<button class="more" onclick={() => ruleOnce(r.id, { when: [...r.when, newCond(r.when.some((c) => c.fact === "hits") ? "count" : "hits")] })}><Plus />{r.when.length ? "and" : "only when"}</button>{/if}
          </div>
          <div class="to">
            <em>play</em>
            {#each r.to as [id, w], k (id)}
              <span class={["way", { hit: lit(r) && shown?.to === id }]} style:--hue={hue(id)} style:--w={w / odds(r)}>
                <select aria-label="Which answer it leads to" value={id} onchange={(e) => { const to = e.currentTarget.value; if (!r.to.some(([t]) => t === to)) ruleOnce(r.id, { to: r.to.map((t, q) => (q === k ? [to, t[1]] : t)) }); else e.currentTarget.value = id; }}>{#each rules.states as s (s.id)}<option value={s.id} disabled={s.id !== id && r.to.some(([t]) => t === s.id)}>{s.name}</option>{/each}</select>
                {#if r.to.length > 1}
                  {@render count("how often", w, (v) => changeRule(r.id, { to: r.to.map((t, q) => (q === k ? [id, v] : t)) }), 0, 20, (v) => Math.round((v / odds(r)) * 100) + "%")}
                  <button class="small" aria-label="Remove this way" title="Remove this way" onclick={() => ruleOnce(r.id, { to: r.to.filter((_, q) => q !== k) })}><X /></button>
                {/if}
              </span>
            {/each}
            {#if r.to.length < rules.states.length}<button class="more" title="Let the dice choose between them" onclick={() => ruleOnce(r.id, { to: [...r.to, [rules.states.find((s) => !r.to.some(([t]) => t === s.id))!.id, 1]] })}><Plus />or</button>{/if}
            <span class="grow"></span>
            <button aria-pressed={r.now} title="Goes ahead of an answer that is to stay for some bars more" onclick={() => ruleOnce(r.id, { now: !r.now })}>At once</button>
            <span class="rest">rests</span>{@render count("bars of rest after it", r.cool, (v) => changeRule(r.id, { cool: v }), 0, 16, (v) => (v ? bars(v) : "never"))}
            <button aria-pressed={!r.off} title={r.off ? "Use this rule" : "Leave it out for now"} onclick={() => ruleOnce(r.id, { off: !r.off })}>{r.off ? "Off" : "On"}</button>
            <button class="small" aria-label="Earlier" title="Look at it earlier" disabled={!i} onclick={() => moveRule(i, -1)}><ArrowUp /></button>
            <button class="small" aria-label="Later" title="Look at it later" disabled={i === rules.rules.length - 1} onclick={() => moveRule(i, 1)}><ArrowDown /></button>
            <button class="small" aria-label="Remove this rule" title="Remove this rule" onclick={() => once(knobbed({ ...rules, rules: rules.rules.filter((k) => k !== r) }))}><Trash2 /></button>
          </div>
        </article>
      {/each}
      <article class={["rule other", { lit: shown?.why === "otherwise" }]} style:--hue={hue(rules.otherwise)}>
        <div class="to"><em>{rules.rules.length ? "Otherwise play" : "Play"}</em>
          <span class="way" style:--hue={hue(rules.otherwise)} style:--w={1}><select aria-label="What is played when no rule fits" value={rules.otherwise} onchange={(e) => once({ ...rules, otherwise: e.currentTarget.value })}>{#each rules.states as s (s.id)}<option value={s.id}>{s.name}</option>{/each}</select></span>
          <span class="grow"></span>{#if rules.rules.length < MOST_RULES}<button onclick={addRule}><Plus />New rule</button>{/if}
        </div>
      </article>
      <div class="map">
        <svg viewBox="0 0 260 176" role="img" aria-label="The answers and the ways between them">
          {#each rules.rules.filter((r) => !r.off) as r (r.id)}
            {#each r.to.filter(([, w]) => w) as [id, w] (id)}
              {const b = $derived(spot(id))}
              {const on = $derived(lit(r) && shown?.to === id)}
              {#each places.filter((k) => k.s.id !== id) as a (a.s.id)}
                {const d = $derived(Math.hypot(b.x - a.x, b.y - a.y) || 1)}
                <path class={["edge", { on: on && before?.to === a.s.id }]} style:--hue={hue(id)} style:stroke-width={1 + (2 * w) / odds(r)}
                  d={`M${a.x + ((b.x - a.x) / d) * 22} ${a.y + ((b.y - a.y) / d) * 22} Q${(a.x + b.x) / 2 - ((b.y - a.y) / d) * 16} ${(a.y + b.y) / 2 + ((b.x - a.x) / d) * 16} ${b.x - ((b.x - a.x) / d) * 25} ${b.y - ((b.y - a.y) / d) * 25}`} />
              {/each}
            {/each}
          {/each}
          {#each places as k (k.s.id)}
            <g class={{ on: shown?.to === k.s.id }} style:--hue={hue(k.s.id)}><circle cx={k.x} cy={k.y} r="20" /><text x={k.x} y={k.y + 4}>{k.s.name.length > 9 ? k.s.name.slice(0, 8) + "…" : k.s.name}</text>{#if k.s.stay > 1}<text class="stay" x={k.x} y={k.y + 32}>{shown?.to === k.s.id && shown.stay < k.s.stay ? `free from bar ${at + 1 + k.s.stay - shown.stay}` : `at least ${k.s.stay} bars`}</text>{/if}</g>
          {/each}
        </svg>
        <p class="hint">The thin lines are the ways the rules can take it. The thick one was taken in bar {at + 1}. Change a way in its rule above.</p>
      </div>
    </main>

    <aside class="answers">
      <div class="top"><h3>Play</h3>{#if rules.states.length < MOST_STATES}<button onclick={addState}><Plus />New answer</button>{/if}</div>
      {#if rules.force}<p class="hint warn">Only {stateOf(rules, rules.force)?.name} is played, whatever the rules say. <button class="link" onclick={() => once({ ...rules, force: "" })}>Let the rules decide</button></p>{/if}
      {#each rules.states as s (s.id)}
        <article class={["state", { now: shown?.to === s.id }]} style:--hue={hue(s.id)}>
          <div class="line">
            <input aria-label="Name of the answer" maxlength="20" value={s.name} onchange={(e) => changed(s.id, { name: e.currentTarget.value.trim() || s.name })} />
            <button aria-pressed={rules.force === s.id} title="Play only this one, to hear it" onclick={() => once({ ...rules, force: rules.force === s.id ? "" : s.id })}>Only this</button>
            <button class="small" aria-label={`Settings of ${s.name}`} title="Settings" aria-expanded={editing === s.id} onclick={() => (editing = editing === s.id ? "" : s.id)}><SlidersVertical /></button>
          </div>
          {#if s.kept}
            <div class="line pinned"><Pin /><span>{s.kept.length} pinned notes</span><button title="Play what it played before" onclick={() => { const { kept: _, steps: _s, ...rest } = s; once({ ...rules, states: rules.states.map((k) => (k === s ? rest : k)) }); }}><PinOff />Let go</button></div>
          {:else}
            <select aria-label="What it plays" value={s.plays} title={moves[s.plays].says} onchange={(e) => changed(s.id, { plays: e.currentTarget.value as Move })}>{#each Object.entries(moves) as [m, what]}<option value={m}>{what.label}</option>{/each}</select>
          {/if}
          {#if editing === s.id}
            <p class="hint">{s.kept ? "The notes of one bar, moved to the chord there is." : moves[s.plays].says}</p>
            {#if !s.kept && !["rest", "root"].includes(s.plays)}<label class="check"><input type="checkbox" checked={s.snap} onchange={(e) => changed(s.id, { snap: e.currentTarget.checked })} />Only notes of the chord</label>{/if}
            {#if !s.kept && (s.plays === "root" || s.plays === "fill")}<label>{s.plays === "root" ? "Length" : "Run"}<select value={s.long} onchange={(e) => changed(s.id, { long: +e.currentTarget.value })}>{#each lengthsOf as l}<option value={l}>{l === 1 ? "the whole bar" : l === 0.75 ? "3/4 of a bar" : l === 0.5 ? "half a bar" : `1/${1 / l} of a bar`}</option>{/each}</select></label>{/if}
            {#if !s.kept && s.plays === "echo"}<div class="line"><span>How far back</span>{@render count("how far back", s.back, (v) => change(s.id, { back: v }), 1, 8, bars)}</div>{/if}
            <div class="line"><span>Octave</span>{@render count("octave", s.octave, (v) => change(s.id, { octave: v }), -2, 2, (v) => (v > 0 ? "+" : "") + v)}</div>
            <div class="line"><span>Stays</span>{@render count("bars it stays", s.stay, (v) => change(s.id, { stay: v }), 1, 16, (v) => `${bars(v)} or more`)}</div>
            <label>How hard<input type="range" min="0.1" max="1.2" step="0.05" value={s.force} onpointerdown={begin} onpointerup={end} oninput={(e) => change(s.id, { force: +e.currentTarget.value })} /></label>
            {#if rules.states.length > 1}<button class="remove" onclick={() => removeState(s)}><Trash2 />Remove this answer</button>{/if}
          {/if}
        </article>
      {/each}
      <p class="hint">To move a knob or strike something when an answer comes, add <b>While</b> or <b>Cue</b> in Patch and patch this module into it.</p>
    </aside>
  </div>
  {#if choosing}
    <div class="shelf" role="dialog" aria-label="Rules to begin from">
      <div class="top"><h3>Begin from</h3><button aria-label="Close" onclick={() => (choosing = false)}><X /></button></div>
      {#each starts as s (s.name)}<button class="load" onclick={() => (begin(), load(s.make()), end(), (choosing = false), (picked = -1))}><b>{s.name}</b><small>{s.blurb}</small></button>{/each}
      <p class="hint">It takes the place of the rules that are here. Undo brings them back.</p>
    </div>
  {/if}
  {#if notice}<p class="notice" role="status">{notice}</p>{/if}
</div>

<style>
  .lab { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; background: var(--bg); font: 12px var(--ui); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  button { font: 12px var(--ui); gap: 5px; }
  button[aria-pressed="true"] { color: var(--bg); background: var(--ink); }
  header { height: 42px; flex-shrink: 0; display: flex; align-items: center; gap: 2px; padding-right: 6px; background: var(--panel); border-bottom: 1px solid var(--line); overflow-x: auto; scrollbar-width: none; }
  header > * { flex-shrink: 0; }
  .back { height: 100%; padding: 0 18px 0 14px; color: var(--ink); font-weight: 600; border-right: 1px solid var(--line); }
  .back:hover { color: var(--bg); background: var(--ink); }
  .title { width: 220px; margin: 0 8px; padding: 6px 8px; font: 750 16px var(--display); color: var(--ink); background: transparent; border: 1px solid transparent; outline: none; }
  .title:hover { border-color: var(--line); }
  .title:focus { border-color: var(--ink); }
  .grow { flex: 1; }
  .history { height: 128px; flex-shrink: 0; display: flex; border-bottom: 1px solid var(--line); background: var(--panel); }
  .page { width: 30px; font-size: 20px; justify-content: center; }
  .bars { flex: 1; display: flex; gap: 2px; padding: 6px 0; }
  .bar { position: relative; flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 0; padding: 0 0 4px; border-radius: 0; background: #ffffff09; overflow: hidden; }
  .bar.now { background: #ffffff1a; }
  .bar.on { box-shadow: inset 0 0 0 2px var(--ink); }
  .bar small { padding: 3px 5px 0; font: 10px var(--mono); color: var(--faint); text-align: left; }
  .bar b { padding: 4px 5px 2px; font: 600 11px var(--ui); color: var(--hue); border-top: 3px solid var(--hue); text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bar.forgot { border-left: 2px dashed var(--sub); }
  .hits, .notes { position: relative; margin: 0 4px; }
  .hits { height: 15px; }
  .hits i { position: absolute; top: 2px; width: 2px; height: 10px; border-radius: 0; background: var(--ink); }
  .notes { flex: 1; }
  .notes i { position: absolute; height: 4px; border-radius: 0; background: var(--hue); }
  .bar u { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--ink); }
  .why { min-height: 44px; flex-shrink: 0; display: flex; align-items: center; gap: 12px; padding: 5px 10px 5px 14px; border-bottom: 1px solid var(--line); }
  .why strong { font: 750 14px var(--display); white-space: nowrap; }
  .why p { flex: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; font-size: 13px; color: var(--ink); }
  .why p b { font-weight: 400; }
  .why p span { color: var(--faint); }
  .why .last { padding: 2px 9px; font-weight: 600; color: #101116; background: var(--hue); }
  .why button { flex-shrink: 0; padding: 6px 10px; border: 1px solid var(--edge); }
  .body { flex: 1; min-height: 0; display: flex; }
  aside { width: 232px; flex-shrink: 0; overflow: auto; padding: 4px 14px 16px; background: var(--panel); border-right: 1px solid var(--line); }
  .answers { width: 262px; border-right: 0; border-left: 1px solid var(--line); }
  main { flex: 1; min-width: 0; overflow: auto; padding: 4px 14px 16px; }
  h3 { min-height: 34px; padding-top: 9px; font: 750 14px var(--display); }
  .top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .top small { color: var(--sub); }
  .top button { padding: 5px 9px; border: 1px solid var(--edge); }
  .hint { padding: 2px 0 8px; color: var(--sub); line-height: 1.5; }
  .hint b { color: var(--ink); }
  .warn { color: #ffcf7a; }
  .link { padding: 0; color: inherit; text-decoration: underline; white-space: normal; }
  label, .line { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 34px; color: var(--sub); }
  label select, label input { width: 132px; }
  .check { justify-content: flex-start; }
  .check input { width: auto; }
  select { height: 27px; min-width: 0; max-width: 100%; padding: 0 20px 0 8px; font: 12px var(--ui); color: var(--ink); border: 1px solid var(--edge); background-color: var(--lift); }
  input[type="range"] { accent-color: var(--accent); }
  .heard { display: flex; align-items: baseline; gap: 9px; padding: 4px 0 8px; color: var(--sub); }
  .heard b { font: 750 30px var(--display); color: var(--ink); }
  .strip { display: flex; gap: 2px; min-height: 22px; align-items: center; margin: 4px 0; }
  .strip i { flex: 1; max-width: 13px; height: 18px; border-radius: 0; }
  .strip small { color: var(--sub); }
  .line button { padding: 5px 9px; border: 1px solid var(--edge); }
  .count { display: inline-flex; align-items: center; height: 27px; border: 1px solid var(--edge); }
  .count button { width: 26px; height: 100%; padding: 0; justify-content: center; border: 0; border-radius: 0; font-size: 14px; }
  .count output { min-width: 26px; padding: 0 3px; text-align: center; font: 12px var(--mono); color: var(--ink); }
  .rule { margin-bottom: 8px; padding: 9px 10px 9px 12px; background: var(--panel); box-shadow: 0 0 0 1px var(--line); border-left: 4px solid var(--hue); }
  .rule.lit { box-shadow: 0 0 0 2px var(--hue); }
  .rule.off { opacity: 0.45; }
  .when { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }
  .cond, .to, .way { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .cond { padding: 4px 6px; margin-left: -6px; }
  .cond select { max-width: 112px; }
  .cond select:first-of-type { max-width: 128px; }
  .cond.yes { background: color-mix(in srgb, var(--hue) 14%, transparent); }
  .cond span, .rest, .always { color: var(--sub); }
  em { font-style: normal; font-weight: 600; color: var(--ink); }
  .got { display: inline-flex; align-items: center; gap: 6px; font: 12px var(--mono); }
  .yes .got { color: var(--hue); }
  meter { width: 28px; height: 9px; background: #ffffff14; border: 0; }
  meter::-webkit-meter-bar { height: 9px; background: #ffffff14; border: 0; border-radius: 0; }
  meter::-webkit-meter-optimum-value { background: var(--hue); }
  .to { margin-top: 7px; }
  .other .to { margin: 0; }
  .to > button:not(.small, .more), .rule .more { height: 27px; padding: 0 9px; border: 1px solid var(--edge); }
  .rule .more { border-style: dashed; color: var(--sub); }
  .way { position: relative; padding: 0 0 4px; }
  .way::after { content: ""; position: absolute; left: 0; bottom: 0; height: 3px; width: calc(var(--w) * 100%); background: var(--hue); opacity: 0.5; }
  .way.hit::after { opacity: 1; }
  .cond { gap: 5px; }
  .cond .small { padding: 5px 3px; }
  .small { padding: 5px; color: var(--sub); }
  .small:hover { color: var(--ink); }
  .small[aria-pressed="true"]:hover { color: var(--bg); }
  .map { display: flex; align-items: center; gap: 14px; }
  .map svg { width: 260px; height: 176px; flex-shrink: 0; }
  .map .hint { max-width: 220px; }
  .edge { fill: none; stroke: var(--hue); opacity: 0.28; }
  .edge.on { opacity: 1; stroke-width: 4 !important; }
  circle { fill: var(--panel); stroke: var(--hue); stroke-width: 2; }
  g.on circle { fill: var(--hue); }
  text { font: 600 10px var(--ui); text-anchor: middle; fill: var(--ink); paint-order: stroke; stroke: var(--bg); stroke-width: 3px; }
  g.on text { fill: #101116; stroke: none; }
  g .stay { font-weight: 400; fill: var(--sub); }
  g.on .stay { fill: var(--sub); }
  .state { padding: 7px 0 9px 10px; margin-left: -10px; border-top: 1px solid var(--line); border-left: 4px solid transparent; }
  .state.now { border-left-color: var(--hue); background: color-mix(in srgb, var(--hue) 9%, transparent); }
  .state > select { width: 100%; }
  .state .line input { flex: 1; min-width: 0; padding: 4px 6px; margin-left: -6px; font: 600 13px var(--ui); color: var(--hue); background: transparent; border: 1px solid transparent; outline: none; user-select: text; -webkit-user-select: text; }
  .state .line input:hover { border-color: var(--line); }
  .state .line input:focus { border-color: var(--ink); }
  .state .line .small { border: 0; padding: 5px; }
  .pinned { color: var(--ink); justify-content: flex-start; }
  .pinned span { flex: 1; }
  .remove { padding: 5px 0; color: var(--bad); }
  .shelf { position: absolute; z-index: 6; top: 42px; left: 330px; width: 340px; padding: 4px 14px 8px; background: var(--panel); border: 2px solid var(--ink); }
  .load { width: 100%; display: block; padding: 8px 4px; text-align: left; white-space: normal; border-top: 1px solid var(--line); }
  .load b, .load small { display: block; line-height: 1.45; }
  .load b { color: var(--ink); font-size: 13px; }
  .load small { color: var(--sub); }
  .load:hover { background: var(--lift); }
  .notice { position: absolute; z-index: 9; left: 50%; bottom: 20px; transform: translateX(-50%); max-width: min(480px, 90%); padding: 9px 14px; background: var(--ink); color: var(--bg); line-height: 1.45; }
  @media (max-width: 1000px) {
    aside { width: 196px; }
    .answers { width: 216px; }
    label select, label input { width: 104px; }
    .title { width: 160px; }
  }
  @media (pointer: coarse) {
    select, .count { height: 34px; }
    .count button { width: 34px; }
    .small { padding: 9px; }
    .to > button:not(.small, .more), .rule .more { height: 34px; }
  }
  /* On a telephone the three columns are one, and drawn upwards together. */
  @media (max-width: 600px) {
    .bars { min-width: 0; overflow-x: auto; scrollbar-width: none; }
    .bar { flex: 1 0 44px; }
    .why { flex-wrap: wrap; }
    .body { flex-direction: column; overflow-y: auto; }
    aside, .answers, main { width: auto; flex: none; overflow: visible; border: 0; border-bottom: 1px solid var(--line); }
    .shelf { left: 8px; right: 8px; width: auto; max-height: calc(100% - 60px); overflow: auto; }
  }
</style>
