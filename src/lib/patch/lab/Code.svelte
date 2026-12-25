<script lang="ts">
  // The text of a shader. Read-only while the graph writes it.
  import { onMount } from "svelte";
  import type { Fault } from "./host";
  import type { LabParam } from "./shader";
  import type { Written } from "./glsl";
  let { text, params, faults, change, blur }: { text: string; params: LabParam[]; faults: Fault[]; change?: (text: string) => void; blur?: () => void } = $props();
  let host = $state<HTMLElement>()!,
    ed = $state.raw<Written>(),
    /** What the editor last said, so that its own words are not put back into it. */
    said: string | undefined,
    timer: ReturnType<typeof setTimeout>;
  onMount(() => {
    let gone = false;
    const send = () => {
      clearTimeout(timer);
      if (said !== undefined && said !== text) change?.(said);
    };
    import("./glsl").then(({ editor }) => {
      if (gone) return;
      ed = editor(host, text, () => params, change && ((t) => {
        said = t;
        clearTimeout(timer);
        timer = setTimeout(send, 280);
      }));
      host.addEventListener("focusout", () => (send(), blur?.()));
      document.fonts?.ready.then(() => ed?.view.requestMeasure());
    });
    return () => {
      gone = true;
      send();
      ed?.view.destroy();
    };
  });
  $effect(() => {
    // Undo, or a new graph, brings another text.
    if (ed && text !== said) (ed.put(text), (said = undefined));
  });
  $effect(() => ed?.mark(faults));
  export function show(line: number) {
    if (!ed || line < 1 || line > ed.view.state.doc.lines) return;
    ed.view.dispatch({ selection: { anchor: ed.view.state.doc.line(line).from }, scrollIntoView: true });
    ed.view.focus();
  }
</script>

<div class="glsl" bind:this={host}></div>

<style>
  .glsl {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    user-select: text;
    -webkit-user-select: text;
  }
</style>
