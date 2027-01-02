<script lang="ts">
  // Where somebody chooses what there is to conduct with: what it is called, what it changes in plain
  // words, how far it may go and where its home is.
  import { Plus, Redo2, Trash2, Undo2, X } from "lucide-svelte";
  import { MOST_STEERS, newSteer, reaches, type Conduct, type Reach, type Steer } from "./conduct";
  let { conduct, set, begin, end, undo, redo, undoable, redoable, close, targets, connect }: { conduct: Conduct; set: (c: Conduct) => void; begin: () => void; end: () => void; undo: () => void; redo: () => void; undoable: boolean; redoable: boolean; close: () => void; /** Where each of them leads, in words. */ targets: Record<string, string[]>; connect: (exit: string) => void } = $props();
  const change = (id: string, more: Partial<Steer>) => set({ ...conduct, steers: conduct.steers.map((s) => { if (s.id !== id) return s; const n = { ...s, ...more }; if (n.low > n.high) "low" in more ? (n.high = n.low) : (n.low = n.high); n.home = Math.max(n.low, Math.min(n.high, n.home)); return n; }) });
  const once = (f: () => void) => (begin(), f(), end());
  const pc = (v: number) => Math.round(v * 100) + " %";
</script>

<svelte:window onkeydown={(e) => { if (e.key === "Escape" && !(e.target as Element).matches("input, select, textarea") && !document.querySelector("dialog[open]")) close(); }} />
{#snippet slide(name: string, s: Steer, key: "low" | "high" | "home" | "smooth", max: number, says: (v: number) => string)}
  <label class="row"><span>{name}</span><input type="range" aria-label={`${s.name}: ${name}`} min="0" {max} step="0.01" value={s[key]} onpointerdown={begin} onpointerup={end} onfocus={begin} onblur={end} oninput={(e) => change(s.id, { [key]: +e.currentTarget.value })} /><output>{says(s[key])}</output></label>
{/snippet}
<section class="lab" aria-label="Conduct: choose controls">
  <header><h2>Conduct</h2><p>What the one who leads can move while everybody plays. Where they put it is not saved, unless they ask for it.</p>
    <button aria-label="Undo" disabled={!undoable} onclick={undo}><Undo2 /></button><button aria-label="Redo" disabled={!redoable} onclick={redo}><Redo2 /></button><button aria-label="Close" onclick={close}><X /></button></header>
  <ul>
    {#each conduct.steers as s (s.id)}
      <li>
        <div class="top"><input aria-label="What it is called" maxlength="24" value={s.name} onfocus={begin} onblur={end} oninput={(e) => change(s.id, { name: e.currentTarget.value })} /><button aria-label={`Take ${s.name} away`} onclick={() => once(() => set({ ...conduct, steers: conduct.steers.filter((k) => k !== s) }))}><Trash2 /></button></div>
        <input aria-label={`What ${s.name} changes`} maxlength="80" placeholder="What it changes, in plain words" value={s.says} onfocus={begin} onblur={end} oninput={(e) => change(s.id, { says: e.currentTarget.value })} />
        <label class="row"><span>Moves</span><select value={s.reach} onchange={(e) => once(() => change(s.id, { reach: e.currentTarget.value as Reach }))}>{#each Object.entries(reaches) as [k, t] (k)}<option value={k}>{t.title}</option>{/each}</select></label>
        {#if targets[s.id]}<small>Leads to {targets[s.id].join(", ")}</small>{:else if !s.reach}<small class="why">Leads nowhere yet, so it is not shown on the stage.</small>{/if}
        {#if !s.reach}<button onclick={() => connect(s.id)}>{targets[s.id] ? "Show in the patch" : "Connect it in the patch"}</button>{/if}
        {@render slide("From", s, "low", 1, pc)}{@render slide("To", s, "high", 1, pc)}{@render slide("Home", s, "home", 1, pc)}{@render slide("Follows in", s, "smooth", 4, (v) => v.toFixed(2) + " s")}
      </li>
    {/each}
    <li class="more"><button disabled={conduct.steers.length >= MOST_STEERS} onclick={() => once(() => set({ ...conduct, steers: [...conduct.steers, newSteer(conduct)] }))}><Plus />One more control</button></li>
  </ul>
</section>

<style>
  .lab { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; background: var(--bg); color: var(--ink); font: 13px/1.45 var(--ui); overflow-y: auto; }
  header { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-bottom: 1px solid var(--line); }
  h2 { margin: 0 8px 0 0; font: 800 20px var(--display); }
  header p { flex: 1; margin: 0; color: var(--sub); }
  ul { margin: 0; padding: 18px 14px; list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr)); gap: 26px; align-items: start; }
  li { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  .top { display: flex; gap: 6px; }
  .top input { flex: 1; font: 750 17px var(--display); }
  input:not([type]), select { min-width: 0; height: 36px; padding: 0 9px; font: 13px var(--ui); color: var(--ink); background: var(--bg); border: 1px solid var(--edge); border-radius: 0; }
  .row { display: grid; grid-template-columns: 74px minmax(0, 1fr) auto; align-items: center; gap: 8px; min-height: 32px; }
  .row select { grid-column: 2 / -1; }
  .row input { width: 100%; min-width: 0; height: 24px; background: linear-gradient(var(--edge), var(--edge)) center / 100% 2px no-repeat; }
  output { min-width: 48px; text-align: right; font: 12px var(--mono); }
  small { color: var(--sub); }
  button { height: 36px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 0 10px; border: 1px solid var(--edge); }
  button:disabled { opacity: 0.4; }
  .lab :global(svg.lucide) { width: 16px; height: 16px; }
</style>
