<script lang="ts">
  // The room, as the one who has the song sees it: six letters, a square for the camera, and who is here.
  import { base } from "$app/paths";
  import { Copy, DoorClosed, Minus, X } from "lucide-svelte";
  import type { Together } from "./host.svelte";
  import { grids } from "./parts";
  import type { Dot, Item } from "./review";
  import { rights, rightNames } from "./wire";
  import { askSure } from "../question.svelte";
  import { link } from "../panel/link";
  import { qr, qrPath } from "./qr";
  import { BUILT, server, serverIn, settle } from "./talk";
  let { room, close }: { room: Together; close: () => void } = $props();
  const shares = $derived(room.worlds);
  let address = $state(""),
    wrong = $state(""),
    copied = $state(false),
    known = $state(server());
  const href = $derived(`${location.origin}${base}/join/#${room.code}${room.at === BUILT ? "" : "&at=" + encodeURIComponent(room.at)}`),
    square = $derived.by(() => { try { return qr(href); } catch { return; } }),
    /** Nobody else can open an address that means this very computer. */
    alone = $derived(["localhost", "127.0.0.1"].includes(location.hostname));
  function use(e: Event) {
    e.preventDefault();
    const at = serverIn(address);
    if (!at) return void (wrong = "An address begins with https://.");
    settle(at);
    known = at;
    wrong = "";
    room.open();
  }
  const desk = $derived(room.desk),
    /** The parts that somebody has, and those that nobody may take. */
    had = $derived(Object.values(desk.lots).filter((l) => l.owner || l.shut || room.guests.some((g) => g.part === l.id)));
  let more = $state("");
  /** Parts with a phrase that sections can have another of. */
  const arranged = $derived(room.on && desk.form.length > 1 ? room.playable.flatMap((k) => { const of = desk.sectionsOf(k.id); return of.length ? [{ ...k, of }] : []; }) : []);
  const called = (i: number) => { const all = desk.form.flatMap((f, k) => (f.name === desk.form[i].name ? [k] : [])); return desk.form[i].name + (all.length > 1 ? " " + (all.indexOf(i) + 1) : ""); };
  const ways = { open: "Comes right in", ask: "Waits until I say yes", shut: "Is not let in" };
  async function keep(list: { id: string; name: string }[]) {
    const names = list.map((t) => t.name).join(", ");
    if (!(await askSure(`Keep what they did with ${names}?`, "It becomes a part of this song, and is saved with it. Recordings that it needs are kept among your own sounds. What plays everywhere is kept, and what sections have of their own. Variations that no section has are not. What was written in the patch can be undone there afterwards.", "Keep", false))) return;
    for (const t of list) { const why = await desk.keep(t.id); if (why) return void (trouble = `${t.name}: ${why}`); }
  }
  /** Why something could not be kept. */
  let trouble = $state(""), shown = $state("");
  async function one(t: { id: string; name: string }, k: Item, yes: boolean) {
    trouble = "";
    if (yes) { const why = await desk.keep(t.id, k.id); if (why) trouble = `${k.name}: ${why}`; }
    else if (await askSure(`Take back ${k.name}?`, "Only this goes away. The rest of what they did stays on trial, and so does what you have changed yourself.", "Take it back")) desk.revert(t.id, k.id);
  }
  const forgetIt = async () => { if (await askSure("Forget what guests did the last time?", "It cannot be put back after that. The song is as you left it.", "Forget it")) desk.forgetLeft(); };
  const along = (list: number[]) => list.map((v, i) => `${(i / Math.max(1, list.length - 1)) * 100},${22 - v * 20}`).join(" ");
  const revert = async (t: { id: string; name: string }) => { if (await askSure(`Take back ${t.name}?`, "Everything that guests changed in it goes away. What you and the others have done stays.", "Take it back")) desk.revert(t.id); };
  async function copy() {
    try { await navigator.clipboard.writeText(href); copied = true; setTimeout(() => (copied = false), 2000); } catch {}
  }
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && !document.querySelector("dialog[open]") && close()} />
{#snippet picture(says: string, dots?: Dot[], line?: number[])}<figure><svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">{#if line}<polyline points={along(line)} />{/if}{#each dots ?? [] as [at, up, long], i (i)}<rect x={at * 100} y={19 - up * 17} width={Math.max(1.2, long * 100 - 0.6)} height="4" />{/each}</svg><figcaption>{says}</figcaption></figure>{/snippet}
{#snippet review(t: { id: string; name: string })}
  <ul class="review" aria-label={"What is different in " + t.name}>
    {#each desk.items(t.id) as k (k.id)}{const aside = $derived(desk.aside?.part === t.id && desk.aside.id === k.id)}
      <li>
        <p><b>{k.name}</b><small>{k.was !== undefined ? `${k.was} → ${k.now}` : k.now}{k.where.length ? " · " + k.where.join(", ") : ""}</small></p>
        {#if k.before || k.after || k.lineBefore || k.lineAfter}<div class="two">{@render picture("Before", k.before, k.lineBefore)}{@render picture("After", k.after, k.lineAfter)}</div>{/if}
        {#if k.here || aside}<div class="two"><button class={{ on: aside }} aria-pressed={aside} aria-label={`Hear it without ${k.name}`} onclick={() => desk.hear(t.id, k.id)}>As it was</button><button aria-label={`Keep only ${k.name}`} onclick={() => one(t, k, true)}>Keep</button><button aria-label={`Revert only ${k.name}`} onclick={() => one(t, k, false)}>Revert</button></div>
        {:else}<small>{desk.aside ? "It is away while you listen." : "You have changed it since, or something else plays."}</small>{/if}
      </li>
    {/each}
  </ul>
{/snippet}
{#snippet world()}
  <h3>Shared World</h3>
  {#if shares}
    <small>This song has {shares === 1 ? "one role" : shares + " roles"} that others can take on their telephones. What they do moves one world, and the world plays. You can begin by yourself.</small>
    <button class="go" onclick={() => { room.on || !known || room.open(); link.world?.(); close(); }}>Open the stage</button>
  {:else}
    <small>A world that several play at once. One tilts what everything falls towards, others draw, plant and launch. It is an ordinary project, and you can change all of it.</small>
    <div class="two"><button onclick={() => link.begin?.("Gravity Garden")}>Gravity Garden</button><button onclick={() => link.begin?.("Constellations")}>Constellations</button></div>
  {/if}
{/snippet}
{#snippet trials()}
  {#if desk.trials.length}
    <h3>On trial</h3>
    <small>It is heard and seen in Patch. It is not saved in the song before you keep it.</small>
    {#if trouble}<p class="why" role="alert">{trouble}</p>{/if}
    <ul>
      {#each desk.trials as t (t.id)}
        <li class="trial"><span><b>{t.name}</b><small>{desk.aside?.part === t.id ? "You hear it as it was" : t.here ? (t.here === 1 ? "1 thing is different" : t.here + " things are different") : "Something else has taken its place"}</small></span>
          {#if t.here || desk.aside?.part === t.id}<button onclick={() => keep([t])} aria-label={"Keep " + t.name}>Keep</button><button onclick={() => revert(t)} aria-label={"Revert " + t.name}>Revert</button>{:else}<button onclick={() => desk.again(t.id)}>Put back</button><button onclick={() => desk.revert(t.id)}>Forget</button>{/if}</li>
        {#if t.here || desk.aside?.part === t.id}<li class="look"><div class="two"><button aria-expanded={shown === t.id} aria-label={`What is different in ${t.name}`} onclick={() => (shown = shown === t.id ? "" : t.id)}>{shown === t.id ? "Show less" : "One by one"}</button><button class={{ on: desk.aside?.part === t.id && !desk.aside.id }} aria-pressed={desk.aside?.part === t.id && !desk.aside.id} aria-label={`Hear ${t.name} as it was`} onclick={() => desk.hear(t.id)}>As it was</button></div>{#if shown === t.id}{@render review(t)}{/if}</li>{/if}
      {/each}
    </ul>
    {#if desk.trials.length > 1}<button class="plain" onclick={() => keep(desk.trials.filter((t) => t.here))}>Keep all of it</button>{/if}
  {/if}
  {#if desk.left}
    <h3>From the last time</h3>
    <small>Guests had changed this song when the page went away, and nobody had kept it. The song itself is as you left it.{desk.lost ? ` ${desk.lost === 1 ? "A recording" : desk.lost + " recordings"} could not be saved on this computer, and the pads that need ${desk.lost === 1 ? "it" : "them"} are silent.` : ""}</small>
    <div class="two"><button onclick={() => desk.again()}>Put it back</button><button onclick={forgetIt}>Forget it</button></div>
  {/if}
{/snippet}
<aside class="together" aria-label="Play together">
  <div class="top"><h2>Play together</h2><button aria-label="Put away" title="Put away. The room stays open" onclick={close}>{#if room.on}<Minus />{:else}<X />{/if}</button></div>
  {#if !room.on}
    {#if room.why}<p class="why" role="alert">{room.why}</p>{/if}
    <p>Others take an instrument, a knob or the picture on their telephones, and everything is heard here. They need no account and nothing to install.</p>
    {#if known}
      {#if shares}{@render world()}<button class="plain" onclick={room.open}>Open a room</button>{:else}<button class="go" onclick={room.open}>Open a room</button>{@render world()}{/if}
      <small>A server carries what is pressed, at {new URL(known).host}. It is told the name of the song and of its parts. Those who take a part see its notes and its knobs, and can write in it. Nothing else of the song leaves this computer.</small>
      {#if known !== BUILT}<button class="plain" onclick={() => (settle(""), (known = server()))}>Use another server</button>{/if}
    {:else}
      {@render world()}
      <form onsubmit={use}>
        <label>This Phase has no server for rooms yet. Is there one somewhere?<input bind:value={address} placeholder="https://together.example.org" autocomplete="off" spellcheck="false" /></label>
        {#if wrong}<p class="why" role="alert">{wrong}</p>{/if}
        <button class="go" disabled={!address.trim()}>Use it</button>
      </form>
    {/if}
    {@render trials()}
  {:else}
    {#if room.line !== "open"}<p class="why" role="status">{room.line === "opening" ? "Opening the room…" : "The net went away. Trying again…"}</p>{/if}
    {#if square}<svg class="square" viewBox={`-3 -3 ${square.length + 6} ${square.length + 6}`} role="img" aria-label={"Square code for " + href} shape-rendering="crispEdges"><rect x="-3" y="-3" width="100%" height="100%" fill="#fff" /><path d={qrPath(square)} fill="#000" /></svg>{/if}
    <p class="code" aria-label="The code">{room.code.slice(0, 3)} {room.code.slice(3)}</p>
    <button class="plain" onclick={copy}><Copy />{copied ? "It is copied" : "Copy the link"}</button>
    {#if alone}<small>This Phase runs on your own computer, and a telephone cannot open that address. Open Phase where others can reach it.</small>{/if}
    {@render world()}
    <h3>{room.guests.length ? (room.guests.length === 1 ? "One is here" : room.guests.length + " are here") : "Nobody is here yet"}</h3>
    <ul>
      {#each room.guests as g (g.id)}
        <li>
          {#key g.busy}<i class={{ hit: g.busy }}></i>{/key}<span><b>{g.name}</b><small>{g.waits ? "Is at the door" : room.partName(g.part) || "Is choosing"}</small></span>
          {#if g.waits}<button class="yes" onclick={() => room.admit(g.id)}>Let in</button>{/if}
          <button aria-label={`Show ${g.name} out`} title="Show out. They lose their part, and come in again only if the door is open or you say yes" onclick={() => room.out(g.id)}><X /></button>
        </li>
      {/each}
    </ul>
    {#if room.guests.length}<small>{room.doors === "open" ? "Whoever is shown out can come in again with the same code. Let new ones wait below if you want to decide." : "Whoever is shown out has to ask again, like somebody new. Nobody is shut out for good: for that, close the room and open another."}</small>{/if}
    {#each desk.asks as a (a.id)}<div class="asks" role="alert"><p><b>{a.name}</b> {a.says}</p><div class="two"><button onclick={() => desk.answer(a, true)}>Yes</button><button onclick={() => desk.answer(a, false)}>No</button></div></div>{/each}
    {@render trials()}
    {#if had.length}
      <h3>Who may do what</h3>
      <ul>
        {#each had as l (l.id)}
          <li class="lot">
            <button class="name" aria-expanded={more === l.id} onclick={() => (more = more === l.id ? "" : l.id)}><b>{l.name || room.partName(l.id)}</b><small>{l.shut ? "You have it yourself" : l.ownerName || "Nobody writes in it"}{l.rec ? " · records" : ""}{l.next ? ` · ${l.next.slot} comes next` : l.slots.length > 1 ? ` · ${l.on}` : ""}</small></button>
            {#if more === l.id}
              <div class="may" role="group" aria-label={"What is allowed in " + l.name}>{#each rights as r (r)}<label><input type="checkbox" checked={l.may[r]} onchange={(e) => desk.allow(l.id, r, e.currentTarget.checked)} />{rightNames[r]}</label>{/each}</div>
              <select aria-label={"Who has " + l.name} value={l.shut ? "me" : (room.guests.find((g) => (g.me ?? g.id) === l.owner)?.id ?? "")} onchange={(e) => { const v = e.currentTarget.value; v === "me" ? desk.give(l.id) : v ? desk.give(l.id, room.guests.find((g) => g.id === v)) : (desk.give(l.id), desk.openAgain(l.id)); }}><option value="">Whoever takes it</option><option value="me">Only me</option>{#each room.guests.filter((g) => (g.v ?? 1) > 1 && !g.waits) as g (g.id)}<option value={g.id}>{g.name}</option>{/each}</select>
              <button onclick={() => room.hush(l.id)}>Let go of what they hold</button>
              {#if room.turnsOf(l.id).length}<details><summary>Lock single knobs</summary><div class="may">{#each room.turnsOf(l.id) as t (t.to)}<label><input type="checkbox" checked={l.locked.includes(t.to)} onchange={(e) => desk.lockKnob(l.id, t.to, e.currentTarget.checked)} />{t.name}</label>{/each}</div></details>{/if}
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
    {#if arranged.length}
      <details class="arranged"><summary><h3>Sections</h3></summary>
        <small>Which variation each part has in each section. A is what the patch shows. A copy is the section's own from then on.</small>
        <div class="table"><table>
          <thead><tr><th></th>{#each desk.form as f, i (i)}<th scope="col"><span>{called(i)}</span><button title={`${called(i)} once more, right after it`} aria-label={`Duplicate ${called(i)}`} disabled={desk.form.length > 15} onclick={() => desk.twice(i)}><Copy /></button></th>{/each}</tr></thead>
          <tbody>{#each arranged as k (k.id)}<tr><th scope="row">{k.name}</th>{#each k.of as s, i (i)}<td><select aria-label={`${k.name} in ${called(i)}`} value={s} onchange={(e) => { const v = e.currentTarget.value; e.currentTarget.value = s; desk.place(k.id, i, v as never); }}>{#each desk.lots[k.id]?.slots ?? [s] as v (v)}<option value={v}>{v}</option>{/each}{#if (desk.lots[k.id]?.slots.length ?? 1) < 4}<option value="new">A copy of its own</option>{/if}</select></td>{/each}</tr>{/each}</tbody>
        </table></div>
      </details>
    {/if}
    <label class="grid">Somebody new<select value={room.doors} onchange={(e) => (room.doors = e.currentTarget.value as typeof room.doors)}>{#each Object.entries(ways) as [k, t] (k)}<option value={k}>{t}</option>{/each}</select></label>
    <label class="grid" title="What they press waits for the next step while the song plays, so that it is in time">What they press lands on<select value={room.steps} onchange={(e) => (room.steps = +e.currentTarget.value)}>{#each grids as k (k.steps)}<option value={k.steps}>{k.name}</option>{/each}</select></label>
    <button class="plain" onclick={room.close}><DoorClosed />Close the room</button>
  {/if}
</aside>

<style>
  .together { position: fixed; z-index: 60; top: 120px; right: 0; bottom: 28px; width: 300px; max-width: 100vw; display: flex; flex-direction: column; gap: 12px; padding: 10px 16px 16px; overflow-y: auto; font: 13px/1.5 var(--ui); color: var(--ink); background: var(--panel); border-left: 1px solid var(--line); }
  .together > * { flex-shrink: 0; }
  .top { display: flex; align-items: center; justify-content: space-between; }
  .top button { width: 36px; height: 36px; margin-right: -8px; }
  h2 { font: 800 20px var(--display); }
  h3 { margin-top: 4px; font: 750 15px var(--display); }
  small { color: var(--sub); line-height: 1.45; }
  .go { width: 100%; height: 46px; justify-content: center; font: 750 16px var(--display); color: var(--on); background: var(--accent); }
  .plain { height: 34px; justify-content: center; gap: 7px; border: 1px solid var(--edge); }
  .square { width: 100%; max-width: 236px; align-self: center; }
  .code { text-align: center; font: 750 36px/1 var(--mono); letter-spacing: 0.06em; user-select: text; -webkit-user-select: text; }
  .why { padding: 8px 10px; color: var(--bg); background: var(--ink); }
  form, form label { display: flex; flex-direction: column; gap: 10px; }
  input { height: 38px; padding: 0 10px; font: 13px var(--mono); color: var(--ink); background: var(--lift); border: 1px solid var(--edge); }
  .together > :global(*) { flex-shrink: 0; }
  ul { display: flex; flex-direction: column; }
  li { display: flex; align-items: center; gap: 10px; min-height: 44px; border-top: 1px solid var(--line); }
  li span { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.3; }
  li b, li small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  li button { width: 32px; height: 32px; padding: 0; }
  li i { border-radius: 0; width: 10px; height: 26px; background: var(--edge); }
  li i.hit { animation: hit 0.35s ease-out; }
  @keyframes hit { from { background: var(--accent); } }
  li .yes, .trial button { width: auto !important; padding: 0 9px !important; border: 1px solid var(--edge); }
  .two { display: flex; gap: 8px; }
  .two button { flex: 1; height: 34px; justify-content: center; border: 1px solid var(--edge); }
  .two button.on { color: var(--on); background: var(--accent); }
  li.look, .review li { flex-direction: column; align-items: stretch; gap: 8px; padding: 0 0 10px; border-top: 0; }
  li.look .two button, .review .two button { width: auto; height: 32px; padding: 0 6px; }
  .review { gap: 10px; }
  .review li { padding: 10px 0 0; border-top: 1px solid var(--line); }
  .review p { display: flex; flex-direction: column; line-height: 1.35; }
  .review b, .review small { white-space: normal; }
  figure { flex: 1; min-width: 0; margin: 0; }
  figure svg { display: block; width: 100%; height: 34px; background: var(--lift); }
  figure rect { fill: var(--accent); }
  figure polyline { fill: none; stroke: var(--accent); stroke-width: 2; vector-effect: non-scaling-stroke; }
  figcaption { font-size: 11px; color: var(--sub); }
  .asks { padding: 10px; display: flex; flex-direction: column; gap: 8px; border: 2px solid var(--accent); }
  li.lot { flex-direction: column; align-items: stretch; gap: 8px; padding: 4px 0; }
  li.lot > button { width: 100%; height: auto; min-height: 36px; justify-content: center; border: 1px solid var(--edge); }
  li.lot > .name { flex-direction: column; align-items: flex-start; gap: 0; border: 0; line-height: 1.3; }
  .lot select { height: 34px; padding: 0 24px 0 10px; font: 13px var(--ui); background-color: var(--lift); border: 1px solid var(--edge); }
  .may { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .may label { display: flex; align-items: center; gap: 7px; min-height: 26px; }
  .may input { width: 16px; height: 16px; flex-shrink: 0; }
  .grid { display: flex; flex-direction: column; gap: 6px; }
  .grid select { height: 34px; padding: 0 24px 0 10px; font: 13px var(--ui); background-color: var(--lift); border: 1px solid var(--edge); }
  .arranged summary { cursor: pointer; }
  .arranged summary h3 { display: inline; }
  .arranged small { display: block; margin: 4px 0 8px; }
  .table { overflow-x: auto; }
  table { border-collapse: collapse; }
  th { padding: 2px 6px 2px 0; font: 600 12px var(--ui); text-align: left; white-space: nowrap; }
  tbody th { position: sticky; left: 0; max-width: 92px; overflow: hidden; text-overflow: ellipsis; background: var(--panel); }
  thead button { width: 24px; height: 24px; padding: 0; display: inline-flex; justify-content: center; vertical-align: middle; }
  td { padding: 2px 4px 2px 0; }
  td select { width: 62px; height: 30px; padding: 0 18px 0 8px; font: 700 13px var(--mono); background-color: var(--lift); border: 1px solid var(--edge); }
  /* The editor of a module stands beside it, so that both can write at once. */
  @media (min-width: 1000px) { :global(body:has(.together) .sheet.deep) { right: 312px; } }
  @media (max-width: 600px) { .together { top: 45px; left: 0; width: auto; border: 0; } }
</style>
