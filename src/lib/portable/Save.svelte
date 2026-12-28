<script lang="ts">
  // Everything that takes the instrument somewhere, in one place, and what each of
  // them changes. And a trial of whether it stands on its own first.
  import { onMount } from "svelte";
  import { ArrowDownToLine, BookmarkPlus, Check, CircleAlert, Download, Info, LayoutDashboard, PackageOpen, Play, RefreshCw, Send, ShieldCheck, Square, X } from "lucide-svelte";
  import { clock } from "../playback.svelte";
  import { scope } from "../patch/sound/preview";
  import { needsOf } from "../stock/needs";
  import { notesOf, restoreStock, type Notes } from "../stock/stock.svelte";
  import type { Group, Patch } from "../patch/graph";
  import { audition } from "./audition.svelte";
  import { examined, type Finding } from "./check";
  import { groupOf, lacking, pedal, type Portable } from "./portable";
  import type { Test } from "./signal";
  let { it, inPatch, state: kept, lib, copies = 0, around, close, keep, file, put, toPanel, inside, send, go, expose, notice }: {
    it: Portable;
    inPatch: boolean;
    state: "same" | "changed" | "none" | "phase";
    /** The one in the library that this is a copy of. */
    lib?: Portable;
    copies?: number;
    around?: { p: Patch; g: Group };
    /** How the last thing went. */
    notice?: string;
    close: () => void;
    keep: (anew: boolean) => void;
    file: () => void;
    put: () => void;
    toPanel: () => void;
    inside: () => void;
    /** Absent where there is no way to send it from. */
    send?: () => void;
    go: (to: NonNullable<Finding["go"]>) => void;
    expose: (to: NonNullable<Finding["outside"]>) => void;
  } = $props();
  let found = $state.raw<Finding[]>(),
    testing = $state(false),
    fresh = $state.raw<Portable>(),
    notes = $state.raw<Notes>(),
    box: HTMLElement;
  const ear = scope(),
    listen = audition(() => fresh);
  let run = 0;
  onMount(() => {
    const was = document.activeElement as HTMLElement | null;
    box.focus({ preventScroll: true });
    ear.on([]);
    void restoreStock().then(() => lib && (notes = notesOf("portable/" + lib.id)), () => {});
    return () => (run++, listen.end(), ear.off(), was?.focus?.({ preventScroll: true }));
  });
  const effect = $derived(pedal(it.patch, groupOf(it.patch)));
  /** A new one from a file, and nothing else. Read first and then listened to. */
  async function test() {
    listen.end();
    const mine = ++run;
    testing = true;
    let needs = { missing: [] as string[], along: [] as string[], requests: [] as string[], unsupported: [] as string[] };
    await restoreStock().catch(() => {});
    if (mine !== run) return;
    try {
      const n = needsOf("portable", it, it.name),
        plain = (name: string) => name.replace(/^own_/, "").replaceAll("_", " ");
      needs = { missing: n.files.filter((f) => f.missing).map((f) => plain(f.name)), along: n.files.filter((f) => !f.missing).map((f) => plain(f.name)), requests: n.requests, unsupported: n.unsupported };
    } catch {
      needs.missing = lacking(it);
    }
    const r = examined(it, needs, around);
    found = r.found;
    fresh = r.opened;
    if (!fresh || clock.status === "Paused") {
      testing = false;
      if (fresh) found = [...found, { level: "know", text: "The song is paused, and the sound with it. Press Play or Stop above, and test again to hear it." }];
      return;
    }
    if (listen.test === "none") listen.test = "pluck";
    listen.start();
    let most = 0;
    for (const end = performance.now() + 2600; performance.now() < end; ) {
      await new Promise((ok) => setTimeout(ok, 50));
      if (mine !== run) return;
      most = Math.max(most, ear.read().loud);
      if (most > 0.004 && performance.now() > end - 1200) break;
    }
    testing = false;
    found = [...found, most > 0.0015 ? { level: "fine", text: `It was heard, by itself${effect ? " with the test sound going through it" : ""}.` } : { level: "wrong", text: "Nothing was heard from it. Look at its levels, and at what each module goes into.", go: { view: "build", label: "Show it in Build" } }];
  }
  const wrongs = $derived(found?.filter((f) => f.level === "wrong").length ?? 0);
  function keys(e: KeyboardEvent) {
    if (e.key === "Escape" && !document.querySelector("dialog[open]")) (e.preventDefault(), e.stopImmediatePropagation(), close());
  }
  const says = $derived(
    kept === "same" ? "The one in your library is just like this one."
    : kept === "changed" ? `The one in your library is as it was. What you have changed is only here${inPatch ? ", in this patch" : ", as a draft in this browser"}.`
    : kept === "phase" ? "It came with Phase. Save it, and you get a copy of your own."
    : inPatch ? "It is in this patch and nowhere else." : "It is a draft in this browser. It is found again if the page goes away, but it is in no library and no patch.",
  );
  const sounds: [Test, string][] = [["pluck", "Plucks"], ["drums", "Drums"]];
