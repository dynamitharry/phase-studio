<script lang="ts">
  // What a thing looks like in a list.
  import { AudioLines, AudioWaveform, Blocks, Box, Clapperboard, FlaskConical, FolderOpen, Image, LayoutDashboard, Orbit, Split } from "lucide-svelte";
  import Mini from "../portable/Mini.svelte";
  import type { Look } from "../portable/look";
  import type { Kind } from "./kinds";
  let { kind, shot, look }: { kind: Kind; shot?: string; look?: Look } = $props();
  const icons = { project: FolderOpen, instrument: AudioWaveform, preset: Blocks, sound: AudioLines, shader: FlaskConical, world: Orbit, logic: Split, panel: LayoutDashboard, picture: Image, film: Clapperboard, model: Box, portable: Blocks };
  const Icon = $derived(icons[kind]);
</script>

<span class="glyph">
  {#if shot}<img src={shot} alt="" draggable="false" />{:else if look}<Mini {look} />{:else}<Icon />{/if}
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
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
  }
</style>
