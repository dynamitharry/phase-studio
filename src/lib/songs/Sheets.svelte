<script lang="ts">
  // What is asked in front of the studio: a new version, a backup, and having one back.
  import { onMount } from "svelte";
  import { Download } from "lucide-svelte";
  import Paper from "../stock/Paper.svelte";
  import { restoreStock } from "../stock/stock.svelte";
  import { versionsOf } from "./book";
  import { ago, size } from "./find";
  import type { Back, Read, Wrapped } from "./backup";
  import { book, restoreSongs, saveVersion, songOf, tell } from "./songs.svelte";
  import type { Sheet } from "./sheet";
  let { sheet, close }: { sheet: Sheet; close: () => void } = $props();
  let step = $state(""),
    wrong = $state(""),
    label = $state(""),
    note = $state(""),
    made = $state.raw<Wrapped & { url: string }>(),
    read = $state.raw<Read>(),
    done = $state.raw<Back>(),
    differing = $state<"both" | "replace">("both"),
    room = $state<{ used: number; all: number }>(),
    off = false;
  const p = $derived(sheet.is === "version" ? songOf(sheet.song) : undefined),
    before = $derived(sheet.is === "version" ? versionsOf(book(), sheet.song) : []),
    versions = $derived(book().versions);
  onMount(() => {
    void Promise.all([restoreStock(), restoreSongs()]);
    if (sheet.is === "backup") void navigator.storage?.estimate?.().then((e) => (room = { used: e.usage ?? 0, all: e.quota ?? 0 }), () => {});
    if (sheet.is === "restore") void run("Reading it", async () => { const { readBackup } = await import("./backup"); read = await readBackup((sheet as { file: File }).file, (t) => (step = t)); });
    return () => {
      off = true;
      if (made) URL.revokeObjectURL(made.url);
    };
  });
  async function run(first: string, does: () => Promise<unknown>) {
    if (step) return;
    wrong = "";
    step = first;
    off = false;
    try {
      await does();
    } catch (e) {
      wrong = e instanceof Error ? e.message : String(e);
    }
    step = "";
  }
  const save = () => run("Saving it", async () => {
    await saveVersion((sheet as { song: string }).song, label, note);
    tell(`The version is saved. ${p!.name} goes on from here.`);
    close();
  });
  const pack = () => run("Reading the projects", async () => {
    const { backUp } = await import("./backup"),
      got = await backUp((sheet as { ids?: string[] }).ids, (t) => (step = t), () => off);
    made = { ...got, url: URL.createObjectURL(got.file) };
  });
  const name = $derived.by(() => { const d = new Date(); return `Phase backup ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.phase-backup`; });
  const bring = () => run("Looking at it", async () => {
    const { bringBack } = await import("./backup");
    done = await bringBack(read!, differing, (t) => (step = t), () => off);
  });
  const many = (n: number, one: string, more = one + "s") => `${n} ${n === 1 ? one : more}`;
  const differs = $derived(read?.projects.filter((o) => o.meets === "differs") ?? []),
    fresh = $derived(read?.projects.filter((o) => o.meets === "new").length ?? 0),
    same = $derived(read?.projects.filter((o) => o.meets === "same").length ?? 0);
  /** In the middle of putting something in, it is called off and put back first. */
  function leave() {
    if (step && sheet.is === "restore" && read) off = true;
    else close();
  }
</script>

