<script lang="ts" module>
  export type Path = "play" | "build" | "share";
</script>

<script lang="ts">
  // Three short ways in: play, build and share. Each step points at one thing and waits until it
  // has been done, however that was. Nothing is locked, and it can be closed at any time.
  import { onMount } from "svelte";
  import { X } from "lucide-svelte";
  import type { Project } from "./projects";
  let { path, p, playing, recording, go, close }: { path: Path; p: Project; playing: boolean; recording: boolean; /** Begin another one. */ go: (path: Path) => void; close: () => void } = $props();
  type Step = { say: string; more?: string; at: string; done: (was: Was) => boolean };
  type Was = { playing: boolean; recording: boolean; nodes: number; cables: number; values: string; touched: string };
  const one = (q: string) => [...document.querySelectorAll<HTMLElement>(q)].find((e) => e.checkVisibility() && e.getBoundingClientRect().width);
  let touched = "",
    saved = false;
  const now = (): Was => ({ playing, recording, nodes: p.patch?.nodes.length ?? 0, cables: p.patch?.cables.length ?? 0, values: JSON.stringify(p.patch?.nodes.map((n) => n.values) ?? []), touched });
  const paths: Record<Path, { name: string; end: string; steps: Step[] }> = {
    play: {
      name: "Play",
      end: "That was a take. It has the sound and every note you played, and lies under Takes.",
      steps: [
        { say: "Three machines. Play a few keys on one of them", more: "With a finger, the mouse, or the letters on your keyboard.", at: ".machine .key", done: () => touched === "key" },
        { say: "Press Play, and they play together", at: 'button[title="Play"]', done: () => playing },
        { say: "Press REC, and play along", at: ".rec", done: () => recording },
        { say: "Press it again when you are done", at: ".rec", done: (was) => was.recording && !recording },
      ],
    },
    build: {
      name: "Build",
      end: "That is all there is to it: modules, and cables between them. Each patch example is built like this, and can be taken apart.",
      steps: [
        { say: "Press Play, to hear what is there", more: "A row of steps plays a synth, and the synth goes to the mixer.", at: 'button[title="Play"]', done: () => playing },
        { say: "Turn something on the synth", more: "Drag up or down.", at: ".module.synth", done: (was) => now().values !== was.values },
        { say: "Add a module", more: "Press Add, or A on the keyboard. An echo or a drum is a good one to begin with.", at: "main button.add", done: (was) => now().nodes > was.nodes },
        { say: "Pull a cable from a dot on its side to another module", more: "Only the dots that fit light up. If it was connected by itself, move it somewhere else.", at: "[data-port^=out]", done: (was) => now().cables !== was.cables || touched === "port" },
      ],
    },
    share: {
      name: "Share",
      end: "Whoever gets the file drops it on Phase. They can play it, change it and take it apart, and it still says who made it.",
      steps: [
        { say: "Open the library", more: "Everything you have made is kept there.", at: 'button[title="Library"]', done: () => !!one(".stock") },
        { say: "Choose what you want to send", at: ".stock .rows .row", done: () => !!one(".stock .card, .paper") },
        { say: "Press Make a package", at: ".stock .card button", done: () => !!one(".paper") },
        { say: "Say who made it, make the file and save it", at: ".paper .go", done: () => saved },
      ],
    },
  };
  const all = $derived(paths[path]);
  let at = $state(0),
    ring = $state<{ x: number; y: number; w: number; h: number }>(),
    was: Was;
  const step = $derived(all.steps[at] as Step | undefined);
  // "Make a package" is one button of several, so it is found by what it says.
  const target = (s: Step) => (s.at === ".stock .card button" ? [...document.querySelectorAll<HTMLElement>(s.at)].find((b) => /Make a package/.test(b.textContent ?? "")) : one(s.at));
  function next() {
    at++;
    touched = "";
    was = now();
  }
  onMount(() => {
    was = now();
    const feel = (e: Event) => {
      const on = e.target as Element | null;
      if (on?.closest?.(".machine .body")) touched = "key";
      if (on?.closest?.("[data-port]")) touched = "port";
      if (on?.closest?.(".paper a.go")) saved = true;
    };
    const typed = (e: KeyboardEvent) => {
      if (one(".machine") && /^[a-l]$/.test(e.key) && !e.metaKey && !e.ctrlKey) touched = "key";
    };
    window.addEventListener("pointerdown", feel, true);
    window.addEventListener("click", feel, true);
    window.addEventListener("keydown", typed, true);
    const timer = setInterval(() => {
      if (step?.done(was)) next();
      const e = step && target(step),
        r = e?.getBoundingClientRect();
      ring = r && r.width ? { x: r.left - 5, y: r.top - 5, w: r.width + 10, h: r.height + 10 } : undefined;
    }, 150);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pointerdown", feel, true);
      window.removeEventListener("click", feel, true);
      window.removeEventListener("keydown", typed, true);
    };
  });
  /** Not over what it points at. */
  const high = $derived(!!ring && ring.y + ring.h > innerHeight - 170);
  const others = $derived((["play", "build", "share"] as const).filter((k) => k !== path));
