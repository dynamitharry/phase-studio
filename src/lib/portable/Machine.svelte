<script lang="ts">
  // One machine, drawn and played, wherever it stands: in a case that comes with
  // Phase, or in one that somebody has designed.
  import Built from "./Built.svelte";
  import Device from "./Device.svelte";
  import type { Kept, MachineProps } from "./machine";
  import { dialsOf } from "./portable";
  let props: MachineProps = $props();
  let inside = $state<{ note: (n: number, force: number) => void; pinned: () => boolean; leaves?: () => Kept | undefined }>();
  /** From a keyboard on a cable. */
  export const note = (n: number, force: number) => inside?.note(n, force);
  /** Something sounds that no finger holds. */
  export const pinned = () => !!inside?.pinned();
</script>

{#if props.g.look?.case}<Built bind:this={inside} {...props} look={props.g.look.case} kept={() => inside?.leaves?.()} />
{:else}<Device bind:this={inside} {...props} dials={props.dials ?? dialsOf(props.p, props.g)} />{/if}
