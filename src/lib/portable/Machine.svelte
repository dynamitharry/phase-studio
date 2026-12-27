<script lang="ts">
  // One machine, drawn and played, wherever it stands: in a case that comes with
  // Phase, or in one that somebody has designed.
  import Built from "./Built.svelte";
  import Device from "./Device.svelte";
  import type { MachineProps } from "./machine";
  import { dialsOf } from "./portable";
  let props: MachineProps = $props();
  let inside = $state<{ note: (n: number, force: number) => void }>();
  /** From a keyboard on a cable. */
  export const note = (n: number, force: number) => inside?.note(n, force);
</script>

{#if props.g.look?.case}<Built bind:this={inside} {...props} look={props.g.look.case} />
{:else}<Device bind:this={inside} {...props} dials={props.dials ?? dialsOf(props.p, props.g)} />{/if}
