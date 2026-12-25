<script lang="ts">
  // Make and keep palettes of your own, while the picture plays behind.
  import Inks from "./Inks.svelte";
  import { palettes, type Palette } from "./artPalette";
  import { dropPalette, keepPalette, mine, unused } from "./palettes.svelte";
  let { palette, start, use, close }: {
    palette: Palette;
    /** The colours to begin from when the palette is the theme's. */
    start: string[];
    use: (p: Palette) => void;
    close: () => void;
  } = $props();
  const own = $derived(mine.list.some((p) => p.name === palette.name));
  const colors = $derived(palette.colors.length ? palette.colors : start);
  function change(next: string[], paper?: string) {
    // Those that came with the studio stay as they are. A change makes a copy.
    const name = own ? palette.name : unused("Mine");
    const p: Palette = { name, colors: next, ...(paper ? { paper } : {}) };
    keepPalette(p);
    use(p);
  }
  function rename(text: string) {
    const name = unused(text, palette.name);
    if (name === palette.name) return;
    const p = { ...palette, name };
    keepPalette(p, palette.name);
    use(p);
  }
  function drop() {
    dropPalette(palette.name);
    use(palettes[0]);
  }
</script>

<div class="drift-row">
  {#if own}
    <input class="called" aria-label="Palette name" maxlength="20" value={palette.name} onkeydown={(e) => (e.stopPropagation(), e.key === "Enter" && e.currentTarget.blur())} onchange={(e) => { rename(e.currentTarget.value); e.currentTarget.value = palette.name; }} />
    <button onclick={drop}>Delete</button>
  {:else}<strong>{palette.name}</strong>{/if}
  <button onclick={close}>Done</button>
</div>
<Inks {colors} paper={palette.paper} backed {change} />
<small>{own ? "Kept in this browser. " : "Change anything and it becomes a palette of your own. "}A patch can also bring its own colours: open Edit on its Picture.</small>

<style>
  .called {
    min-width: 0;
    padding: 5px 8px;
    color: var(--ink);
    background: none;
    border: 1px solid var(--edge);
    font: 750 14px var(--display);
  }
  small {
    color: var(--sub);
    line-height: 1.4;
  }
</style>
