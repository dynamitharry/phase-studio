<script lang="ts">
  // What is being swapped, for what, and what that would mean. It stays in sight for
  // as long as a module is chosen, whatever the list under it shows.
  import { ArrowLeftRight, ChevronLeft, ChevronRight, X } from "lucide-svelte";
  import type { Swapper } from "../patch/swapper.svelte";
  import { clock } from "../playback.svelte";
  let { swap, joins, step, apply }: { swap: Swapper; /** The beat where it comes in, if it waits for one. */ joins?: number; step: (by: number) => void; apply: () => void } = $props();
  const open = $derived(swap.open.map((l) => l.id)),
    now = $derived(
      !swap.candidate ? `Choose ${swap.wants || "something"} in the list. Nothing in your patch changes until you press Apply.`
      : swap.state === "wrong" ? swap.why
      : swap.comparing ? `This is ${swap.original}, as it was.`
      : swap.state === "loading" ? (joins !== undefined && clock.status === "Playing" ? `Ready. It comes in at the next ${swap.step === "bar" ? "bar" : "beat"}.` : "Fetching it. The original goes on until it is here.")
      : swap.open.length ? "Something in the patch has nowhere to go. Choose below, or cancel."
      : clock.status === "Playing" ? `This is ${swap.candidate.name}, in the patch as it is.` : `${swap.candidate.name} is in its place. Press Play to hear it.`,
    );
</script>

<section class="swap" aria-label={"Swap " + swap.name}>
  <div class="whose"><ArrowLeftRight /><b>{swap.name}</b><span class="grow"></span><button title="Leave everything as it was" aria-label="Close the swap" onclick={() => swap.cancel()}><X /></button></div>
  <div class="pair">
    <span class={{ on: !swap.candidate || swap.comparing || swap.state !== "in" }}><small>Original</small><b>{swap.original}</b></span>
    <button aria-label="Previous one" title="Previous one" onclick={() => step(-1)}><ChevronLeft /></button>
    <span class={{ on: !!swap.candidate && !swap.comparing && swap.state === "in" }}><small>Instead</small><b>{swap.candidate?.name ?? "Nothing yet"}</b></span>
    <button aria-label="Next one" title="Next one" onclick={() => step(1)}><ChevronRight /></button>
  </div>
  <p role="status" class={{ warn: swap.state === "wrong" }} data-state={swap.state || "none"}>{now}</p>
  {#if swap.followed && swap.candidate}<p>The patch was changed meanwhile, and what you hear follows it.</p>{/if}
  {#if swap.losses.length}
    <ul class="losses" aria-label="What has nowhere to go">
      {#each swap.losses as l (l.id)}
        {const to = $derived(swap.repairs()[l.id])}
        <li class={{ open: open.includes(l.id) }}><b>{l.says}</b><span>{l.why}</span>
          {#if l.rests}<label><input type="checkbox" checked={to !== undefined} onchange={(e) => swap.repair(l.id, e.currentTarget.checked ? "" : undefined)} />I know, go on without it</label>
          {:else}<select aria-label={`Where ${l.says} goes`} value={to ?? "?"} onchange={(e) => swap.repair(l.id, e.currentTarget.value === "?" ? undefined : e.currentTarget.value)}><option value="?">Choose…</option>{#each l.choices as c}<option value={c.to}>{c.label}</option>{/each}<option value="">Leave it out</option></select>{/if}
        </li>
      {/each}
    </ul>
  {/if}
  {#each swap.notes as n}<p>{n}</p>{/each}
  <div class="ends">
    <button aria-pressed={swap.comparing} disabled={!swap.candidate || swap.state === "wrong" || (!swap.comparing && swap.state !== "in")} title="Hear the original for a moment" onclick={() => swap.compare()}>Compare</button>
    <span class="grow"></span>
    <button onclick={() => swap.cancel()}>Cancel</button>
    <button class="go" disabled={!swap.ready} onclick={apply}>Apply</button>
  </div>
</section>

<style>
  .swap {
    display: grid;
    gap: 9px;
    flex: none;
    max-height: 56%;
    overflow: auto;
    padding: 12px 14px;
    line-height: 1.5;
    color: var(--soft);
    background: var(--lift);
    border-bottom: 2px solid var(--ink);
  }
  .whose,
  .pair,
  .ends {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .whose b {
    font: 800 18px/1.1 var(--display);
    color: var(--ink);
  }
  .grow {
    flex: 1;
  }
  .pair {
    gap: 4px;
  }
  .pair span {
    display: grid;
    flex: 1;
    min-width: 0;
    padding: 8px 10px;
    border: 1px solid var(--line);
  }
  .pair .on {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  .pair b {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font: 700 14px/1.3 var(--display);
    color: var(--ink);
  }
  /* The iPad has its keyboard up, and there is only room for what is going on and a way out. */
  :global(.stock.seeking) .whose,
  :global(.stock.seeking) .pair {
    display: none;
  }
  small {
    font: 11px/1.3 var(--ui);
    color: var(--sub);
  }
  button {
    min-width: 40px;
    min-height: 40px;
  }
  /* With a keyboard on the screen there is little room, and these stay in sight. */
  .ends {
    position: sticky;
    bottom: -12px;
    margin-bottom: -12px;
    padding: 6px 0 12px;
    background: var(--lift);
  }
  .ends button {
    padding: 0 14px;
    border: 1px solid var(--edge);
    font-weight: 600;
  }
  .ends [aria-pressed="true"] {
    border-color: var(--accent);
    background: var(--on);
    color: var(--ink);
  }
  .ends .go:not(:disabled) {
    color: #050506;
    background: var(--accent);
    border-color: var(--accent);
  }
  button:disabled {
    opacity: 0.4;
  }
  .warn {
    color: var(--warn);
  }
  .losses {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .losses li {
    display: grid;
    gap: 5px;
    padding: 8px 10px;
    border: 1px solid var(--line);
  }
  .losses .open {
    border: 1px dashed var(--warn);
  }
  .losses b {
    color: var(--ink);
  }
  select {
    min-height: 38px;
    padding: 0 8px;
    color: var(--ink);
    background: var(--bg);
    border: 1px solid var(--edge);
    font: 13px var(--ui);
  }
  label {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 34px;
    color: var(--ink);
  }
</style>
