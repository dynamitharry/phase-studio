<script lang="ts">
  // One song: how far it has come, what only you should know, its versions and its sets.
  import { onMount } from "svelte";
  import { Archive, ArchiveRestore, ArrowLeft, Copy, CornerUpLeft, Download, FilePlus2, HardDriveDownload, ImagePlus, Pencil, Pin, Play, Plus, Save, Trash2, X } from "lucide-svelte";
  import { askName, askSure } from "../question.svelte";
  import { cloud } from "../cloud/cloud.svelte";
  import Synced from "../cloud/Synced.svelte";
  import Glyph from "../stock/Glyph.svelte";
  import { drawn } from "../stock/seek";
  import { duplicate, folder, rename, say, stock } from "../stock/stock.svelte";
  import { colours, setsWith, statuses, versionsOf, added, newSet, withSet, type Version } from "./book";
  import { lasts, tempoOf } from "./facts";
  import { ago, size, type Row } from "./find";
  import { archive, asNew, book, change, doors, dropVersions, goBack, lonely, lossOf, mark, openSong, purge, relabel, tell, trash, tried, untrash } from "./songs.svelte";
  let { r, here, back, listen, send, openSet, gone }: {
    r: Row; /** It is the one that is open. */ here: boolean; back: () => void;
    listen: (v?: Version) => void; send: () => void; openSet: (id: string) => void;
    /** It is open in the studio now. */
    gone: () => void;
  } = $props();
  const key = $derived("project/" + r.id),
    versions = $derived(versionsOf(book(), r.id)),
    sets = $derived(setsWith(book(), r.id)),
    others = $derived(book().sets.filter((s) => !sets.includes(s))),
    takes = $derived(versions.reduce((n, v) => n + v.bytes, 0));
  let busy = $state("");
  // What is written is kept while it is written, and also when the page is left in the middle of a word.
  // svelte-ignore state_referenced_locally
  let text = $state(r.said.note ?? ""),
    timer: ReturnType<typeof setTimeout> | undefined;
  // svelte-ignore state_referenced_locally
  const of = r.id;
  function keepNote() {
    clearTimeout(timer);
    timer = undefined;
    void tried(() => mark([of], { note: text }));
  }
  onMount(() => () => void (timer && keepNote()));
  const once = async (what: string, run: () => Promise<unknown>) => {
    if (busy) return;
    busy = what;
    await tried(run);
    busy = "";
  };
  async function named() {
    const to = await askName("Rename the project", r.name, { yes: "Rename" });
    if (to) await tried(() => rename(key, to));
  }
  async function filed(to: string) {
    if (to === "+") {
      const n = await askName("New folder", "", { yes: "Make it" });
      if (!n) return;
      await tried(async () => (await folder(n), say(key, { folder: n })));
    } else await tried(() => say(key, { folder: to }));
  }
  async function toSet(to: string) {
    if (to === "+") {
      const n = await askName("New set or album", "", { yes: "Make it" });
      if (n) await tried(() => change((b) => withSet(b, newSet(n, [r]))));
    } else if (to) await tried(() => change((b) => added(b, to, [r])));
  }
  async function goBackTo(v: Version) {
    if (!(await askSure(`Go back to “${v.label || ago(v.at)}”?`, `The project becomes what it was ${ago(v.at)}. How it is now is kept as a version first, so you can go forward again. Its name, folder, sets and takes stay.`, "Go back to it", false))) return;
    await once("back", async () => {
      const before = await goBack(v.id);
      if (!before) return;
      tell(`${r.name} is back at “${v.label || ago(v.at)}”.`, () => goBack(before.id));
    });
  }
  async function drop(v: Version) {
    const gone = lonely([v.id]).map((f) => f.name);
    if (await askSure(`Delete the version “${v.label || ago(v.at)}”?`, `It frees ${size(v.bytes)} and cannot be brought back. The project itself stays as it is, and so does your library.${gone.length ? ` Goes too, since it is not in the library and nothing else plays it: ${gone.join(", ")}.` : ""}`, "Delete it")) await once("drop", () => dropVersions([v.id]));
  }
  async function forGood() {
    const l = lossOf([r.id]);
    if (await askSure(`Delete ${r.name} for good?`, [l.versions ? `Its ${l.versions === 1 ? "version goes" : `${l.versions} versions go`} with it (${size(l.bytes)}).` : "It has no versions.", l.sets.length ? `Its place in ${l.sets.map((s) => s.name).join(" and ")} stays empty, with its name.` : "", l.files.length ? `Goes too, since nothing else plays it: ${l.files.map((f) => f.name).join(", ")}.` : "", l.kept ? `${l.kept} of the files it plays ${l.kept === 1 ? "stays" : "stay"} in the library.` : "", "This cannot be undone."].filter(Boolean).join("\n"), "Delete for good")) await once("purge", async () => (await purge([r.id]), back()));
  }
  /** A small picture for the cover. */
  function cover() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () =>
      input.files?.[0] &&
      void tried(async () => {
        const img = await createImageBitmap(input.files![0]).catch(() => { throw Error("That is not a picture this browser can read."); }),
          c = document.createElement("canvas"),
          k = Math.max(320 / img.width, 200 / img.height);
        c.width = 320;
        c.height = 200;
        c.getContext("2d")!.drawImage(img, (320 - img.width * k) / 2, (200 - img.height * k) / 2, img.width * k, img.height * k);
        img.close();
        await say(key, { shot: c.toDataURL("image/jpeg", 0.82) });
      });
    input.click();
  }