</script>

{#if ring}<div class="here-ring" style:left={ring.x + "px"} style:top={ring.y + "px"} style:width={ring.w + "px"} style:height={ring.h + "px"}></div>{/if}
<aside class={["path", { high }]} aria-label={`Show me how: ${all.name}`}>
  <div class="bits" aria-hidden="true">{#each all.steps as _, i}<i class={{ on: i < at, now: i === at }}></i>{/each}</div>
  <div class="words" role="status">
    {#if step}<b>{step.say}</b>{#if step.more}<p>{step.more}</p>{/if}
    {:else}<b>Done</b><p>{all.end}</p>{/if}
  </div>
  {#if step}<button onclick={next}>Skip this</button>
  {:else}{#each others as k}<button class="bordered" onclick={() => go(k)}>{paths[k].name}</button>{/each}{/if}
  <button aria-label="Close the guide" title="Close" onclick={close}><X /></button>
</aside>

<style>
  .here-ring {
    position: fixed;
    z-index: 70;
    pointer-events: none;
    border: 2px solid var(--accent);
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 28%, transparent);
    animation: breathe 1.6s ease-in-out infinite alternate;
  }
  @keyframes breathe {
    to {
      box-shadow: 0 0 0 9px color-mix(in srgb, var(--accent) 10%, transparent);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .here-ring {
      animation: none;
    }
  }
  .path {
    position: fixed;
    z-index: 71;
    left: 50%;
    bottom: max(44px, env(safe-area-inset-bottom));
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 10px;
    width: min(620px, calc(100vw - 24px));
    padding: 13px 10px 12px 18px;
    background: var(--ink);
    color: var(--bg);
    box-shadow: 0 18px 60px #000a;
    line-height: 1.45;
  }
  .high {
    top: 12px;
    bottom: auto;
  }
  .words {
    flex: 1;
    min-width: 0;
  }
  b {
    font: 750 17px/1.2 var(--display);
  }
  p {
    margin: 4px 0 0;
    font: 12.5px/1.45 var(--ui);
  }
  .bits {
    position: absolute;
    inset: 0 0 auto;
    display: flex;
    gap: 2px;
  }
  .bits i {
    flex: 1;
    height: 4px;
    border-radius: 0;
    background: color-mix(in srgb, var(--bg) 22%, transparent);
  }
  .bits .on,
  .bits .now {
    background: var(--accent);
  }
  .bits .now {
    opacity: 0.55;
  }
  button {
    flex: none;
    min-height: 40px;
    padding: 0 12px;
    color: var(--bg);
  }
  button:hover:hover {
    color: var(--bg);
    background: color-mix(in srgb, var(--bg) 14%, transparent);
  }
  .bordered {
    border-color: var(--bg);
    background: none;
  }
</style>
