<script lang="ts">
  import { Palette, Check } from "lucide-svelte";
  import { onMount } from "svelte";
  let { open, toggle }: { open: boolean; toggle: () => void } = $props();
  const themes = [
    ["Midnight", "#050506", "#0a0a0c", "#2b2b30", "#a88cff"],
    ["Lagoon", "#041416", "#092124", "#234447", "#54e2c2"],
    ["Ember", "#180f0d", "#241815", "#49322b", "#ffb175"],
    ["Glacier", "#071121", "#101e34", "#2a415f", "#84cbff"],
    ["Graphite", "#101010", "#191919", "#393939", "#efefef"],
    ["Terminal", "#030403", "#080a08", "#2b302a", "#b6ff58"],
    ["Phosphor", "#060906", "#0d120d", "#28372a", "#92b878"],
    ["Amber", "#0d0904", "#151009", "#382d1c", "#d6a461"],
    ["Carbon", "#080808", "#101010", "#313131", "#b8b8b8"],
    ["Ice", "#060b0e", "#0c1317", "#273940", "#87b5c9"],
    ["Oxide", "#100706", "#170e0d", "#402624", "#c97970"],
    ["Ultraviolet", "#09070e", "#100d19", "#322841", "#a18bc4"],
  ];
  let crt = $state(false);
  function setCRT(value: boolean) {
    crt = value;
    document.documentElement.toggleAttribute("data-crt", crt);
    try {
      localStorage.setItem("phase-crt", String(crt));
    } catch {}
  }
  let current = $state("Midnight");
  function paint(theme: string[]) {
    const [name, bg, panel, line, accent] = theme;
    current = name;
    const root = document.documentElement;
    root.dataset.theme = name;
    if (themes.indexOf(theme) >= 5) root.dataset.terminal = "on";
    else delete root.dataset.terminal;
    for (const [key, value] of Object.entries({ bg, panel, line, accent }))
      root.style.setProperty("--" + key, value);
    // The page is painted with these before the program has come (app.html).
    try { localStorage.setItem("phase-first", bg + " " + accent); } catch {}
  }
  onMount(() => {
    try {
      setCRT(localStorage.getItem("phase-crt") === "true");
      const saved = localStorage.getItem("phase-theme");
      paint(themes.find((t) => t[0] === saved) ?? themes[0]);
    } catch {
      paint(themes[0]);
    }
  });
  function choose(theme: string[]) {
    paint(theme);
    try {
      localStorage.setItem("phase-theme", current);
    } catch {}
    toggle();
  }
</script>

<div class="relative">
  <button
    title="Themes"
    aria-label="Themes"
    aria-expanded={open}
    onclick={toggle}
  >
    <Palette />
  </button>
  {#if open}
    <div class="menu right-0">
      <button aria-pressed={crt} onclick={() => setCRT(!crt)}>
        CRT mode {#if crt}<Check />{/if}
      </button>
      <hr />
      <small>Themes</small>
      {#each themes as theme}
        {#if theme[0] === "Terminal"}<hr />
          <small>Terminal series</small>{/if}
        <button
          aria-pressed={current === theme[0]}
          onclick={() => choose(theme)}
        >
          <span
            style:background={"linear-gradient(120deg," +
              theme[2] +
              " 50%," +
              theme[4] +
              " 50%)"}
          ></span>
          {theme[0]}
          {#if current === theme[0]}<Check />{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  span {
    width: 24px;
    height: 16px;
  }
</style>
