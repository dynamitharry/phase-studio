<script lang="ts">
  // The room, as the one who has the song sees it: six letters, a square for the camera, and who is here.
  import { base } from "$app/paths";
  import { Copy, DoorClosed, Minus, X } from "lucide-svelte";
  import type { Together } from "./host.svelte";
  import { grids } from "./parts";
  import { qr, qrPath } from "./qr";
  import { BUILT, server, serverIn, settle } from "./talk";
  let { room, close }: { room: Together; close: () => void } = $props();
  let address = $state(""),
    wrong = $state(""),
    copied = $state(false),
    known = $state(server());
  const link = $derived(`${location.origin}${base}/join/#${room.code}${room.at === BUILT ? "" : "&at=" + encodeURIComponent(room.at)}`),
    square = $derived.by(() => { try { return qr(link); } catch { return; } }),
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
  async function copy() {
    try { await navigator.clipboard.writeText(link); copied = true; setTimeout(() => (copied = false), 2000); } catch {}
  }
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && !document.querySelector("dialog[open]") && close()} />
<aside class="together" aria-label="Play together">
  <div class="top"><h2>Play together</h2><button aria-label="Put away" title="Put away. The room stays open" onclick={close}>{#if room.on}<Minus />{:else}<X />{/if}</button></div>
  {#if !room.on}
    {#if room.why}<p class="why" role="alert">{room.why}</p>{/if}
    <p>Others take an instrument, a knob or the picture on their telephones, and everything is heard here. They need no account and nothing to install.</p>
    {#if known}
      <button class="go" onclick={room.open}>Open a room</button>
      <small>A server carries what is pressed, at {new URL(known).host}. It is told the name of the song and of its parts. The song itself and its sounds stay here.</small>
      {#if known !== BUILT}<button class="plain" onclick={() => (settle(""), (known = server()))}>Use another server</button>{/if}
    {:else}
      <form onsubmit={use}>
        <label>This Phase has no server for rooms yet. Is there one somewhere?<input bind:value={address} placeholder="https://together.example.org" autocomplete="off" spellcheck="false" /></label>
        {#if wrong}<p class="why" role="alert">{wrong}</p>{/if}
        <button class="go" disabled={!address.trim()}>Use it</button>
      </form>
    {/if}
  {:else}
    {#if room.line !== "open"}<p class="why" role="status">{room.line === "opening" ? "Opening the room…" : "The net went away. Trying again…"}</p>{/if}
    {#if square}<svg class="square" viewBox={`-3 -3 ${square.length + 6} ${square.length + 6}`} role="img" aria-label={"Square code for " + link} shape-rendering="crispEdges"><rect x="-3" y="-3" width="100%" height="100%" fill="#fff" /><path d={qrPath(square)} fill="#000" /></svg>{/if}
    <p class="code" aria-label="The code">{room.code.slice(0, 3)} {room.code.slice(3)}</p>
    <button class="plain" onclick={copy}><Copy />{copied ? "It is copied" : "Copy the link"}</button>
    {#if alone}<small>This Phase runs on your own computer, and a telephone cannot open that address. Open Phase where others can reach it.</small>{/if}
    <h3>{room.guests.length ? (room.guests.length === 1 ? "One is here" : room.guests.length + " are here") : "Nobody is here yet"}</h3>
    <ul>
      {#each room.guests as g (g.id)}
        <li>
          {#key g.busy}<i class={{ hit: g.busy }}></i>{/key}<span><b>{g.name}</b><small>{room.partName(g.part) || "Is choosing"}</small></span>
          <button aria-label={`Show ${g.name} out`} title="Show out" onclick={() => room.out(g.id)}><X /></button>
        </li>
      {/each}
    </ul>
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
  ul { display: flex; flex-direction: column; }
  li { display: flex; align-items: center; gap: 10px; min-height: 44px; border-top: 1px solid var(--line); }
  li span { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.3; }
  li b, li small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  li button { width: 32px; height: 32px; padding: 0; }
  li i { border-radius: 0; width: 10px; height: 26px; background: var(--edge); }
  li i.hit { animation: hit 0.35s ease-out; }
  @keyframes hit { from { background: var(--accent); } }
  .grid { display: flex; flex-direction: column; gap: 6px; }
  .grid select { height: 34px; padding: 0 24px 0 10px; font: 13px var(--ui); background-color: var(--lift); border: 1px solid var(--edge); }
  @media (max-width: 600px) { .together { top: 45px; left: 0; width: auto; border: 0; } }
</style>
