<script lang="ts">
  // Everything a hand can do on the surface, and the keys for those who have them.
  import { X } from "lucide-svelte";
  import { tools } from "./tools";
  let { close }: { close: () => void } = $props();
  const mac = /Mac|iP(hone|ad)/.test(navigator.platform), cmd = mac ? "⌘" : "Ctrl ";
  const lists: [string, [string, string][]][] = [
    ["On the surface", [["Tap", "choose"], ["Drag", "move it, or the surface"], ["Pinch, scroll", "come nearer, look around"], ["Tap a tool twice", "keep it for more than one"], ["Double-tap a chosen line", "one more point"], ["Double-tap a point", "take the point away"], ["Drag the strip below", "go back and forth in time"], ["Double-click a slider", "as it was from the start"]]],
    ["Time", [["R", "run, or pause"], [".", "one event further"], [",", "the last bar again"], ["Space", "play the song"]]],
    ["What is chosen", [["Arrows", "move it, further with Shift"], ["Shift tap", "choose several"], [cmd + "A", "choose everything"], [cmd + "D", "another copy"], [cmd + "C, " + cmd + "V", "copy it, also to another machine"], ["Delete", "remove"], [cmd + "Z", "undo, redo with Shift"], ["Esc", "let go, one step at a time"]]],
    ["The view", [["0", "everything in sight"], ["+, −", "nearer, further away"], ["\\", "the panel, or more surface"], ["?", "this list"]]],
  ];
</script>

<div class="keys" role="dialog" aria-label="Gestures and keys" tabindex="-1" {@attach (el) => el.focus()}>
  <div class="top"><h3>Gestures and keys</h3><button aria-label="Close" onclick={close}><X /></button></div>
  <div class="cols">
    {#each lists as [head, rows] (head)}
      <section><h4>{head}</h4><dl>{#each rows as [k, says] (k)}<div><dt>{k}</dt><dd>{says}</dd></div>{/each}</dl></section>
    {/each}
    <section class="all"><h4>Tools</h4><dl>{#each tools as t (t.id)}<div><dt>{t.key.toUpperCase()}</dt><dd>{t.label}</dd></div>{/each}</dl></section>
  </div>
</div>

<style>
  .keys { position: absolute; z-index: 7; top: 50px; left: 50%; transform: translateX(-50%); width: min(760px, calc(100% - 16px)); max-height: calc(100% - 60px); overflow-y: auto; padding: 0 18px 16px; background: var(--panel); border: 2px solid var(--ink); outline: none; }
  .top { position: sticky; top: 0; display: flex; align-items: center; background: var(--panel); }
  h3 { flex: 1; padding: 12px 0 8px; font: 750 16px var(--display); }
  h4 { padding: 10px 0 5px; font: 750 13px var(--display); }
  .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 0 28px; }
  dl { margin: 0; }
  dl div { display: flex; gap: 10px; padding: 5px 0; border-top: 1px solid var(--line); line-height: 1.4; }
  dt { width: 128px; flex-shrink: 0; color: var(--ink); }
  dd { margin: 0; color: var(--sub); }
  .all { grid-column: 1 / -1; }
  .all dl { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 0 14px; }
  .all dt { width: 16px; }
</style>
