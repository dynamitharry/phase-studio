<script lang="ts">
  // One thing from the library, played behind glass. The frame has no place of its
  // own on the net, so nothing in it can reach what Phase keeps. Taken away, it
  // takes its sound and its pictures with it.
  import { onMount } from "svelte";
  import { page, player } from "./glass";
  import type { Parcel } from "../player/pack";
  let { name, load, shot, whole = false, level = 1, dry }: { /** How loud, 0 to 1. */ level?: number; /** Modules that are let past, to hear it without them. */ dry?: string[]; /** It has a page of its own, and is seen at its own size. */ whole?: boolean; name: string; load: () => Promise<{ parcel: Parcel; files: Record<string, Uint8Array<ArrayBuffer>> }>; /** A small picture of it, once there is something to see. */ shot?: (data: string) => void } = $props();
  let frame = $state<HTMLIFrameElement>()!,
    wrong = $state(""),
    ready = $state(false);
  // Sent when it opens, and again whenever it is turned.
  const say = (what: object) => frame?.contentWindow?.postMessage(what, "*");
  $effect(() => { if (ready) say({ phaseLevel: level }); });
  let was = false;
  $effect(() => {
    if (!ready || !dry || (!dry.length && !was)) return;
    was = true;
    say({ phaseDry: [...dry] });
  });
  onMount(() => {
    let looks: ReturnType<typeof setInterval> | undefined;
    const hear = async (e: MessageEvent) => {
      if (!frame || e.source !== frame.contentWindow) return;
      if (e.data?.phaseGlass === "boot") {
        try {
          const kit = await player();
          frame?.contentWindow?.postMessage({ phaseKit: kit }, "*");
        } catch (e) {
          wrong = String((e as Error).message);
        }
      } else if (e.data?.phasePlayer === "ready") {
        try {
          const made = await load();
          frame?.contentWindow?.postMessage({ phaseParcel: true, ...made }, "*");
          ready = true;
          if (shot) looks = setInterval(() => frame?.contentWindow?.postMessage({ phaseLook: true }, "*"), 4000);
        } catch (e) {
          wrong = String((e as Error)?.message ?? e);
        }
      } else if (typeof e.data?.phaseShot === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{2000,200000}$/.test(e.data.phaseShot)) {
        clearInterval(looks);
        shot?.(e.data.phaseShot);
      }
    };
    window.addEventListener("message", hear);
    return () => {
      window.removeEventListener("message", hear);
      clearInterval(looks);
    };
  });
</script>

<div class={["glass", { whole }]}>
  {#if wrong}<p role="alert">{wrong}</p>{:else}
    <iframe bind:this={frame} title={"Trying " + name} srcdoc={page} sandbox="allow-scripts" allow="autoplay" class={{ ready }}></iframe>
  {/if}
</div>

<style>
  .glass {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 11;
    border: 1px solid var(--edge);
    background: #000;
    overflow: hidden;
  }
  /* The player is made for a screen of its own. Here it is seen from further away. */
  iframe {
    position: absolute;
    left: 0;
    top: 0;
    width: 200%;
    height: 200%;
    border: 0;
    transform: scale(0.5);
    transform-origin: 0 0;
    opacity: 0;
    transition: opacity 0.2s;
  }
  .whole {
    height: 100%;
    aspect-ratio: auto;
    border: 0;
  }
  .whole iframe {
    width: 100%;
    height: 100%;
    transform: none;
  }
  iframe.ready {
    opacity: 1;
  }
  p {
    padding: 14px;
    color: var(--warn);
  }
</style>