</script>

<svelte:window onkeydowncapture={keys} />
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="shade" onclick={close}></div>
<div class="sharing" role="dialog" aria-label="Save and share" tabindex="-1" bind:this={box}>
  <header><h2>Save &amp; Share</h2><button aria-label="Close" onclick={close}><X /></button></header>
  <p class="state">{says}</p>
  {#if notice}<p class="went" role="status">{notice}</p>{/if}

  <section>
    <h3><ShieldCheck />Test standalone</h3>
    <p>Opens a new one as somebody else would get it, with nothing from this patch, and listens to it.</p>
    <div class="acts">
      <button class="bordered" disabled={testing} onclick={test}><Play />{testing ? "Testing" : found ? "Test again" : "Test standalone"}</button>
      {#if listen.on}<button class="bordered" onclick={() => listen.stop()}><Square />Stop the sound</button>{:else if fresh && !testing}<button class="bordered" onclick={() => listen.start()}><Play />Listen again</button>{/if}
      {#if effect && fresh}<div class="seg" role="group" aria-label="Test sound">{#each sounds as [k, name] (k)}<button aria-pressed={listen.test === k} onclick={() => (listen.test = k)}>{name}</button>{/each}</div>{/if}
    </div>
    {#if found}
      <ul class="found" role="status" aria-label="What was found">
        {#each found as f}
          <li class={f.level}>
            {#if f.level === "wrong"}<CircleAlert />{:else if f.level === "know"}<Info />{:else}<Check />{/if}
            <span><em>{f.level === "wrong" ? "To mend: " : f.level === "know" ? "Good to know: " : "Fine: "}</em>{f.text}
              {#if f.go || f.outside}<span class="acts">{#if f.go}<button class="bordered" onclick={() => go(f.go!)}>{f.go.label}</button>{/if}{#if f.outside}<button class="bordered" onclick={() => (expose(f.outside!), (found = undefined))}>Give it a socket</button>{/if}</span>{/if}
            </span>
          </li>
        {/each}
      </ul>
      {#if !testing}<p class="sum"><b>{wrongs ? `${wrongs} ${wrongs > 1 ? "things" : "thing"} to mend.` : "It stands on its own."}</b></p>{/if}
    {/if}
  </section>

  <section>
    <h3><BookmarkPlus />Your library</h3>
    {#if lib && kept !== "phase"}
      <button class={["big", { strong: kept === "changed" }]} disabled={kept === "same"} onclick={() => keep(false)}><RefreshCw /><span><b>Update the library</b><small>{lib.name} in the library becomes like this. {copies ? `The copies in ${copies} other ${copies > 1 ? "projects" : "project"} stay as they are.` : "Copies in other patches stay as they are."}</small></span></button>
      <button class="big" onclick={() => keep(true)}><BookmarkPlus /><span><b>Save as new</b><small>One more beside {lib.name}. The one that is there is left alone.</small></span></button>
    {:else}<button class="big strong" onclick={() => keep(false)}><BookmarkPlus /><span><b>Save to library</b><small>On the shelf in every patch in this browser. It stays on this computer.</small></span></button>{/if}
    {#if notes?.origin}<p>Made from {notes.origin.name}{notes.origin.by ? " by " + notes.origin.by : ""}{notes.origin.licence ? ", " + notes.origin.licence : ""}. That goes along with it.</p>{/if}
  </section>

  <section>
    <h3><LayoutDashboard />Use it</h3>
    {#if inPatch}
      <button class="big" onclick={toPanel}><LayoutDashboard /><span><b>To the panel</b><small>Play it there, and in Player. The panel shows this one, not a copy.</small></span></button>
      <button class="big" onclick={inside}><PackageOpen /><span><b>Look inside</b><small>Its modules in Patch, to draw on and to cable freely.</small></span></button>
    {:else}<button class="big" onclick={put}><ArrowDownToLine /><span><b>Add to patch</b><small>A copy goes into the patch that is open, and into its mixer.</small></span></button>{/if}
  </section>

  <section>
    <h3><Send />Hand it on</h3>
    <button class="big" onclick={file}><Download /><span><b>Save a file</b><small>A small file with the instrument in it, for any browser. Sounds of your own do not go along.</small></span></button>
    {#if send}
      <button class="big" disabled={kept !== "same"} onclick={send}><Send /><span><b>Package or Exchange</b><small>{kept === "same" ? "With its sounds, who made it and what others may do with it. Nothing is sent before you have seen it all and said yes." : "It sends the one in your library. Save it there first."}</small></span></button>
    {/if}
    <p>The test sound, your drafts and the rest of the patch never go along.</p>
  </section>
</div>

<style>
  .shade { position: absolute; inset: 0; z-index: 40; background: #0009; }
  .sharing { position: absolute; inset: 0 0 0 auto; z-index: 41; width: min(460px, 100%); overflow: auto; overscroll-behavior: contain; padding: 0 18px 40px; background: var(--panel); border-left: 1px solid var(--edge); outline: none; }
  header { position: sticky; top: 0; z-index: 1; justify-content: space-between; height: 54px; margin: 0 -18px; padding: 0 8px 0 18px; }
  header button { min-width: 44px; min-height: 44px; }
  h2 { margin: 0; font: 750 20px/1.1 var(--display); color: var(--ink); }
  h3 { display: flex; align-items: center; gap: 9px; margin: 0; font: 750 16px/1.2 var(--display); color: var(--ink); }
  section { display: grid; gap: 8px; padding: 18px 0 6px; }
  p { margin: 0; line-height: 1.5; color: var(--soft); }
  .went { margin: 10px 0 0; padding: 9px 12px; border: 1px solid var(--accent); color: var(--ink); }
  .state { padding: 14px 0 0; color: var(--ink); }
  .acts { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 3px; }
  .bordered { min-height: 42px; border: 1px solid var(--edge); }
  .seg { display: flex; border: 1px solid var(--edge); }
  .seg button { min-height: 40px; }
  .seg button[aria-pressed="true"] { color: var(--bg); background: var(--ink); }
  .big { display: flex; justify-content: start; gap: 14px; width: 100%; min-height: 58px; padding: 10px 14px; text-align: left; white-space: normal; border: 1px solid var(--edge); }
  .big span { display: grid; gap: 3px; }
  .big b { font: 700 15px/1.1 var(--display); color: var(--ink); }
  .big small { line-height: 1.4; color: var(--soft); }
  .strong { border-color: var(--accent); box-shadow: inset 4px 0 0 var(--accent); }
  .found { display: grid; gap: 1px; margin: 4px 0 0; padding: 0; list-style: none; }
  .found li { display: flex; gap: 11px; padding: 10px 2px; line-height: 1.45; border-top: 1px solid var(--line); color: var(--soft); }
  .found li > :global(svg) { flex: none; margin-top: 2px; }
  .found em { font-style: normal; font-weight: 650; color: var(--ink); }
  .found .wrong > :global(svg) { color: var(--bad); }
  .found .know > :global(svg) { color: var(--warn); }
  .found .fine > :global(svg) { color: var(--good); }
  .sum b { color: var(--ink); }
</style>
