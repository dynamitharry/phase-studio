<script lang="ts">
  // A file has come. What is in it is only read, and shown before anything of it is
  // taken in: who made it, what it needs, which code it has and what it would replace.
  import { onMount } from "svelte";
  import { atHand } from "../library";
  import { groupOf } from "../portable/portable";
  import Glyph from "./Glyph.svelte";
  import Paper from "./Paper.svelte";
  import Try from "./Try.svelte";
  import { isFile, kindOf, type FileKind } from "./kinds";
  import { install, meetings, type Choice, type Landed } from "./arrive";
  import { needsOf, known } from "./needs";
  import { open, type Coming, type Opened } from "./package";
  import { bytesOf, restoreStock, type Origin } from "./stock.svelte";
  import { parcelOf } from "./tryout";
  let {
    file, bytes, close, done, quiet, playing, origin, folder = "",
  }: {
    file?: File;
    bytes?: Uint8Array<ArrayBuffer>;
    close: () => void;
    /** It is in the library, and this one could be opened. */
    done: (l: Landed, open: boolean) => void;
    quiet: () => void;
    /** The studio plays. */
    playing: boolean;
    /** Where on Exchange each thing came from. */
    origin?: (c: Coming) => Origin | undefined;
    folder?: string;
  } = $props();
  let box = $state.raw<Opened>(),
    wrong = $state(""),
    step = $state("Reading it"),
    trying = $state.raw<Coming>(),
    reading = $state(false),
    // svelte-ignore state_referenced_locally
    into = $state(folder),
    choices = $state<Record<string, Choice>>({});
  onMount(async () => {
    try {
      if (file && file.size > 300e6) throw Error("This package is larger than 300 MB, and is not opened.");
      const data = bytes ?? new Uint8Array(await file!.arrayBuffer());
      await restoreStock();
      box = await open(data);
      if (box.items.length > 1 && !into) into = box.name.slice(0, 40);
    } catch (e) {
      wrong = String((e as Error)?.message ?? e);
    }
    step = "";
  });
  const met = $derived(box ? meetings(box) : []);
  const written = $derived(box?.items.flatMap((c) => c.written.map((w) => ({ ...w, of: c.name }))) ?? []);
  const missing = $derived(box?.files.filter((f) => !f.data) ?? []);
  const weight = $derived(box?.files.reduce((n, f) => n + (f.bytes ?? 0), 0) ?? 0);
  /** What it would play here, with the files that came along. */
  const lacks = $derived(box && box.from !== "package" ? box.items.flatMap((c) => needsOf(c.kind, c.data, c.name).files.filter((f) => f.missing)) : []);
  const library = $derived([...new Set(box?.items.flatMap((c) => (isFile(c.kind) ? [] : needsOf(c.kind, c.data, c.name).library.map((l) => l.name))) ?? [])]);
  const does = (uid: string): Choice => choices[uid] ?? "both";
  $effect(() => void (playing && (trying = undefined)));
  const load = (c: Coming) => {
    const inside = box!,
      name = c.file ? c.file.slice(c.file.indexOf("/") + 1) : c.name,
      here = known(),
      there = (k: string) => inside.files.filter((f) => f.kind === k && f.data).map((f) => f.name),
      needs = needsOf(c.kind, c.data, name, { ...here, sounds: [...here.sounds, ...there("sound")], pictures: [...here.pictures, ...there("picture")], films: [...here.films, ...there("film")], models: [...here.models, ...there("model")] });
    const file = async (k: FileKind, n: string) => {
      const f = inside.files.find((f) => f.kind === k && f.name === n);
      return f ? (f.data ? { type: f.type ?? "", data: f.data } : undefined) : bytesOf(k, n);
    };
    return parcelOf(c.kind, c.data, name, needs, file, { by: c.by }, async (path) => inside.recordings[path] ?? (await atHand(path)));
  };
  async function take(open: boolean) {
    wrong = "";
    trying = undefined;
    step = "Looking at the files";
    try {
      const landed = await install(box!, (m) => does(m.coming.uid), { folder: into.trim() || undefined, origin, step: (t) => (step = t) });
      done(landed, open);
    } catch (e) {
      wrong = String((e as Error)?.message ?? e);
      step = "";
    }
  }
  const mb = (n: number) => (n / 1e6).toFixed(1) + " MB";
</script>

