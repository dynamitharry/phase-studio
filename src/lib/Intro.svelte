<script lang="ts">
  // The first minute: one press, then music and pictures, then three ways in.
  import { onMount } from "svelte";
  let {
    ready,
    playing,
    begin,
    enter,
    lead,
    hum,
    others = "",
  }: {
    ready: boolean;
    playing: boolean;
    begin: () => void;
    /** Leave for a workspace, or stay where the music is. */
    enter: (view?: string) => void;
    /** Be shown how. */
    lead: (path: "play" | "build") => void;
    /** Sing, and hear what becomes of it. */
    hum: () => void;
    /** Where there is an Exchange to look at, if there is one. */
    others?: string;
  } = $props();
  let begun = $state(false),
    doors = $state(false),
    timer: ReturnType<typeof setTimeout>;
  function start() {
    if (begun || !ready) return;
    begun = true;
    begin();
    timer = setTimeout(() => (doors = true), 14000);
  }
  let mark: HTMLButtonElement;
  onMount(() => {
    mark.focus({ preventScroll: true });
    return () => clearTimeout(timer);
  });
</script>

<div class={["intro", { begun, playing }]}>
  <div class="cover" role="dialog" aria-label="Welcome to Phase" inert={begun}>
    <button class="mark" bind:this={mark} aria-label="Begin" aria-disabled={!ready} onclick={start}>
      <svg viewBox="0 0 28 20" aria-hidden="true">
        <path class="over" d="M5 9.6a9 9 0 0 1 18 0z" />
        <path class="under" d="M5 10.4a9 9 0 0 0 18 0z" />
      </svg>
    </button>
    <h1>Phase</h1>
    <p>Music you can watch, take apart and play.</p>
    <p class="cue">{ready ? "Press the mark. Sound on." : "Tuning up…"}</p>
    <button class="skip" onclick={() => enter()}>Skip to the studio</button>
  </div>
  {#if doors}
    <div class="doors" role="group" aria-label="Where to go next">
      <p>All of this is a handful of small machines, writing code as they play.</p>
      <button class="first" onclick={() => lead("play")}>Play a machine</button>
      <button onclick={hum}>Hum a tune</button>
      <button onclick={() => enter("Patch")}>Turn the knobs</button>
      <button onclick={() => enter("Code")}>Read the code</button>
      {#if others}<a href={others}>Hear what others have made</a>{/if}
      <button onclick={() => enter("Stay")}>Keep watching</button>
    </div>
  {/if}
</div>

<style>
  .intro {
    position: fixed;
    inset: 0;
    z-index: 40;
    pointer-events: none;
  }
  .cover {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: var(--bg);
    pointer-events: auto;
    transition:
      opacity 2.6s 0.5s,
      visibility 0s 3.1s;
  }
  .begun .cover {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }
  .mark {
    padding: 0;
    width: min(52vh, 460px, 80vw);
    border-radius: 0;
    cursor: pointer;
  }
  /* The halves come closer. That shows the focus better than a frame. */
  .mark:focus-visible:focus-visible {
    outline: none;
  }
  .mark:hover:hover {
    background: none;
  }
  svg {
    width: 100%;
    height: auto;
    overflow: visible;
  }
  path {
    fill: var(--accent);
    transition: transform 1.1s cubic-bezier(0.3, 0, 0.1, 1);
  }
  .over {
    transform: translateX(-4px);
    animation: sway 7s ease-in-out infinite alternate;
  }
  .under {
    transform: translateX(4px);
    animation: sway 7s ease-in-out infinite alternate-reverse;
  }
  @keyframes sway {
    from {
      translate: -0.5px 0;
    }
    to {
      translate: 0.5px 0;
    }
  }
  .mark:is(:hover, :focus-visible) .over {
    transform: translateX(-2.6px);
  }
  .mark:is(:hover, :focus-visible) .under {
    transform: translateX(2.6px);
  }
  .begun .mark .over,
  .begun .mark .under {
    transform: none;
    animation: none;
  }
  h1 {
    margin-top: 5vh;
    font: 850 clamp(48px, 10vh, 96px)/1 var(--display);
    font-stretch: 150%;
  }
  p {
    font: 15px/1.5 var(--ui);
    color: var(--ink);
    margin-top: 14px;
  }
  .cue {
    color: var(--sub);
    font-size: 14px;
    margin-top: 6px;
  }
  .begun :is(h1, p, .skip) {
    transition: opacity 0.6s;
  }
  .begun .cover :is(h1, p, .skip) {
    opacity: 0;
  }
  .skip {
    position: absolute;
    bottom: calc(24px + env(safe-area-inset-bottom, 0px));
    padding: 12px 16px;
    color: var(--sub);
    font: 13px var(--ui);
  }
  .doors {
    position: absolute;
    left: 50%;
    bottom: calc(5vh + env(safe-area-inset-bottom, 0px));
    transform: translateX(-50%);
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    width: min(560px, 92vw);
    padding: 18px 20px 20px;
    pointer-events: auto;
    background: var(--panel);
    animation: rise 1.4s both;
  }
  .doors p {
    flex-basis: 100%;
    margin: 0 0 10px;
    text-align: center;
    font-size: 14px;
  }
  .doors :is(button, a) {
    color: inherit;
    text-decoration: none;
    padding: 11px 16px;
    border: 1px solid var(--edge);
    font: 13px var(--ui);
  }
  .doors .first {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--bg);
  }
  @keyframes rise {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    path,
    .over,
    .under {
      animation: none;
      transition: none;
    }
  }
</style>
