<script lang="ts">
  import { onMount } from "svelte";
  import Try from "../lib/stock/Try.svelte";
  import { tryPacked } from "../lib/stock/before";
  import { open, type Coming, type Opened } from "../lib/stock/package";
  let box = $state.raw<Opened>(),
    it = $state.raw<Coming>(),
    light = false;
  const tell = (what: object) => window.parent.postMessage(what, "*");
  onMount(() => {
    const hear = async (e: MessageEvent) => {
      if (e.source !== window.parent || e.data?.phaseTry !== "open" || !(e.data.bytes instanceof ArrayBuffer)) return;
      it = undefined;
      light = !!e.data.light;
      try {
        box = await open(new Uint8Array(e.data.bytes));
        it = box.items[Number.isInteger(e.data.item) ? e.data.item : 0] ?? box.items[0];
        if (!it) throw Error("There is nothing in it to play.");
      } catch (e) {
        tell({ phaseTry: "wrong", text: (e as Error).message });
      }
    };
    window.addEventListener("message", hear);
    tell({ phaseTry: "ready" });
    return () => window.removeEventListener("message", hear);
  });
  async function made() {
    try {
      const got = await tryPacked(box!, it!);
      if (light) got.parcel.show = { ...got.parcel.show, light: true } as typeof got.parcel.show;
      tell({ phaseTry: "open", names: box!.items.map((i) => i.name) });
      return got;
    } catch (e) {
      tell({ phaseTry: "wrong", text: (e as Error).message });
      throw e;
    }
  }
</script>

{#if it}{#key it}<div class="trial"><Try name={it.name} load={made} whole /></div>{/key}{/if}

<style>
  .trial {
    position: fixed;
    inset: 0;
  }
</style>
