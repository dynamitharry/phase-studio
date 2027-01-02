<script lang="ts">
  // Where somebody decides what a player sees, does and hears back. The telephone in the middle is a
  // real one in every way but the net: what is changed is in the hand at once, while the song plays.
  import { ArrowDown, ArrowUp, Copy, Hand, Move as Arrows, Pause, Play, Plus, Redo2, RotateCcw, Smartphone, Trash2, Undo2, VolumeX, X } from "lucide-svelte";
  import { onMount } from "svelte";
  import { part as casePart, type Part } from "../portable/case";
  import type { Machine } from "../motionlab/machine";
  import { doings, exitsIn, gathers, grids, lookOf, marks, palette, planes, plainLook, sense, senseKinds, trouble, MOST_SEATS, MOST_SENSES, type Role, type Sense, type SenseKind } from "./role";
  import { shapes } from "./card";
  import { people } from "./crowd";
  import { cardOf } from "./show";
  import { pretended, type Pretended } from "./pretend.svelte";
  import Surface from "./Surface.svelte";
  let { id, role, set, begin, end, undo, redo, undoable, redoable, close, targets, worlds, answers, time, playing, play, connect }: {
    id: string; role: Role; set: (r: Role) => void; begin: () => void; end: () => void; undo: () => void; redo: () => void; undoable: boolean; redoable: boolean; close: () => void;
    /** What each way out leads to, by name. */ targets: Record<string, string[]>; worlds: { id: string; machine: Machine }[]; answers: { node: string; row?: string; name: string; value: boolean }[];
    time: () => { cycle: number; on: boolean }; playing: boolean; play: () => void; /** Show this way out in the patch. */ connect: (exit: string) => void;
  } = $props();
  // svelte-ignore state_referenced_locally
  let chosen = $state(role.senses[0]?.id ?? ""), phones = $state.raw<Pretended[]>([]), arranging = $state(false), picked = $state(""), values = $state<Record<string, number>>({}), here = $state.raw<{ id: string; seat: number; colour: string; name: string; paused: boolean; muted: boolean }[]>([]), traces = $state.raw(people.traces), tab = $state<"phone" | "control" | "event">("control");
  const s = $derived(role.senses.find((k) => k.id === chosen) ?? role.senses[0]), look = $derived(lookOf(role)), exits = $derived(exitsIn(role).filter((e) => e.id !== "all")), card = $derived(cardOf(id, role, worlds.map((w) => w.id), 0, false)), wrong = $derived(trouble(role));
  const once = (r: Role) => (begin(), set(r), end());
  const put = (more: Partial<Role>) => set({ ...role, ...more });
  const change = (more: Partial<Sense>) => s && put({ senses: role.senses.map((k) => (k.id === s.id ? { ...k, ...more } : k)) });
  const phone = () => phones.length < 6 && (phones = [...phones, pretended(() => id, time)]);
  const less = (p: Pretended) => (p.close(), (phones = phones.filter((k) => k !== p)));
  onMount(() => {
    // The stage has to know of the role before anybody can take it.
    const first = setTimeout(phone, 0);
    let going = true, then = 0;
    const draw = (now: number) => {
      if (!going) return;
      for (const p of phones) p.look();
      if (now - then > 90) { then = now; values = Object.fromEntries(exits.filter((e) => e.kind === "mod").map((e) => [e.id, people.value(id, e.id)])); traces = people.traces; here = people.inRole(id).map(({ id, seat, colour, name, paused, muted }) => ({ id, seat, colour, name, paused, muted })); }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
    return () => { going = false; clearTimeout(first); phones.forEach((p) => p.close()); };
  });
  function add(kind: SenseKind) {
    const into = worlds[0]?.machine.parts.filter((p) => p.kind === "path" && p.off).map((p) => p.id).slice(0, 3) ?? [], k = sense(kind, { ...(kind === "map" ? { into } : {}) }), senses = [...role.senses, k];
    // A telephone that somebody has arranged keeps its order, and the new one is put where there is room.
    const look = role.look && { ...role.look, parts: [...role.look.parts, casePart("sense", { x: 14, y: Math.min(role.look.h - 170, Math.max(0, ...role.look.parts.filter((p) => p.type === "sense").map((p) => p.y + p.h)) + 10), w: role.look.w - 28, h: 150, label: k.name, sense: k.id })] };
    once({ ...role, senses, ...(look ? { look } : {}) }), (chosen = k.id);
  }
  const without = (k: Sense) => once({ ...role, senses: role.senses.filter((q) => q.id !== k.id), ...(role.look ? { look: { ...role.look, parts: role.look.parts.filter((p) => p.sense !== k.id) } } : {}) });
  function shift(k: Sense, by: number) { const i = role.senses.indexOf(k), list = [...role.senses]; list.splice(i, 1), list.splice(Math.max(0, i + by), 0, k), once({ ...role, senses: list }); }
  /** The kinds of thing in the machine that fit what the hand does. */
  const fits = $derived(worlds.flatMap((w) => w.machine.parts.filter((p) => (s?.does === "draw" ? p.kind === "path" : s?.does === "plant" ? p.kind === "plant" : s?.does === "launch" ? p.kind === "emitter" : false))));
  function does(d: NonNullable<Sense["does"]>) { const kind = { draw: "path", plant: "plant", launch: "emitter", push: "", touch: "" }[d], all = worlds.flatMap((w) => w.machine.parts.filter((p) => p.kind === kind)); once({ ...role, senses: role.senses.map((k) => (k.id === s!.id ? { ...k, does: d, into: (all.filter((p) => p.off).length ? all.filter((p) => p.off) : all).slice(0, 3).map((p) => p.id) } : k)) }); }

  // --- arranging the telephone ----------------------------------------------------------------
  const spot = $derived(look.parts.find((k) => k.id === picked)), at = (v: number) => Math.round(v / 2) * 2;
  const arrange = (parts: Part[]) => put({ look: { ...look, parts } });
  const edit = (more: Partial<Part>) => arrange(look.parts.map((k) => (k.id === picked ? { ...k, ...more } : k)));
  let grip: { x: number; y: number; k: Part; size: boolean; scale: number } | undefined;
  function grab(e: PointerEvent, k: Part, size = false) { e.stopPropagation(), e.preventDefault(); picked = k.id; const el = (e.currentTarget as HTMLElement).closest<HTMLElement>(".screen")!; grip = { x: e.clientX, y: e.clientY, k, size, scale: look.w / el.getBoundingClientRect().width }; begin(); (e.currentTarget as Element).setPointerCapture(e.pointerId); }
  function drag(e: PointerEvent) {
    if (!grip) return;
    const { k, size, scale } = grip, dx = (e.clientX - grip.x) * scale, dy = (e.clientY - grip.y) * scale;
    edit(size ? { w: at(Math.max(64, Math.min(look.w - k.x, k.w + dx))), h: at(Math.max(40, Math.min(look.h - k.y, k.h + dy))) } : { x: at(Math.max(0, Math.min(look.w - k.w, k.x + dx))), y: at(Math.max(0, Math.min(look.h - k.h, k.y + dy))) });
  }
  const drop = () => grip && ((grip = undefined), end());
  function nudge(e: KeyboardEvent, k: Part) {
    const by = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
    if (by) { e.preventDefault(), (picked = k.id); begin(); edit(e.shiftKey ? { w: Math.max(64, Math.min(look.w - k.x, k.w + by[0])), h: Math.max(40, Math.min(look.h - k.y, k.h + by[1])) } : { x: Math.max(0, Math.min(look.w - k.w, k.x + by[0])), y: Math.max(0, Math.min(look.h - k.h, k.y + by[1])) }); end(); }
    else if (e.key === "Delete" || e.key === "Backspace") { begin(), arrange(look.parts.filter((q) => q !== k)), end(); }
  }
  let page = $state("");
  const on = $derived(look.pages.some((q) => q.id === page) ? page : look.pages[0].id);
  function more(type: "label" | "plate" | "sense" | "answer") { const k = casePart(type, { x: 14, y: at(look.h / 2), page: look.pages.length > 1 ? on : "", ...(type === "label" ? { label: "Words", size: 18, w: 180 } : type === "sense" ? { sense: s?.id ?? "", label: s?.name ?? "", h: 150 } : {}) }); begin(), arrange([...look.parts, k]), end(), (picked = k.id); }
  function another() {
    const id = "pg" + Date.now().toString(36).slice(-4), n = look.pages.length, w = Math.floor((look.w - 28) / (n + 1)), turns = [...look.pages.map((q) => q.id), id].map((q, i) => casePart("button", { x: 14 + i * w, y: look.h - 130, w: w - 6, h: 48, act: "page/" + q, label: String(i + 1) }));
    begin(), put({ look: { ...look, pages: [...look.pages, { id, name: String(n + 1) }], parts: [...look.parts.filter((k) => !k.act).map((k) => (n === 1 && (k.type === "sense") ? { ...k, page: look.pages[0].id, h: Math.min(k.h, look.h - 146 - k.y) } : k)), ...turns] } }), end(), (page = id);
  }
  const ofTrace = (k: (typeof traces)[number]) => { const bar = Math.floor(k.stamp) + 1, beat = (k.stamp % 1) * 4 + 1; return `bar ${bar}, beat ${beat.toFixed(2)}`; };
  const named = (n: number) => String(Math.round(n * 100) / 100);
</script>

<svelte:window onkeydown={(e) => { if (e.key === "Escape" && !(e.target as Element).matches("input, select, textarea") && !document.querySelector("dialog[open]")) close(); }} />
{#snippet slide(name: string, value: number, min: number, max: number, step: number, go: (v: number) => void, says: (v: number) => string = named, hint = "")}
  <label class="row" title={hint}><span>{name}</span><input type="range" aria-label={name} {min} {max} {step} {value} onpointerdown={begin} onpointerup={end} onfocus={begin} onblur={end} oninput={(e) => go(+e.currentTarget.value)} /><output>{says(value)}</output></label>
{/snippet}
<section class="lab" aria-label={"Role Lab: " + role.name} style:--c={role.colour}>
  <header>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={shapes[role.mark]} /></svg>
    <input class="called" aria-label="What the role is called" maxlength="24" value={role.name} onfocus={begin} onblur={end} oninput={(e) => put({ name: e.currentTarget.value })} />
    <div class="tools"><button aria-label="Undo" disabled={!undoable} onclick={undo}><Undo2 /></button><button aria-label="Redo" disabled={!redoable} onclick={redo}><Redo2 /></button><button onclick={play}>{#if playing}<Pause />Pause{:else}<Play />Play{/if}</button><button onclick={close}><X />Back to the patch</button></div>
  </header>
  <div class="all">
    <div class="side" aria-label="The role">
      <h3>What a player is told</h3>
      <input aria-label="The invitation" maxlength="80" placeholder="What to do, in one line" value={role.says} onfocus={begin} onblur={end} oninput={(e) => put({ says: e.currentTarget.value })} />
      <div class="swatches" role="group" aria-label="Colour">{#each palette as c (c)}<button aria-label={"Colour " + c} aria-pressed={role.colour === c} style:background={c} onclick={() => once({ ...role, colour: c, ...(role.look ? {} : {}) })}></button>{/each}</div>
      <div class="swatches" role="group" aria-label="Mark">{#each marks as m (m)}<button aria-label={m} aria-pressed={role.mark === m} onclick={() => once({ ...role, mark: m })}><svg viewBox="0 0 24 24"><path d={shapes[m]} /></svg></button>{/each}</div>
      <h3>Several players</h3>
      {@render slide("Places", role.seats, 1, MOST_SEATS, 1, (v) => put({ seats: v }))}
      <label class="row"><span>Together</span><select value={role.apart ? "apart" : role.gather} onchange={(e) => { const v = e.currentTarget.value; once({ ...role, apart: v === "apart" || undefined, ...(v === "apart" ? {} : { gather: v as Role["gather"] }) }); }}>{#each Object.entries(gathers) as [k, t] (k)}<option value={k}>{t}</option>{/each}<option value="apart">each has its own (up to 4)</option></select></label>
      <label class="row"><span>Nobody there</span><select value={role.empty} onchange={(e) => once({ ...role, empty: e.currentTarget.value as Role["empty"] })}><option value="home">goes back to where it rests</option><option value="stay">stays as they left it</option></select></label>
      {@render slide("Settles in", role.settle, 0.05, 8, 0.05, (v) => put({ settle: v }), (v) => v.toFixed(1) + " s", "How slowly it moves over when somebody comes or goes")}
      <label class="row"><span>What they made</span><select value={role.leaves} onchange={(e) => once({ ...role, leaves: e.currentTarget.value as Role["leaves"] })}><option value="stay">stays when they leave</option><option value="go">goes with them</option></select></label>
      <h3>What lights up the telephone</h3>
      <div class="picks">{#each answers.filter((a) => !a.value) as a (a.node + a.row)}<label><input type="checkbox" checked={!!role.light?.some((k) => k.node === a.node && k.row === a.row)} onchange={(e) => { const rest = (role.light ?? []).filter((k) => k.node !== a.node || k.row !== a.row), light = e.currentTarget.checked ? [...rest, { node: a.node, ...(a.row ? { row: a.row } : {}) }] : rest; once({ ...role, light: light.length ? light : undefined }); }} />{a.name}</label>{:else}<small>Something that plays in the patch can be chosen here.</small>{/each}
        <label><input type="checkbox" checked={role.own} onchange={(e) => once({ ...role, own: e.currentTarget.checked })} />What they sent out, when it plays</label></div>
      <label class="row"><span>Shows</span><select value={role.shows ? role.shows.node + "|" + (role.shows.row ?? "") : ""} onchange={(e) => { const [node, row] = e.currentTarget.value.split("|"); once({ ...role, shows: node ? { node, ...(row ? { row } : {}) } : undefined }); }}><option value="">no value</option>{#each answers.filter((a) => a.value) as a (a.node + a.row)}<option value={a.node + "|" + (a.row ?? "")}>{a.name}</option>{/each}</select></label>
    </div>

    <div class="middle">
      <div class="tools wrap"><button onclick={phone} disabled={phones.length > 5 || here.length >= role.seats}><Smartphone />One more telephone</button><button aria-pressed={arranging} onclick={() => ((arranging = !arranging), (tab = arranging ? "phone" : "control"))}><Arrows />Arrange</button>{#if arranging}<button onclick={another} disabled={look.pages.length > 5}><Plus />Page</button><button onclick={() => more("label")}><Plus />Words</button><button onclick={() => more("sense")}><Plus />Control</button><button onclick={() => more("answer")}><Plus />Answer</button>{#if role.look}<button onclick={() => once({ ...role, look: undefined })}><RotateCcw />Plain again</button>{/if}{/if}</div>
      {#each wrong as w (w)}<p class="why" role="status">{w}</p>{/each}
      <div class="phones">
        {#if arranging}
          {#if look.pages.length > 1}<div class="tools">{#each look.pages as q (q.id)}<button aria-pressed={on === q.id} onclick={() => (page = q.id)}>Page {q.name}</button>{/each}</div>{/if}
          <div class="phone big"><!-- svelte-ignore a11y_no_static_element_interactions --><div class="screen plan" style:aspect-ratio={look.w / look.h} style:background={look.shell} onpointermove={drag} onpointerup={drop} onpointercancel={drop}>
            {#each look.parts.filter((k) => !k.page || k.page === on) as k (k.id)}<button class={["block", k.type, { on: picked === k.id }]} style:left={`${(k.x / look.w) * 100}%`} style:top={`${(k.y / look.h) * 100}%`} style:width={`${(k.w / look.w) * 100}%`} style:height={`${(k.h / look.h) * 100}%`} aria-label={`${k.label || k.type}. Arrows move it, with shift they size it`} onpointerdown={(e) => grab(e, k)} onkeydown={(e) => nudge(e, k)}>{k.label || { sense: "Control", answer: "Answer", plate: "", label: "Words" }[k.type as "sense"]}<!-- svelte-ignore a11y_no_static_element_interactions --><i onpointerdown={(e) => grab(e, k, true)}></i></button>{/each}
          </div></div>
        {:else}
          {#each phones as p (p.id)}
            <div class="phone">
              <div class="bar"><b style:color={p.colour}>{p.seat ? "Player " + p.seat : "Not here"}</b>{#if p.seat}<button onclick={p.leave} title="As when somebody's net is gone">Leaves</button>{:else}<button onclick={p.join}>Comes back</button>{/if}<button aria-label="Take this telephone away" onclick={() => less(p)}><X /></button></div>
              <div class="screen">{#if p.seat}<Surface {card} colour={p.colour} seat={p.seat} paused={p.paused} muted={p.muted} move={p.move} act={p.act} ack={p.ack} lit={p.lit} scene={p.scene} sky={p.sky} shown={p.shown} small={phones.length > 1} />{:else}<p class="away">{p.full ? "Every place is taken." : "Away. What they held settles to the others."}</p>{/if}</div>
            </div>
          {/each}
        {/if}
      </div>
      {#if !playing}<small class="still">Values move now too. Press Play to hear it, and to launch and push.</small>{/if}
    </div>

    <div class="side" aria-label="Controls">
      <div class="tabs" role="tablist"><button role="tab" aria-selected={tab === "control"} onclick={() => (tab = "control")}>Controls</button>{#if arranging}<button role="tab" aria-selected={tab === "phone"} onclick={() => (tab = "phone")}>This part</button>{/if}<button role="tab" aria-selected={tab === "event"} onclick={() => (tab = "event")}>Follow an event</button></div>
      {#if tab === "phone" && arranging}
        {#if spot}
          <label class="stack">Words<input maxlength="60" value={spot.label} onfocus={begin} onblur={end} oninput={(e) => edit({ label: e.currentTarget.value })} /></label>
          {#if spot.type === "sense"}
            <label class="row"><span>Is the control</span><select value={spot.sense} onchange={(e) => (begin(), edit({ sense: e.currentTarget.value }), end())}>{#each role.senses as k (k.id)}<option value={k.id}>{k.name}</option>{/each}</select></label>
            <label class="row"><span>Looks</span><select value={spot.style} onchange={(e) => (begin(), edit({ style: e.currentTarget.value }), end())}><option value="soft">filled</option><option value="line">outline</option><option value="bare">only the mark</option></select></label>
            {#each [["rest", "At rest it says"], ["held", "While held"], ["paused", "While paused"]] as const as [k, t] (k)}<label class="stack">{t}<input maxlength="60" value={spot.says?.[k] ?? ""} onfocus={begin} onblur={end} oninput={(e) => edit({ says: { ...spot!.says, [k]: e.currentTarget.value } })} /></label>{/each}
          {:else if spot.type === "label"}{@render slide("Size", spot.size, 10, 80, 1, (v) => edit({ size: v }))}<label class="row"><span>Colour</span><input type="color" value={spot.colour ?? look.print} onfocus={begin} onblur={end} oninput={(e) => edit({ colour: e.currentTarget.value })} /></label>{/if}
          {#if look.pages.length > 1}<label class="row"><span>On page</span><select value={spot.page} onchange={(e) => (begin(), edit({ page: e.currentTarget.value }), end())}><option value="">all of them</option>{#each look.pages as q (q.id)}<option value={q.id}>{q.name}</option>{/each}</select></label>{/if}
          <button onclick={() => (begin(), arrange(look.parts.filter((k) => k.id !== picked)), end())}><Trash2 />Take it away</button>
        {:else}<small>Drag something to move it, and its corner to make it larger. Tap it to change what it says.</small>{/if}
        <label class="row"><span>Background</span><input type="color" value={look.shell} onfocus={begin} onblur={end} oninput={(e) => put({ look: { ...look, shell: e.currentTarget.value } })} /></label>
      {:else if tab === "event"}
        <small>Everything somebody does is followed from the hand to the song.</small>
        <ol class="traces">{#each [...traces].reverse().slice(0, 14) as k (k.n)}
          <li class:no={k.refused}><b>{k.role}, player {k.seat}</b><span>{k.what} {k.value}</span><small>{k.refused ? "Stopped: " + k.refused : `Heard at ${ofTrace(k)}${k.to.length ? ", in " + k.to.map((t) => worlds.find((w) => w.id === t)?.machine.name ?? "another machine").join(" and ") : ""}`}</small></li>{:else}<li><small>Nothing yet. Touch the telephone.</small></li>{/each}</ol>
      {:else}
        <ul class="controls">{#each role.senses as k (k.id)}<li class:on={k.id === s?.id}><button class="pick" aria-pressed={k.id === s?.id} onclick={() => (chosen = k.id)}><b>{k.name}</b><small>{senseKinds[k.kind].title}{k.kind === "map" ? ", " + doings[k.does ?? "touch"].title : ""}</small></button><button aria-label={`Move ${k.name} up`} disabled={k === role.senses[0]} onclick={() => shift(k, -1)}><ArrowUp /></button><button aria-label={`Move ${k.name} down`} disabled={k === role.senses.at(-1)} onclick={() => shift(k, 1)}><ArrowDown /></button><button aria-label={`Take ${k.name} away`} onclick={() => without(k)}><Trash2 /></button></li>{/each}</ul>
        {#if role.senses.length < MOST_SENSES}<div class="adds" role="group" aria-label="Add a control">{#each Object.entries(senseKinds) as [k, t] (k)}<button title={t.says} onclick={() => add(k as SenseKind)}><Plus />{t.title}</button>{/each}</div>{/if}
        {#if s}
          <label class="stack">Called<input maxlength="24" value={s.name} onfocus={begin} onblur={end} oninput={(e) => change({ name: e.currentTarget.value })} /></label>
          <label class="stack">Says<input maxlength="80" value={s.says} onfocus={begin} onblur={end} oninput={(e) => change({ says: e.currentTarget.value })} /></label>
          {#if s.kind === "map"}
            <label class="row"><span>A finger</span><select value={s.does} onchange={(e) => does(e.currentTarget.value as "draw")}>{#each Object.entries(doings) as [k, t] (k)}<option value={k}>{t.title}</option>{/each}</select></label>
            {#if !worlds.length}<p class="why">Connect “everything” to the players' way into a Motion Lab, and this map shows it.</p>{/if}
            {#if ["draw", "plant", "launch"].includes(s.does ?? "")}
              <div class="picks" role="group" aria-label="What it is made from">{#each fits as p (p.id)}<label><input type="checkbox" checked={s.into?.includes(p.id)} onchange={(e) => { const into = e.currentTarget.checked ? [...(s!.into ?? []), p.id].slice(0, 5) : (s!.into ?? []).filter((k) => k !== p.id); begin(), change({ into }), end(); }} />{p.name ?? p.kind}{p.off ? " (only as a pattern)" : ""}</label>{:else}<small>The machine has nothing like that yet. Add {s.does === "draw" ? "a path" : s.does === "plant" ? "a plant" : "an emitter"} in Motion Lab. Everything made from it follows its rules.</small>{/each}</div>
              {@render slide("Each may have", s.most ?? 6, 1, 24, 1, (v) => change({ most: v }))}
              {#if s.does !== "launch"}{@render slide("Is there for", s.life ?? 0, 0, 64, 1, (v) => change({ life: v }), (v) => (v ? v + " bars" : "as long as it is played"))}{/if}
            {/if}
            {#if s.does === "push"}{@render slide("How hard", s.force ?? 14, 1, 40, 1, (v) => change({ force: v }))}{/if}
            <label class="row"><span>Reaches</span><select value={s.plane} onchange={(e) => (begin(), change({ plane: e.currentTarget.value as Sense["plane"] }), end())}>{#each Object.entries(planes) as [k, t] (k)}<option value={k}>{t}</option>{/each}</select></label>
          {/if}
          {#if s.kind !== "button"}
            {@render slide("From", s.low, 0, 1, 0.01, (v) => change({ low: v }), (v) => Math.round(v * 100) + " %", "What goes out at one end. Above the other it is turned about")}
            {@render slide("To", s.high, 0, 1, 0.01, (v) => change({ high: v }), (v) => Math.round(v * 100) + " %")}
            {@render slide("Bends", s.curve, -1, 1, 0.05, (v) => change({ curve: v }), (v) => (v < 0 ? "late" : v > 0 ? "early" : "straight"))}
            {@render slide("Still in the middle", s.dead, 0, 0.45, 0.01, (v) => change({ dead: v }), (v) => Math.round(v * 200) + " %")}
            {@render slide("Smooth", s.smooth, 0, 4, 0.01, (v) => change({ smooth: v }), (v) => v.toFixed(2) + " s")}
            {@render slide("Rests across", s.mid[0], 0, 1, 0.01, (v) => change({ mid: [v, s!.mid[1]] }), (v) => Math.round(v * 100) + " %")}
            {#if s.kind !== "slider"}{@render slide("Rests up", s.mid[1], 0, 1, 0.01, (v) => change({ mid: [s!.mid[0], v] }), (v) => Math.round(v * 100) + " %")}{/if}
            <label class="check"><input type="checkbox" checked={!!s.home} onchange={(e) => (begin(), change({ home: e.currentTarget.checked || undefined }), end())} />Goes back when it is let go</label>
          {/if}
          {#if s.kind === "pad" || s.kind === "slider"}{@render slide("Lowest note", s.steps[0], -14, 28, 1, (v) => change({ steps: [v, s!.steps[1]] }), (v) => "step " + v)}{@render slide("Highest note", s.steps[1], -14, 28, 1, (v) => change({ steps: [s!.steps[0], v] }), (v) => "step " + v)}{/if}
          {#if s.kind !== "slider"}<label class="row"><span>Is heard at</span><select value={s.grid} onchange={(e) => (begin(), change({ grid: e.currentTarget.value as Sense["grid"] }), end())}>{#each Object.entries(grids) as [k, t] (k)}<option value={k}>{t}</option>{/each}</select></label>{@render slide("Waits between", s.rest, 0, 8, 0.05, (v) => change({ rest: v }), (v) => (v ? v.toFixed(2) + " s" : "no time"))}{/if}
        {/if}
      {/if}
      <h3>What comes out</h3>
      <ul class="outs">{#each exits as e (e.id)}<li class:used={targets[e.id]}><button onclick={() => connect(e.id)} title="Show it in the patch"><span>{e.name}</span><small>{targets[e.id]?.join(", ") ?? "leads nowhere"}</small></button>{#if e.kind === "mod"}<meter min="0" max="1" value={values[e.id] ?? 0}></meter><output>{(values[e.id] ?? 0).toFixed(2)}</output>{:else}<em>{e.kind === "notes" ? "notes" : "hits"}</em>{/if}</li>{/each}</ul>
      {#if targets.all}<small>Everything they do on the map goes into {targets.all.join(" and ")}.</small>{/if}
      {#if here.length}<h3>Here now</h3>
        <ul class="controls">{#each here as p (p.id)}<li><span class="pick"><b style:color={p.colour}>Player {p.seat}</b><small>{p.name}</small></span><button aria-pressed={p.paused} aria-label={`Pause player ${p.seat}`} onclick={() => people.say(p.id, { paused: !p.paused })}><Hand /></button><button aria-pressed={p.muted} aria-label={`Mute player ${p.seat}`} onclick={() => people.say(p.id, { muted: !p.muted })}><VolumeX /></button></li>{/each}</ul>{/if}
    </div>
  </div>
</section>

<style>
  .lab { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; background: var(--bg); color: var(--ink); font: 13px/1.45 var(--ui); }
  header { display: flex; align-items: center; gap: 12px; padding: 8px 14px; border-bottom: 1px solid var(--line); }
  header svg { width: 26px; fill: var(--c); flex-shrink: 0; }
  .called { flex: 1; min-width: 80px; max-width: 340px; height: 38px; font: 800 20px var(--display); background: none; }
  header .tools { margin-left: auto; }
  .all { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(230px, 290px) minmax(280px, 1fr) minmax(260px, 340px); }
  .side { min-width: 0; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 10px; background: var(--raised, var(--lift)); }
  .side > * { flex-shrink: 0; }
  h3 { margin: 8px 0 0; font: 750 14px var(--display); }
  input:not([type]), select { min-width: 0; height: 34px; padding: 0 9px; font: 13px var(--ui); color: var(--ink); background: var(--bg); border: 1px solid var(--edge); border-radius: 0; }
  input[type="color"] { width: 48px; height: 30px; padding: 0; border: 1px solid var(--edge); background: none; }
  .row { display: grid; grid-template-columns: 96px minmax(0, 1fr) auto; align-items: center; gap: 8px; min-height: 30px; }
  .row select { grid-column: 2 / -1; }
  .row input[type="range"] { width: 100%; min-width: 0; height: 24px; background: linear-gradient(var(--edge), var(--edge)) center / 100% 2px no-repeat; }
  .row output { min-width: 52px; text-align: right; font: 12px var(--mono); }
  .stack { display: flex; flex-direction: column; gap: 4px; }
  .check, .picks label { display: flex; gap: 8px; align-items: center; min-height: 28px; }
  .picks { display: flex; flex-direction: column; }
  small { color: var(--sub); }
  .tools { display: flex; gap: 6px; }
  .wrap { flex-wrap: wrap; }
  button { height: 34px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 0 10px; border: 1px solid var(--edge); }
  button:disabled { opacity: 0.4; }
  button[aria-pressed="true"], [role="tab"][aria-selected="true"] { color: var(--on); background: var(--accent); }
  .swatches { display: flex; flex-wrap: wrap; gap: 5px; }
  .swatches button { width: 29px; height: 29px; padding: 0; }
  .swatches button[aria-pressed="true"] { outline: 2px solid var(--ink); outline-offset: 1px; }
  .swatches svg { width: 16px; fill: currentColor; }
  .middle { min-width: 0; min-height: 0; padding: 12px; display: flex; flex-direction: column; gap: 10px; background: #08090d; color: #eef0fa; }
  .phones { flex: 1; min-height: 0; display: flex; flex-wrap: wrap; gap: 14px; justify-content: center; align-content: flex-start; overflow-y: auto; }
  .phone { display: flex; flex-direction: column; gap: 4px; width: min(100%, 300px); }
  .phone:only-child { width: min(100%, 360px); }
  .phone .screen { position: relative; height: min(64vh, 620px); border: 1px solid #40455e; background: #0b0c12; }
  .phone:not(:only-child) .screen { height: min(56vh, 480px); }
  .phone.big { width: auto; align-self: stretch; }
  .phone.big .screen { height: min(62vh, 660px); width: auto; }
  .bar { display: flex; align-items: center; gap: 6px; }
  .bar b { flex: 1; }
  .bar button { height: 28px; }
  .away { padding: 24px; color: #c5c8da; }
  .block { position: absolute; padding: 0 8px; overflow: hidden; color: #eef0fa; background: #22263a; border: 1px solid #59607f; touch-action: none; cursor: move; }
  .block.label { background: none; border-style: dashed; }
  .block.sense { background: color-mix(in srgb, var(--c) 24%, #171925); }
  .block.on { outline: 2px solid #fff; }
  .block i { position: absolute; right: 0; bottom: 0; width: 22px; height: 22px; background: linear-gradient(135deg, transparent 50%, #fff 50%); cursor: nwse-resize; touch-action: none; }
  .why { margin: 0; padding: 8px 10px; color: var(--bg); background: var(--ink); }
  .still { color: #c5c8da; }
  .tabs { display: flex; gap: 0; }
  .tabs button { flex: 1; padding: 0 6px; }
  ul, ol { margin: 0; padding: 0; list-style: none; }
  .controls li { display: flex; align-items: center; gap: 4px; border-top: 1px solid var(--line); padding: 4px 0; }
  .controls li button:not(.pick) { width: 30px; height: 30px; padding: 0; }
  .pick { flex: 1; min-width: 0; height: auto; min-height: 38px; display: flex; flex-direction: column; align-items: flex-start; gap: 0; border: 0; text-align: left; }
  .pick[aria-pressed="true"] small { color: inherit; }
  .adds { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
  .adds button { justify-content: flex-start; padding: 0 8px; white-space: nowrap; }
  .outs li { display: flex; align-items: center; gap: 8px; min-height: 38px; border-top: 1px solid var(--line); }
  .outs button { flex: 1; min-width: 0; height: auto; flex-direction: column; align-items: flex-start; gap: 0; padding: 4px 0; border: 0; text-align: left; }
  .outs small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
  .outs .used small { color: var(--ink); }
  .outs meter { width: 64px; }
  .outs output, .outs em { width: 36px; font: 12px var(--mono); text-align: right; }
  .traces li { display: flex; flex-direction: column; padding: 7px 0; border-top: 1px solid var(--line); }
  .traces .no { color: #ff8f8f; }
  .lab :global(svg.lucide-icon), .lab :global(svg.lucide) { width: 15px; height: 15px; flex-shrink: 0; }
  @media (max-width: 1000px) { .all { display: block; overflow-y: auto; } .side { overflow: visible; } .middle { min-height: 560px; } .phone .screen { height: 520px; } header { flex-wrap: wrap; } header .tools { margin-left: 0; flex-wrap: wrap; } }
</style>
