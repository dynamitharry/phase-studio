<script lang="ts">
  // What is plugged into one socket, and what else could be.
  import { Plug, Unplug, X } from "lucide-svelte";
  import { MIXER, find, kindOf, title, type Cable, type Group, type Patch } from "../patch/graph";
  import { groupAt, plugged, portName, portsOf, unplugged, type Port } from "./ports";
  let { p, g, port, edit, close }: { p: Patch; g: Group; port: Port; edit: (next: Patch) => void; close: () => void } = $props();
  const now = $derived(portsOf(p, g).find((q) => portName(q) === portName(port)) ?? port);
  const other = (c: Cable) => (port.io === "in" ? c.from : c.to);
  const nameOf = (id: string) => {
    const at = groupAt(p, id),
      n = find(p, id);
    return at?.look ? at.name : n ? title(n) : "Gone";
  };
  /** The other machines first, and then what stands by itself in the mixer. */
  const others = $derived.by(() => {
    const cased = (p.groups ?? []).filter((k) => k.look && k.id !== g.id).flatMap((k) => portsOf(p, k).filter((q) => q.io !== port.io).map((q) => ({ name: k.name, port: q }))),
      loose = port.io === "in" && port.kind === "sound" ? p.cables.filter((c) => c.to === MIXER && !groupAt(p, c.from)?.look && kindOf(p, c.from) === "sound").map((c) => ({ name: title(find(p, c.from)!), port: { io: "out", kind: "sound", node: c.from, key: "out", label: "from the mixer", cables: [] } as Port })) : [];
    return [...cased, ...loose].filter((q) => (q.port.kind === port.kind || (port.kind === "control" && q.port.kind !== "notes")) && !now.cables.some((c) => other(c) === q.port.node && (port.io === "in" || c.port === q.port.key)) && plugged(p, port, q.port));
  });
</script>

<div class="plugs" role="dialog" aria-label={port.label}>
  <header><strong>{port.label[0].toUpperCase() + port.label.slice(1)}</strong><button aria-label="Close" onclick={close}><X /></button></header>
  {#each now.cables as c (c.from + c.to + c.port)}
    <button class="row on" onclick={() => edit(unplugged(p, c))}><Unplug /><span><b>{nameOf(other(c))}</b><small>Press to pull it out</small></span></button>
  {/each}
  {#each others as q (portName(q.port))}
    <button class="row" onclick={() => { const next = plugged(p, port, q.port); if (next) edit(next); }}><Plug /><span><b>{q.name}</b><small>{q.port.label}</small></span></button>
  {/each}
  {#if now.mixed}<p>It goes to the mixer.</p>{/if}
  {#if !now.cables.length && !others.length}<p>{port.io === "in" ? "There is nothing in the patch that goes in here yet." : "There is nothing else in the patch that takes it yet."} Put another portable in the patch first.</p>{/if}
</div>

<style>
  .plugs {
    position: absolute;
    right: 16px;
    top: 16px;
    z-index: 5;
    width: 270px;
    max-height: calc(100% - 32px);
    overflow: auto;
    padding: 4px 6px 8px;
    border: 1px solid var(--edge);
    background: var(--panel);
  }
  header {
    display: flex;
    justify-content: space-between;
    height: auto;
    padding: 4px 2px 6px 8px;
    border: 0;
  }
  strong {
    font: 750 16px/1.15 var(--display);
  }
  .row {
    width: 100%;
    justify-content: start;
    gap: 11px;
    padding: 8px;
    text-align: left;
  }
  .row span {
    display: grid;
    min-width: 0;
  }
  .row small {
    color: var(--soft);
  }
  .on {
    color: var(--ink);
    background: var(--rail);
  }
  p {
    padding: 4px 8px 8px;
    line-height: 1.45;
    color: var(--soft);
  }
</style>