</script>

<div class="page">
  <button class="back" onclick={back}><ArrowLeft />Back to the list</button>
  <div class="who">
    <div class="cover" style:--mark={r.said.colour ?? "transparent"}><Glyph kind="project" shot={r.shot} drawing={drawn(key)} large /></div>
    <div class="name">
      <h2>{r.name}</h2>
      <p>{[r.facts.patch ? "Patch" : "Code", tempoOf(r.facts), r.facts.seconds ? lasts(r.facts.seconds) + " long" : "", r.facts.scenes ? `${r.facts.scenes} ${r.facts.scenes === 1 ? "scene" : "scenes"}` : ""].filter(Boolean).join(" · ")}</p>
      {#if r.facts.tracks.length}<p>{r.facts.tracks.join(", ")}</p>{/if}
      <div class="does">
        {#if r.said.trashed}<button class="bordered strong" onclick={() => once("restore", async () => (await untrash([r.id]), tell(`${r.name} is back, in its folder and its sets.`)))}>Bring it back</button>
        {:else}<button class="bordered strong" disabled={here} onclick={async () => { if (await tried(() => openSong(r.id))) gone(); }}>{here ? "It is open" : "Open"}</button>{/if}
        <button class="bordered" onclick={() => listen()}><Play />Preview</button>
        {#if !r.said.trashed}<button class="bordered" aria-pressed={r.pinned} onclick={() => tried(() => say(key, { fav: !r.pinned }))}><Pin />{r.pinned ? "Pinned" : "Pin"}</button>{/if}
      </div>
    </div>
  </div>

  {#if !r.said.trashed}
    <div class="field"><span id="far">How far it has come</span><div class="choice" role="group" aria-labelledby="far">{#each statuses as s}<button aria-pressed={r.said.status === s} onclick={() => tried(() => mark([r.id], { status: r.said.status === s ? undefined : s }))}>{s}</button>{/each}</div></div>
    <div class="two">
      <label class="field">Folder<select aria-label="Folder" value={r.folder} onchange={(e) => { const s = e.currentTarget; void filed(s.value).then(() => (s.value = r.folder)); }}><option value="">None</option>{#each stock.folders as f}<option>{f}</option>{/each}<option value="+">New folder…</option></select></label>
      <label class="field">Tags<input value={r.tags.join(", ")} placeholder="dub, slow" autocomplete="off" onchange={(e) => tried(() => say(key, { tags: e.currentTarget.value.split(",") }))} /></label>
    </div>
    <label class="field">Notes, for you only<textarea rows="3" maxlength="4000" placeholder="The good ending is in version 2. The bass is too loud." bind:value={text} oninput={() => (clearTimeout(timer), (timer = setTimeout(keepNote, 600)))} onchange={keepNote}></textarea><small>Notes, status, colour and sets never go along in a package. A backup has them.</small></label>
    <div class="field"><span id="colour">Colour and cover</span><div class="choice" role="group" aria-labelledby="colour">
      <button class="dot" aria-label="No colour" aria-pressed={!r.said.colour} onclick={() => tried(() => mark([r.id], { colour: undefined }))}><X /></button>
      {#each colours as c, i}<button class="dot" aria-label={"Colour " + (i + 1)} aria-pressed={r.said.colour === c} onclick={() => tried(() => mark([r.id], { colour: c }))}><i style:background={c}></i></button>{/each}
      <button onclick={cover}><ImagePlus />{r.shot ? "Another cover" : "Choose a cover"}</button>{#if r.shot}<button onclick={() => tried(() => say(key, { shot: undefined }))}>No cover</button>{/if}</div></div>
  {/if}

  {#if cloud.on && !r.said.trashed}<Synced song={r.id} name={r.name} {back} />{/if}

  <section>
    <div class="line"><h3>Versions</h3><span class="grow"></span>{#if !r.said.trashed}<button class="bordered" onclick={() => doors.sheet({ is: "version", song: r.id })}><Save />Save version</button>{/if}</div>
    {#if versions.length}<p>{versions.length} {versions.length === 1 ? "version takes" : "versions take"} {size(takes)}. Sounds, pictures and films are not copied: a version uses the ones in the library, and they stay for as long as it does.</p>
    {:else}<p>Phase saves as you go. A version is a place you can come back to, in this same project. To try something that goes its own way, duplicate the project.</p>{/if}
    <ul>
      {#each versions as v (v.id)}
        <li>
          <div class="said"><b>{v.label || "Without a name"}</b><small>{ago(v.at)} · {size(v.bytes)}{v.auto ? " · kept by Phase" : ""}{v.name !== r.name ? ` · called ${v.name} then` : ""}</small>{#if v.note}<p>{v.note}</p>{/if}</div>
          <div class="tasks">
            <button aria-label={`Preview the version ${v.label || ago(v.at)}`} onclick={() => listen(v)}><Play />Preview</button>
            {#if !r.said.trashed}<button disabled={!!busy} onclick={() => goBackTo(v)}><CornerUpLeft />Go back to it</button>{/if}
            <button disabled={!!busy} onclick={() => once("new", async () => { const id = await asNew(v.id); if (await openSong(id)) gone(); })}><FilePlus2 />Open as a new project</button>
            <button title="Another name" aria-label="Rename the version" onclick={async () => { const n = await askName("Rename the version", v.label, { yes: "Rename" }); if (n) await tried(() => relabel(v.id, { label: n })); }}><Pencil /></button>
            <button title="Delete the version" aria-label="Delete the version" disabled={!!busy} onclick={() => drop(v)}><Trash2 /></button>
          </div>
        </li>
      {/each}
    </ul>
  </section>

  <section>
    <div class="line"><h3>Sets it is in</h3><span class="grow"></span>{#if !r.said.trashed}<label class="put"><Plus /><select aria-label="Put it in a set" value="" onchange={(e) => { const s = e.currentTarget, to = s.value; s.value = ""; void toSet(to); }}><option value="">Put it in a set…</option>{#each others as s}<option value={s.id}>{s.name}</option>{/each}<option value="+">New set or album…</option></select></label>{/if}</div>
    {#if sets.length}<div class="choice">{#each sets as s (s.id)}<button onclick={() => openSet(s.id)}>{s.name}<small>{s.entries.flatMap((e, i) => (e.song === r.id ? [i + 1] : [])).map((n) => "number " + n).join(" and ")}</small></button>{/each}</div>
    {:else}<p>None. The same project can be in several, and it is never copied.</p>{/if}
  </section>

  <section>
    <h3>When</h3>
    <dl>
      <dt>Worked on last</dt><dd>{r.said.edited ? ago(r.said.edited) : "Not known. It has not been changed since Phase began to write that down"}</dd>
      {#if r.said.opened}<dt>Opened last</dt><dd>{ago(r.said.opened)}</dd>{/if}
      {#if r.heard}<dt>Previewed last</dt><dd>{ago(r.heard)}</dd>{/if}
      <dt>Came here</dt><dd>{r.said.created ? ago(r.said.created) : r.example ? "With Phase" : "Before there were dates"}</dd>
    </dl>
  </section>

  <div class="tasks last">
    {#if r.said.trashed}<button class="bad" disabled={!!busy} onclick={forGood}><Trash2 />Delete for good</button>
    {:else}
      <button onclick={named}><Pencil />Rename</button>
      <button disabled={!!busy} onclick={() => once("twin", async () => { const to = await duplicate(key); tell("The copy is a project of its own."); doors.collect("song:" + to.slice(8)); })}><Copy />Duplicate</button>
      <button onclick={send}><Download />Export a package</button>
      <button onclick={() => doors.sheet({ is: "backup", ids: [r.id] })}><HardDriveDownload />Back it up</button>
      <button onclick={() => tried(() => archive([r.id], !r.said.archived))}>{#if r.said.archived}<ArchiveRestore />Out of the archive{:else}<Archive />Archive{/if}</button>
      <button onclick={() => (back(), tried(() => trash([of])))}><Trash2 />Move to trash</button>
    {/if}
  </div>
</div>

<style>
  .page {
    display: grid;
    gap: 16px;
    max-width: 720px;
  }
  .back {
    justify-self: start;
    min-height: 40px;
    margin-left: -8px;
  }
  .who {
    display: flex;
    flex-wrap: wrap;
    gap: 18px;
  }
  .cover {
    width: 190px;
    border-left: 5px solid var(--mark);
  }
  .name {
    display: grid;
    flex: 1 1 260px;
    align-content: start;
    gap: 5px;
    min-width: 0;
  }
  h2 {
    font: 850 28px/1.1 var(--display);
    overflow-wrap: anywhere;
  }
  h3 {
    font: 750 17px/1.2 var(--display);
    letter-spacing: 0;
  }
  p,
  small,
  dt {
    color: var(--sub);
    line-height: 1.5;
  }
  .does,
  .choice,
  .tasks {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .does {
    margin-top: 6px;
  }
  .does button {
    min-height: 42px;
    padding: 0 16px;
  }
  .strong,
  .strong:hover:hover {
    color: #050506;
    background: var(--accent);
    font-weight: 650;
  }
  .choice button {
    min-height: 40px;
    padding: 0 12px;
    border: 1px solid var(--line);
  }
  .choice button[aria-pressed="true"] {
    color: var(--bg);
    background: var(--ink);
  }
  .does [aria-pressed="true"] :global(svg) {
    fill: currentColor;
  }
  .choice .dot {
    width: 40px;
    padding: 0;
  }
  .dot i {
    width: 18px;
    height: 18px;
  }
  .choice .dot[aria-pressed="true"] {
    color: var(--ink);
    background: none;
    outline: 2px solid var(--ink);
    outline-offset: -2px;
  }
  .field {
    display: grid;
    gap: 6px;
    min-width: 0;
    color: var(--sub);
  }
  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .field :is(input, textarea, select) {
    width: 100%;
    min-width: 0;
    min-height: 42px;
    padding: 9px 10px;
    color: var(--ink);
    background-color: var(--bg);
    border: 1px solid var(--line);
    font: 16px/1.4 var(--ui);
    resize: vertical;
  }
  section {
    display: grid;
    gap: 8px;
    padding-top: 14px;
    border-top: 1px solid var(--line);
  }
  .line {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .line button,
  .put {
    min-height: 40px;
  }
  .put {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .put select {
    min-height: 40px;
  }
  .grow {
    flex: 1;
  }
  ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    gap: 4px;
    padding: 9px 0;
    border-top: 1px solid var(--line);
  }
  .said {
    display: grid;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .said b {
    font-weight: 650;
    font-size: 13.5px;
  }
  .said p {
    color: var(--soft);
  }
  .tasks button {
    min-height: 40px;
  }
  li .tasks {
    margin-left: -9px;
  }
  .last {
    padding-top: 12px;
    border-top: 1px solid var(--line);
  }
  .bad {
    color: var(--bad);
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 4px 16px;
    margin: 0;
  }
  dd {
    margin: 0;
  }
  @media (max-width: 700px) {
    .two {
      grid-template-columns: 1fr;
    }
  }
</style>
