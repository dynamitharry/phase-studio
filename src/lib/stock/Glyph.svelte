<script lang="ts">
  // What a thing looks like in a list.
  import { AudioLines, AudioWaveform, Blocks, Box, Clapperboard, Cog, FlaskConical, FolderOpen, Image, Rotate3d, LayoutDashboard, Orbit, Split } from "lucide-svelte";
  import Mini from "../portable/Mini.svelte";
  import type { Look } from "../portable/look";
  import type { Kind } from "./kinds";
  import Drawn from "./Drawn.svelte";
  import type { Drawing } from "./seek";
  let { kind, shot, look, drawing, large = false }: { kind: Kind; shot?: string; look?: Look; /** Made from what it does, where there is no picture. */ drawing?: Drawing; large?: boolean } = $props();
  const icons = { project: FolderOpen, instrument: AudioWaveform, preset: Blocks, sound: AudioLines, shader: FlaskConical, world: Orbit, logic: Split, machine: Rotate3d, mechanism: Cog, panel: LayoutDashboard, picture: Image, film: Clapperboard, model: Box, portable: Blocks };
  const Icon = $derived(icons[kind]);
</script>

<span class={["glyph", { large }]}>
  {#if shot}<img src={shot} alt="" draggable="false" />{:else if look}<Mini {look} />{:else if drawing}<Drawn of={drawing} />{:else}<Icon />{/if}
</span>

<style>
  .glyph {
    display: grid;
    place-items: center;
    flex: none;
    width: 62px;
    height: 40px;
    overflow: hidden;
    background: var(--bg);
    color: var(--soft);
  }
  .large {
    width: 100%;
    height: auto;
    aspect-ratio: 16 / 10;
    --mini: 100%;
  }
  .large > :global(svg.lucide) {
    width: 34px;
    height: 34px;
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
  }
</style>