{#if sheet.is === "version"}
  <Paper title="Save a version" {close}>
    <form onsubmit={(e) => (e.preventDefault(), save())}>
      <p>{p?.name} is kept as it is now, so that you can come back to it: code, patch, Arrange, scenes, pictures, labs, panel, room and controls. You go on in the same project. If you want two that go their own ways, use Duplicate.</p>
      <div class="form">
        <label class="broad">What is it called?<input maxlength="60" bind:value={label} placeholder="The long ending" autocomplete="off" /></label>
        <label class="broad">A note, if you like<textarea rows="2" maxlength="1000" bind:value={note}></textarea></label>
      </div>
      <p>{before.length ? `It has ${many(before.length, "version")} already, ${size(before.reduce((n, v) => n + v.bytes, 0))} in all.` : "It is the first one."} Your sounds and pictures are not copied, so a version is small.</p>
      {#if wrong}<p class="warn" role="alert">{wrong}</p>{/if}
      <button class="bordered go" disabled={!!step || !p}>{step || "Save version"}</button>
    </form>
  </Paper>
{:else if sheet.is === "backup"}
  <Paper title={sheet.ids ? "Back up what you chose" : "Save a copy of everything"} {close}>
    <p>{sheet.ids ? `${many(sheet.ids.length, "project")}, with versions, notes and the files they play.` : "Every project, also those in the archive and the trash, with versions, notes, folders, sets, instruments, presets, sounds, pictures and films."} Phase keeps all of it in this browser and nowhere else. A browser can be cleared and a device can be lost, so put the file somewhere else.</p>
    <p><b>It is for you.</b> Your private notes are in it. To give a song to somebody, export a package instead.</p>
    {#if room && !sheet.ids}<p>Phase uses {size(room.used)} here{room.all ? ` of the ${size(room.all)} that the browser allows` : ""}. {many(versions.length, "version")} of your songs {versions.length === 1 ? "takes" : "take"} {size(versions.reduce((n, v) => n + v.bytes, 0))} of it.</p>{/if}
    {#if made?.missing.length}<p class="warn">Not in this browser, and so not in the file: {made.missing.map((m) => m.slice(m.indexOf("/") + 1).replace(/^own_/, "")).join(", ")}.</p>{/if}
    {#if wrong}<p class="warn" role="alert">{wrong}</p>{/if}
    {#if made}<a class="bordered go" href={made.url} download={name}><Download />Save {many(made.projects, "project")} · {size(made.file.size)}</a><p>To have it back, press Import or Bring in and choose the file. You are shown what is in it first.</p>
    {:else}<button class="bordered go" disabled={!!step} onclick={pack}>{step || "Make the file"}</button>{/if}
  </Paper>
{:else}
  <Paper title={done ? "It is back" : "A backup"} close={leave}>
    {#if done}
      <p role="status">{[done.added ? many(done.added, "project") + " came in" : "", done.kept ? many(done.kept, "project") + " " + (done.kept === 1 ? "was" : "were") + " here already, just the same" : "", done.versions ? many(done.versions, "version") : "", done.sets ? many(done.sets, "set") : "", done.files ? many(done.files, "file") : ""].filter(Boolean).join(", ")}.</p>
      {#if done.copies}<p>{done.copies === 1 ? "One is" : `${done.copies} are`} called “(backup)”, beside the one you had.</p>{/if}
      <button class="bordered go" onclick={close}>Close</button>
    {:else if !read}
      {#if wrong}<p class="warn" role="alert">{wrong}</p>{:else}<p role="status">{step || "Reading it"}…</p>{/if}
    {:else}
      <p>Made {read.made ? ago(Date.parse(read.made)) : "some time ago"}. In it: {many(read.projects.length, "project")}, {many(read.versions.length, "version")}, {many(read.book.sets.length, "set")}, {many(read.files.length, "file")}{read.things.length ? ` and ${many(read.things.length, "thing")} from the library` : ""}. Nothing has been changed yet.</p>
      <p>Projects are programs. They can reach everything Phase keeps in this browser, so bring back only what you saved yourself.</p>
      <ul class="plain">
        {#if fresh}<li>{many(fresh, "project")} {fresh === 1 ? "is" : "are"} not here, and {fresh === 1 ? "comes" : "come"} back.</li>{/if}
        {#if same}<li>{many(same, "project")} {same === 1 ? "is" : "are"} here already, just the same.</li>{/if}
        {#if differs.length}<li>{many(differs.length, "project")} {differs.length === 1 ? "is" : "are"} here and {differs.length === 1 ? "looks" : "look"} different: {differs.slice(0, 5).map((o) => o.data.name).join(", ")}{differs.length > 5 ? " and more" : ""}.</li>{/if}
      </ul>
      {#if differs.length}<div class="form"><label class="broad">Those that look different<select bind:value={differing}><option value="both">Keep both. The one from the backup gets “(backup)” after its name</option><option value="replace">Use the one from the backup. What is here is kept as a version of it</option></select></label></div>{/if}
      {#if read.missing.length}<p class="warn">Was missing when the backup was made: {read.missing.map((m) => m.slice(m.indexOf("/") + 1).replace(/^own_/, "")).join(", ")}.</p>{/if}
      {#if read.skipped.length}<p class="warn">Cannot be read, and is left out: {read.skipped.join(", ")}.</p>{/if}
      {#if wrong}<p class="warn" role="alert">{wrong}</p>{/if}
      <button class="bordered go" disabled={!!step} onclick={bring}>{step || "Bring it back"}</button>
      {#if step}<button class="bordered" onclick={() => (off = true)}>Call it off</button>{/if}
    {/if}
  </Paper>
{/if}

<style>
  form {
    display: grid;
    gap: 11px;
  }
  .plain li {
    color: var(--soft);
  }
</style>