<Paper title={box ? box.name : "Something from a file"} {close}>
  {#if !box}
    {#if wrong}<p class="warn" role="alert">{wrong}</p>{:else}<p role="status">{step}…</p>{/if}
  {:else}
    <p>{box.from === "package" ? "A package" : box.from === "portable" ? "A portable, from before there were packages" : "A project, from before there were packages"}{box.by ? " by " + box.by : ""}{weight ? `, with ${mb(weight)} of files` : ""}. {box.licence ? `Terms: ${box.licence}.` : "Nobody has said what may be done with it, so ask before you hand it on."} Nothing of it has been run or kept yet.</p>
    {#if box.about}<p>{box.about}</p>{/if}
    {#if box.how}<p><b>How to play it.</b> {box.how}</p>{/if}
    {#if box.credit}<p><b>Credits.</b> {box.credit}</p>{/if}
    <ul class="plain things">
      {#each met as m (m.coming.uid + m.coming.name)}
        {const c = $derived(m.coming)}
        <li class="thing">
          <div class="line"><Glyph kind={c.kind} shot={c.shot} look={c.kind === "portable" ? groupOf(c.data.patch).look : undefined} /><span class="said"><b>{c.name}</b><small>{kindOf(c.kind).title}{c.by && c.by !== box.by ? " by " + c.by : ""}{c.version !== "1" ? ", version " + c.version : ""}</small></span>
            <button aria-pressed={trying === c} aria-label={(trying === c ? "Stop trying " : "Try ") + c.name} onclick={() => { if (trying !== c) quiet(); trying = trying === c ? undefined : c; }}>{trying === c ? "Stop" : "Try it"}</button></div>
          {#if trying === c}<Try name={c.name} load={() => load(c)} /><small>Behind glass: it can be heard and seen, and it reaches nothing that Phase keeps.</small>{/if}
          {#if m.same}<small>You have this one already, just like it.</small>
          {:else if m.here}
            <label class="pick">You have {m.here.name === c.name ? "one called" : "it as"} “{m.here.name}”<select aria-label={"What to do with " + c.name} value={does(c.uid)} onchange={(e) => (choices[c.uid] = e.currentTarget.value as Choice)}><option value="both">Keep both</option><option value="replace">Replace mine with this one</option><option value="skip">Leave this one out</option></select></label>
            {#if does(c.uid) === "replace"}<small class="warn">{c.kind === "project" ? "Your project becomes this one, and what is in it now is gone." : "Yours is gone from the library. Projects that have it keep the copy they have."}</small>{/if}
          {/if}
        </li>
      {/each}
    </ul>
    {#each box.skipped as s}<p class="warn">Left out: {s}.</p>{/each}
    {#if missing.length}<p class="warn">Not in the package: {missing.map((f) => f.title || f.name.replace(/^own_/, "")).join(", ")}. What plays {missing.length === 1 ? "it is silent or empty" : "them is silent or empty"} until you find a file for it in the library.</p>{/if}
    {#if lacks.length}<p class="warn">It plays {[...new Set(lacks.map((f) => f.name.replace(/^own_/, "")))].join(", ")}, which never was in files like this one. If you have {lacks.length === 1 ? "it" : "them"}, choose Find the file in the library once it is there, and make a package. Then the sound goes along.</p>{/if}
    {#if library.length && !Object.keys(box.recordings).length}<p>It plays {library.join(", ")} from the free sound library, which is fetched from the net the first time.</p>{/if}
    {#if written.length}
      <div class="asset"><b>It has code that somebody wrote</b><small>{[...new Set(written.map((w) => `${w.by} in ${w.of}`))].join(", ")}. {written.some((w) => !w.glsl) ? "In your project it could reach everything Phase keeps in this browser, so you are asked before it runs there." : "It only draws pictures. It waits until you let it run."}</small>
        <button onclick={() => (reading = !reading)}>{reading ? "Hide it" : "Read it"}</button>
        {#if reading}{#each written as w}<small>{w.by} in {w.of}</small><pre>{w.text}</pre>{/each}{/if}</div>
    {/if}
    {#if met.some((m) => !m.same)}<div class="form"><label class="broad">Put it in a folder<input maxlength="40" bind:value={into} placeholder="No folder" /></label></div>{/if}
    {#if wrong}<p class="warn" role="alert">{wrong}</p>{/if}
    <button class="bordered go" disabled={!!step} onclick={() => take(false)}>{step || (met.every((m) => m.same) ? "Show it in the library" : "Add to the library")}</button>
    {#if box.items.some((c) => c.kind === "project")}<button class="bordered" disabled={!!step} onclick={() => take(true)}>Add it and open the project</button>{/if}
  {/if}
</Paper>

<style>
  .things {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .thing {
    display: grid;
    gap: 8px;
    padding: 6px;
    border: 1px solid var(--line);
    color: var(--soft);
  }
  .line {
    display: flex;
    align-items: center;
    gap: 11px;
  }
  .line .said {
    flex: 1;
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .said b {
    font: 700 14px/1.15 var(--display);
    color: var(--ink);
  }
  .line button {
    min-height: 36px;
    border: 1px solid var(--edge);
  }
  .pick {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
  }
  .pick select {
    font: 12px var(--ui);
  }
</style>
