<script lang="ts">
  // The panel as it is played, in the studio and in Player alike.
  import { onMount, type Snippet } from "svelte";
  import type { Project } from "$lib/projects";
  import type { Session } from "$lib/session.svelte";
  import type { Spatial } from "$lib/space/engine";
  import { showing } from "$lib/cinema";
  import Control from "./Control.svelte";
  import { link } from "./link";
  import { TALL, WIDE, upright, type Surface } from "./panel";
  import type { Hands } from "./hands";
  import type { Panelist } from "./runtime.svelte";
  let {
    p,
    surface,
    music,
    desk,
    hands,
    room,
    screen,
    playing = true,
    still = false,
    fold = false,
    over,
  }: {
    p: Project;
    surface: Surface;
    music: Session;
    desk: Panelist;
    hands: Hands;
    room?: Spatial;
    /** Told which canvas the picture belongs on, while there is one here. */
    screen: (el: HTMLCanvasElement | undefined) => void;
    playing?: boolean;
    /** Fewer pictures a second, and nothing that moves by itself. */
    still?: boolean;
    /** Show it as on a phone held upright, though it cannot be played now. */
    fold?: boolean;
    /** What lies over each control while it is laid out. */
    over?: Snippet<[string]>;
  } = $props();
  let wide = $state(1000),
    tall = $state(700);
  /** Held upright there is no room side by side, so the same things stand in rows. */
  const stands = $derived((playing || fold) && wide < 620 && wide < tall);
  const layout = $derived(stands ? upright(surface) : { controls: surface.controls, wide: WIDE, tall: TALL });
  const paints = new Set<(now: number) => void>();
  /** The picture is painted once, behind everything. Every monitor shows the same one. */
  const pictured = $derived(surface.backdrop || surface.controls.some((c) => c.type === "monitor" && (c.show ?? "picture") === "picture"));
  const picture = (el: HTMLCanvasElement) => {
    showing(el);
    screen(el);
    return () => screen(undefined);
  };
  $effect(() => {
    link.faces = surface.controls.flatMap((c) => (c.type === "monitor" && c.show === "module" && c.of ? [c.of] : []));
    return () => void (link.faces = []);
  });
  onMount(() => {
    let frame = 0,
      last = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < (still ? 60 : 14)) return;
      last = now;
      for (const paint of paints) paint(now);
    };
    frame = requestAnimationFrame(loop);
    // Whatever takes the fingers away also lets go of what they held.
    const gone = () => desk.release(),
      hidden = () => document.hidden && gone();
    window.addEventListener("blur", gone);
    window.addEventListener("pagehide", gone);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("blur", gone);
      window.removeEventListener("pagehide", gone);
      document.removeEventListener("visibilitychange", hidden);
      gone();
    };
  });
</script>

<div class={["face", { stands }]} bind:clientWidth={wide} bind:clientHeight={tall} role="group" aria-label="Panel">
  {#if pictured}<canvas class={["behind", { seen: surface.backdrop }]} {@attach picture} aria-hidden="true"></canvas>{/if}
  <div class="controls" style:height={stands ? layout.tall * 36 + "px" : "100%"}>
    {#each layout.controls as c (c.id)}
      <div class="place" style:left={(c.x / layout.wide) * 100 + "%"} style:top={(c.y / layout.tall) * 100 + "%"} style:width={(c.w / layout.wide) * 100 + "%"} style:height={(c.h / layout.tall) * 100 + "%"}>
        <Control {c} {p} {music} {desk} {hands} {room} {paints} quiet={!playing} />
        {@render over?.(c.id)}
      </div>
    {/each}
  </div>
</div>

<style>
  .face {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--bg);
    container-type: size;
  }
  .stands {
    overflow-y: auto;
  }
  .behind {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    /* Painted, for the monitors to show, but not seen itself. */
    opacity: 0;
    pointer-events: none;
  }
  .behind.seen {
    opacity: 1;
  }
  .stands .behind {
    position: sticky;
    display: block;
    top: 0;
    margin-bottom: -100cqh;
  }
  .controls {
    position: relative;
    width: 100%;
  }
  .place {
    position: absolute;
    padding: 4px;
  }
</style>
