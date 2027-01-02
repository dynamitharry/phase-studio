<script lang="ts">
  // The part of the library that is only about projects. The same things, folders, tags and
  // stars as in the rest of it, seen by whoever wants to go on with a song.
  import { onMount, tick } from "svelte";
  import { Archive, ArrowLeft, Bookmark, Cloud, Folder, FolderPlus, HardDriveDownload, Import, LayoutGrid, List, ListMusic, ListPlus, Pencil, Pin, Play, Plus, Search, Tag, Trash2, X } from "lucide-svelte";
  import type { Project } from "../projects";
  import { askName, askSure } from "../question.svelte";
  import Glyph from "../stock/Glyph.svelte";
  import { drawn } from "../stock/seek";
  import { dropSearch, listened, saveSongs, setGallery, view as look_ } from "../stock/shelfview.svelte";
  import { folder, notesOf, refold, restoreStock, say, sayAll, stock, studio, unfold } from "../stock/stock.svelte";
  import { added, newSet, setOf, statuses, withSet, type Version } from "./book";
  import { lasts, tempoOf } from "./facts";
  import { ago, anything, dated, inView, lastOf, narrowed, orders, size, sought, stretch, views, type Row, type View } from "./find";
  import Listen from "./Listen.svelte";
  import { look, place } from "./place.svelte";
  import SetPage from "./SetPage.svelte";
  import SongPage from "./SongPage.svelte";
  import { cloud, standing, visit as visitCloud } from "../cloud/cloud.svelte";
  import { archive, asNew, book, change, doors, dropVersions, lossOf, mark, openSong, purge, rows, tell, trash, tried, untrash, versionData } from "./songs.svelte";
  let { p, start, playing, quiet, create, close, send, arrive }: {
    p: Project; /** A view to begin in: song:, set:, find: or saved: and what it is. */ start: string;
    playing: boolean; quiet: () => void; create: () => void; close: () => void; send: (keys: string[]) => void; arrive: (f: File) => void;
  } = $props();
  onMount(() => void restoreStock());
  // svelte-ignore state_referenced_locally
  {
    const [what, ...rest] = start.split(":"),
      it = rest.join(":");
    if (what === "song") (place.song = it), (place.set = "");
    else if (what === "set") (place.set = it), (place.song = "");
    else if (what === "find") look("all", { query: it });
    else if (what === "saved") saved(it);
    else (place.song = ""), (place.set = "");
  }
  function saved(name: string) {
    const s = look_.saved.find((k) => k.name === name);
    if (!s) return;
    const v = s.songs?.view ?? "all";
    look(views.some((k) => k.view === v) ? (v as View) : "all", s.songs?.filter ?? { query: s.search.query, tag: s.search.tag, folder: s.search.folder });
  }
  const all = $derived(rows()),
    there = $derived(all.filter((r) => inView(r, place.view))),
    found = $derived(sought(there, place.filter)),
    counts = $derived(Object.fromEntries(views.map((v) => [v.view, all.filter((r) => inView(r, v.view)).length])) as Record<View, number>),
    tags = $derived([...new Set(all.flatMap((r) => r.tags))].sort()),
    folders = $derived(new Map(stock.folders.map((f) => [f, all.filter((r) => r.folder === f && inView(r, "all")).length]))),
    song = $derived(place.song ? all.find((r) => r.id === place.song) : undefined),
    set = $derived(place.set ? setOf(book(), place.set) : undefined),
    lost = $derived(book().versions.filter((v) => !all.some((r) => r.id === v.song))),
    ways = $derived(look_.saved.filter((s) => s.songs || (s.source === "mine" && s.search.facet === "project"))),
    chosen = $derived((place.chosen ?? []).filter((id) => all.some((r) => r.id === id))),
    hidden = $derived(chosen.filter((id) => !found.some((r) => r.id === id)).length);
  const grouped = $derived(!place.filter.query && ["edited", "created", "opened"].includes(place.filter.order));
  const when = (r: Row) => (place.filter.order === "opened" ? (r.said.opened ?? 0) : place.filter.order === "created" ? (r.said.created ?? 0) : lastOf(r));
  const about = (r: Row) => [dated(r) || (r.example ? "Example" : ""), r.folder].filter(Boolean).join(" · ");
  const inCloud = { only: "", synced: "in the cloud", waiting: "waiting to be sent", sending: "being sent", fetching: "being fetched", offline: "not connected", update: "a newer one is ready", conflict: "changed in two places", deleted: "deleted in the cloud", wrong: "not syncing" };
  const facts = (r: Row) => [r.facts.patch ? "Patch" : "Code", tempoOf(r.facts), r.facts.seconds ? lasts(r.facts.seconds) : ""].filter(Boolean).join(" · ");
  // --- the list is as it was when one comes back to it ---------------------------------------
  let list = $state<HTMLElement>(),
    field = $state<HTMLInputElement>();
  const remember = () => { if (list && !song && !set) place.top = list.scrollTop; };
  async function back() {
    const from = place.song || "";
    place.song = place.set = "";
    await tick();
    list?.scrollTo(0, place.top);
    if (from) list?.querySelector<HTMLElement>(`[data-song="${CSS.escape(from)}"]`)?.focus({ preventScroll: true });
  }
  async function visit(id: string) {
    remember();
    place.set = "";
    place.song = id;
    await tick();
    list?.scrollTo(0, 0);
  }
  async function visitSet(id: string) {
    remember();
    place.song = "";
    place.set = id;
    await tick();
    list?.scrollTo(0, 0);
  }
  function go(v: View, more = {}) {
    look(v, more);
    list?.scrollTo(0, 0);
  }
  onMount(() => {
    if (!place.song && !place.set) void tick().then(() => list?.scrollTo(0, place.top));
  });
  // --- hearing one by itself -----------------------------------------------------------------
  let trying = $state.raw<{ id: string; name: string; data: Project; guest: boolean; own: boolean; key: number }>(),
    turn = 0;
  async function listen(id: string, v?: Version) {
    const q = studio.projects().find((k) => k.id === id),
      n = ++turn;
    if (!v && trying?.id === id && trying.own) return void (trying = undefined);
    await tried(async () => {
      const data = v ? await versionData(v.id) : q && (JSON.parse(JSON.stringify(studio.plain(q))) as Project);
      if (!data || n !== turn) return;
      quiet();
      if (!v) listened({ key: "project/" + id, name: data.name, kind: "project", source: "mine" });
      trying = { id, name: v ? `${data.name}, ${v.label || "older version"}` : data.name, data, guest: !!notesOf("project/" + id).guest, own: !v, key: n };
    });
  }
  // What plays in the studio is heard alone.
  $effect(() => {
    if (playing) trying = undefined;
  });
  async function open(id: string) {
    if (id === p.id) return close();
    if (await tried(() => openSong(id))) close();
  }
  // --- several at a time ------------------------------------------------------------------------
  const pick = (id: string) => (place.chosen = place.chosen!.includes(id) ? place.chosen!.filter((k) => k !== id) : [...place.chosen!, id]);
  const keysOf = (ids: string[]) => ids.map((id) => "project/" + id);
  const said = (n: number) => `${n} ${n === 1 ? "project" : "projects"}`;
  // Onto a folder or a set, with a mouse. The same can be done with Choose several.
  let carried = $state<string[]>(),
    over = $state("");
  const lift = (e: DragEvent, id: string) => {
    carried = chosen.includes(id) ? chosen : [id];
    e.dataTransfer!.effectAllowed = "copyMove";
    e.dataTransfer!.setData("text/plain", carried.map((k) => all.find((r) => r.id === k)?.name).join(", "));
  };
  const lands = (key: string, put: (ids: string[]) => unknown) => ({
    ondragover: (e: DragEvent) => { if (carried) e.preventDefault(), (over = key); },
    ondragleave: () => { if (over === key) over = ""; },
    ondrop: (e: DragEvent) => { e.preventDefault(); const ids = carried; carried = undefined; over = ""; if (ids) put(ids); },
  });
  async function putIn(to: string, ids = chosen) {
    if (to === "+") {
      const n = await askName("New folder", "", { yes: "Make it" });
      if (!n) return;
      await tried(() => folder(n));
      to = n;
    }
    const was = new Map(ids.map((id) => [id, notesOf("project/" + id).folder]));
    if (await tried(async () => (await sayAll(keysOf(ids), () => ({ folder: to === "-" ? "" : to })), true))) tell(`${said(ids.length)} ${ids.length === 1 ? "lies" : "lie"} in ${to === "-" ? "no folder" : to}.`, async () => { for (const [id, f] of was) await say("project/" + id, { folder: f }); });
  }
  async function tagged() {
    const ids = chosen,
      t = await askName(`A tag for ${said(ids.length)}`, "", { yes: "Add it" });
    if (t) await tried(async () => (await sayAll(keysOf(ids), (n) => ({ tags: [...n.tags, t.toLowerCase()].filter((v, i, l) => l.indexOf(v) === i) })), tell(`${said(ids.length)} ${ids.length === 1 ? "has" : "have"} the tag ${t.toLowerCase()}.`)));
  }
  async function toSet(to: string, ids = chosen) {
    const list = ids.map((id) => all.find((r) => r.id === id)!);
    if (to === "+") {
      const n = await askName("New set or album", "", { yes: "Make it" });
      if (n) await tried(async () => { const s = newSet(n, list); await change((b) => withSet(b, s)); place.chosen = undefined; await visitSet(s.id); });
    } else await tried(async () => (await change((b) => added(b, to, list)), tell(`${said(list.length)} last in ${setOf(book(), to)?.name}.`)));
  }
  async function away(run: (ids: string[]) => Promise<unknown>) {
    const ids = chosen;
    if (ids.length) await tried(async () => (await run(ids), (place.chosen = [])));
  }
  async function forGood(ids: string[]) {
    const l = lossOf(ids);
    const text = [`${l.songs.slice(0, 6).join(", ")}${l.songs.length > 6 ? ` and ${l.songs.length - 6} more` : ""}.`, l.versions ? `${l.versions} ${l.versions === 1 ? "version goes" : "versions go"} too (${size(l.bytes)}).` : "", l.sets.length ? `Their places in ${l.sets.map((s) => s.name).join(", ")} stay empty, with their names.` : "", l.files.length ? `Goes too, since nothing else plays it: ${l.files.map((f) => f.name).join(", ")}.` : "", l.kept ? `${l.kept} of the files they play ${l.kept === 1 ? "stays" : "stay"} in the library.` : "", "This cannot be undone."].filter(Boolean).join("\n");
    if (await askSure(`Delete ${said(ids.length)} for good?`, text, "Delete for good")) await tried(async () => (await purge(ids), (place.chosen = undefined)));
  }
  async function makeSet() {
    const n = await askName("New set or album", "", { yes: "Make it" });
    if (n) await tried(async () => { const s = newSet(n); await change((b) => withSet(b, s)); await visitSet(s.id); });
  }
  async function makeFolder() {
    const n = await askName("New folder", "", { yes: "Make it" });
    if (n) await tried(async () => (await folder(n), go("all", { folder: n })));
  }
  async function renameFolder() {
    const was = place.filter.folder,
      n = await askName(`Rename ${was}`, was, { yes: "Rename" });
    if (n) await tried(async () => (await refold(was, n), (place.filter.folder = n)));
  }
  async function dropFolder() {
    const was = place.filter.folder;
    if (await askSure(`Take away the folder ${was}?`, "What is in it stays, and lies in no folder. It is the same folder as in the rest of the library.", "Take it away", false)) await tried(async () => (await unfold(was), go("unfiled")));
  }
  async function saveView() {
    const n = await askName("Save this view", place.filter.query, { yes: "Save", says: (n) => (look_.saved.some((s) => s.name === n) ? `Update ${n}` : undefined) });
    if (n) saveSongs(n, place.view, $state.snapshot(place.filter));
  }
  // --- what can be seen of it -------------------------------------------------------------------------
  let from = $state(46),
    box = $state<HTMLElement>()!,
    eye = $state<{ top: number; height: number }>();
  const settle = () => (from = Math.max(0, document.querySelector(".transport")?.getBoundingClientRect().bottom ?? 46));
  onMount(() => {
    settle();
    box.focus({ preventScroll: true });
    // The keyboard of an iPad lies over the page. What is written is answered above it.
    const v = window.visualViewport;
    if (!v) return;
    const fit = () => {
      const at = document.activeElement,
        up = !!at && box.contains(at) && v.scale < 1.05 && innerHeight - v.height > 120;
      const was = eye;
      eye = up ? { top: Math.round(v.offsetTop), height: Math.round(v.height) } : undefined;
      if (up && !was && at !== field) void tick().then(() => at.scrollIntoView({ block: "nearest" }));
    };
    v.addEventListener("resize", fit);
    v.addEventListener("scroll", fit);
    return () => (v.removeEventListener("resize", fit), v.removeEventListener("scroll", fit));
  });
  function keys(e: KeyboardEvent) {
    if (document.querySelector("dialog[open], .paper, .switcher")) return;
    if (e.key === "Escape") {
      if (trying) trying = undefined;
      else if (song || set) void back();
      else if (place.chosen) place.chosen = undefined;
      else close();
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && (e.target === field || (e.target as HTMLElement).closest?.("[data-song]"))) {
      const l = [...list!.querySelectorAll<HTMLElement>("[data-song]")],
        at = l.indexOf(e.target as HTMLElement);
      if (e.key === "ArrowUp" && at <= 0) field?.focus();
      else l[at + (e.key === "ArrowDown" ? 1 : -1)]?.focus();
    } else return;
    e.stopPropagation();
    e.preventDefault();
  }
</script>

{#snippet row(r: Row)}
  <li class={{ picked: chosen.includes(r.id), here: r.id === p.id }} style:--mark={r.said.colour ?? "transparent"} draggable={place.view !== "trash"} ondragstart={(e) => lift(e, r.id)} ondragend={() => ((carried = undefined), (over = ""))}>
    <button class="song" data-song={r.id} aria-pressed={place.chosen ? chosen.includes(r.id) : undefined} onclick={() => (place.chosen ? pick(r.id) : visit(r.id))}>
      {#if place.chosen}<span class="tick" aria-hidden="true">{chosen.includes(r.id) ? "✓" : ""}</span>{/if}
      {#if look_.gallery || r.shot}<Glyph kind="project" shot={r.shot} drawing={r.shot ? undefined : drawn("project/" + r.id)} large={look_.gallery} />{/if}
      <span class="said"><b>{r.name}</b><small>{about(r)}{#if r.id === p.id}<em>open now</em>{/if}{#if cloud.on && cloud.links[r.id]}<em class={{ off: !["synced", "sending", "fetching", "waiting", "offline"].includes(standing(r.id).is) }}>{inCloud[standing(r.id).is]}</em>{/if}</small>{#if r.said.note}<small class="note">{r.said.note}</small>{/if}</span>
      <span class="facts"><small>{facts(r)}</small><small>{r.said.status ?? ""}</small></span>
    </button>
    {#if !place.chosen}
      <span class="acts">
        {#if place.view === "trash"}<button class="bordered" onclick={() => tried(() => untrash([r.id]))}>Bring it back</button>{:else}<button class="bordered" aria-label={`Open ${r.name}`} onclick={() => open(r.id)}>Open</button>{/if}
        <button aria-label={`Preview ${r.name}`} title="Hear it by itself. What is open stays as it is" aria-pressed={trying?.id === r.id && trying.own} onclick={() => listen(r.id)}><Play /></button>
        {#if place.view !== "trash"}<button class="pin" aria-label={`Pin, ${r.name}`} title={r.pinned ? "Unpin it" : "Pin it"} aria-pressed={r.pinned} onclick={() => tried(() => say("project/" + r.id, { fav: !r.pinned }))}><Pin /></button>{/if}
      </span>
    {/if}
  </li>
{/snippet}

<svelte:window onkeydowncapture={keys} onresize={settle} />
<aside class="projects" aria-label="Projects" tabindex="-1" bind:this={box} style:top={(eye?.top ?? from) + "px"} style:height={eye && eye.height + "px"} style:bottom={eye && "auto"}>
  <div class="top">
    <button title="Everything you have kept, as you left it" onclick={() => (remember(), doors.library())}><ArrowLeft />Library</button><h1>Projects</h1><span class="grow"></span>
    <button class="new" onclick={create}><Plus />New project</button>
    <button title="One file with all of it, to keep somewhere else" onclick={() => doors.sheet({ is: "backup" })}><HardDriveDownload />Back up</button>
    {#if cloud.on}<button title="What you keep in the cloud, and how to have it on this device" onclick={() => visitCloud()}><Cloud />Your cloud</button>{/if}
    <label class="bring" title="A backup, a package or a project"><Import />Bring in<input type="file" accept=".phase,.phase-backup,.json" onchange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ""; if (f) arrive(f); }} /></label>
    <button aria-label="Close the projects" title="Close" onclick={close}><X /></button>
  </div>
  <div class="both">
    <nav aria-label="Which projects">
      {#each views as v}<button title={v.says} aria-current={!song && !set && place.view === v.view && !place.filter.folder ? "page" : undefined} onclick={() => go(v.view)}>{#if v.view === "archive"}<Archive />{:else if v.view === "trash"}<Trash2 />{:else if v.view === "pinned"}<Pin />{/if}<span>{v.name}</span><small>{counts[v.view]}</small></button>{/each}
      <div class="part"><h2>Folders</h2><button aria-label="New folder" title="New folder" onclick={makeFolder}><FolderPlus /></button></div>
      {#each folders as [f, n]}<button class={{ over: over === "f:" + f }} {...lands("f:" + f, (ids) => putIn(f, ids))} aria-current={!song && !set && place.filter.folder === f ? "page" : undefined} onclick={() => go("all", { folder: f })}><Folder /><span>{f}</span><small>{n}</small></button>{/each}
      <div class="part"><h2>Albums & Sets</h2><button aria-label="New set or album" title="New set or album" onclick={makeSet}><ListPlus /></button></div>
      {#each book().sets as s (s.id)}<button class={{ over: over === "s:" + s.id }} {...lands("s:" + s.id, (ids) => toSet(s.id, ids))} aria-current={set?.id === s.id ? "page" : undefined} onclick={() => visitSet(s.id)}><ListMusic /><span>{s.name}</span><small>{s.entries.length}</small></button>{/each}
      {#if ways.length}<div class="part"><h2>Saved views</h2></div>
        {#each ways as s (s.name)}<div class="way"><button onclick={() => (saved(s.name), list?.scrollTo(0, 0))}><Bookmark /><span>{s.name}</span></button><button aria-label={`Forget the view ${s.name}`} title="Forget it" onclick={() => dropSearch(s.name)}><X /></button></div>{/each}{/if}
    </nav>
    <div class="main">
      {#if !song && !set}
        <div class="tools">
          <label class="seek"><Search /><input type="search" placeholder="Name, note, tag, folder or track" aria-label="Find among the projects" bind:this={field} bind:value={place.filter.query} oninput={() => (place.limit = 80)} /></label>
          <button aria-label={look_.gallery ? "Show them as a list" : "Show them as pictures"} title={look_.gallery ? "Show them as a list" : "Show them as pictures"} aria-pressed={look_.gallery} onclick={() => setGallery(!look_.gallery)}>{#if look_.gallery}<List />{:else}<LayoutGrid />{/if}</button>
        </div>
        <div class="narrow">
          <select aria-label="Status" bind:value={place.filter.status}><option value="">Any status</option><option value="open">Unfinished</option>{#each statuses as s}<option>{s}</option>{/each}<option value="none">Nothing said</option></select>
          {#if tags.length}<select aria-label="Tag" bind:value={place.filter.tag}><option value="">Any tag</option>{#each tags as t}<option>{t}</option>{/each}</select>{/if}
          <select aria-label="Made in" bind:value={place.filter.type}><option value="">Code and Patch</option><option value="patch">Patch</option><option value="code">Code</option></select>
          <span class="speed" role="group" aria-label="Tempo"><input type="number" min="20" max="400" aria-label="From BPM" placeholder="from" value={place.filter.from || ""} onchange={(e) => (place.filter.from = +e.currentTarget.value || 0)} />–<input type="number" min="20" max="400" aria-label="To BPM" placeholder="to" value={place.filter.to || ""} onchange={(e) => (place.filter.to = +e.currentTarget.value || 0)} />BPM</span>
          <select aria-label="Order" bind:value={place.filter.order}>{#each Object.entries(orders) as [k, v]}<option value={k}>{v}</option>{/each}</select>
          {#if narrowed(place.filter)}<button onclick={() => (place.filter = { ...anything(), order: place.filter.order })}>Clear</button><button onclick={saveView}><Bookmark />Save this view</button>{/if}
          {#if place.filter.folder}<button aria-label="Rename the folder" title="Rename the folder" onclick={renameFolder}><Pencil /></button><button aria-label="Take away the folder" title="Take away the folder" onclick={dropFolder}><Trash2 /></button>{/if}
          <span class="grow"></span>
          <button aria-pressed={!!place.chosen} onclick={() => (place.chosen = place.chosen ? undefined : [])}>{place.chosen ? "Done" : "Choose several"}</button>
        </div>
      {/if}
      <div class="rows" bind:this={list} onscroll={remember}>
        {#if song}{#key song.id}<SongPage r={song} here={song.id === p.id} {back} listen={(v) => listen(song!.id, v)} send={() => send(["project/" + song!.id])} openSet={visitSet} gone={close} />{/key}
        {:else if set}{#key set.id}<SetPage {set} rows={all} current={p.id} {back} {listen} song={visit} gone={close} />{/key}
        {:else if !stock.ready}<p>Looking at your shelves…</p>
        {:else}
          <h2 class="sr">{place.filter.folder || views.find((v) => v.view === place.view)!.name}</h2>
          <ul class={{ gallery: look_.gallery }}>
            {#each found.slice(0, place.limit) as r, i (r.id)}
              {#if grouped && (!i || stretch(when(found[i - 1])) !== stretch(when(r)))}<li class="time"><h3>{stretch(when(r))}</h3></li>{/if}
              {@render row(r)}
            {/each}
          </ul>
          {#if found.length > place.limit}<button class="further" onclick={() => (place.limit += 80)}>Show {Math.min(80, found.length - place.limit)} more</button>{/if}
          {#if !found.length}<p class="none">{there.length ? "No project answers to that." : place.view === "pinned" ? "Press the pin on a project, and it is here and under its name at the top." : place.view === "archive" ? "What you put away lies here. It is still in its sets." : place.view === "trash" ? "The trash is empty." : place.view === "continue" ? "What you begin is here until you call it finished. Change an example, or press New project." : place.view === "examples" ? "You have changed all of them, so they are yours now. New ones are under Factory in the library." : "Nothing here yet."}{#if there.length && narrowed(place.filter)}{" "}<button class="link" onclick={() => (place.filter = { ...anything(), order: place.filter.order })}>Clear the search</button>{/if}</p>{/if}
          {#if place.view === "trash" && lost.length}
            <h3 class="lost">Versions of projects that are not here any more</h3>
            <ul>{#each lost as v (v.id)}<li><span class="said orphan"><b>{v.name}</b><small>{v.label || "Without a name"} · {ago(v.at)} · {size(v.bytes)}</small></span><span class="acts"><button class="bordered" onclick={() => tried(async () => { const id = await asNew(v.id); if (await openSong(id)) close(); })}>Open as a new project</button><button aria-label={`Delete the version of ${v.name}`} title="Delete it" onclick={async () => { if (await askSure(`Delete this version of ${v.name}?`, "It cannot be brought back.", "Delete it")) await tried(() => dropVersions([v.id])); }}><Trash2 /></button></span></li>{/each}</ul>
          {/if}
          {#if place.view === "trash" && there.length && !place.chosen}<button class="further bad" onclick={() => forGood(there.map((r) => r.id))}><Trash2 />Empty the trash</button>{/if}
        {/if}
      </div>
      {#if place.chosen && !song && !set}
        <div class="several" role="group" aria-label="With the chosen ones">
          <span role="status"><b>{chosen.length}</b> chosen{hidden ? `, ${hidden} of them not in this list` : ""}</span>
          <button onclick={() => (place.chosen = [...new Set([...chosen, ...found.map((r) => r.id)])])}>All {found.length} here</button>{#if chosen.length}<button onclick={() => (place.chosen = [])}>None</button>{/if}
          <span class="line"></span>
          {#if place.view === "trash"}
            <button class="bordered" disabled={!chosen.length} onclick={() => away(async (ids) => (await untrash(ids), tell(`${said(ids.length)} back.`)))}>Bring back</button>
            <button class="bordered bad" disabled={!chosen.length} onclick={() => forGood(chosen)}><Trash2 />Delete for good</button>
          {:else}
            <select aria-label="Put in a folder" disabled={!chosen.length} value="" onchange={(e) => { const s = e.currentTarget, to = s.value; s.value = ""; if (to) void putIn(to); }}><option value="">Folder…</option>{#each stock.folders as f}<option>{f}</option>{/each}<option value="-">No folder</option><option value="+">New folder…</option></select>
            <select aria-label="Say how far they have come" disabled={!chosen.length} value="" onchange={(e) => { const s = e.currentTarget, to = s.value; s.value = ""; const ids = chosen; if (to) void tried(async () => (await mark(ids, { status: to === "-" ? undefined : (to as (typeof statuses)[number]) }), tell(`${said(ids.length)}: ${to === "-" ? "nothing said" : to}.`))); }}><option value="">Status…</option>{#each statuses as s}<option>{s}</option>{/each}<option value="-">Nothing said</option></select>
            <select aria-label="Put in a set" disabled={!chosen.length} value="" onchange={(e) => { const s = e.currentTarget, to = s.value; s.value = ""; if (to) void toSet(to); }}><option value="">Set…</option>{#each book().sets as s (s.id)}<option value={s.id}>{s.name}</option>{/each}<option value="+">New set or album…</option></select>
            <button disabled={!chosen.length} onclick={tagged}><Tag />Tag</button>
            <button disabled={!chosen.length} onclick={() => doors.sheet({ is: "backup", ids: chosen })}><HardDriveDownload />Back up</button>
            <button disabled={!chosen.length} onclick={() => away((ids) => archive(ids, place.view !== "archive"))}><Archive />{place.view === "archive" ? "Out of the archive" : "Archive"}</button>
            <button disabled={!chosen.length} onclick={() => away(trash)}><Trash2 />Trash</button>
          {/if}
        </div>
      {/if}
      {#if trying}{const t = $derived(trying)}{#key t.key}<Listen name={t.name} data={t.data} guest={t.guest} stop={() => (trying = undefined)} open={t.own && t.id !== p.id && !all.find((r) => r.id === t.id)?.said.trashed ? () => open(t.id) : undefined} />{/key}{/if}
    </div>
  </div>
</aside>

<style>
  .projects {
    position: fixed;
    z-index: 31;
    left: 0;
    bottom: 0;
    display: flex;
    flex-direction: column;
    width: min(1080px, 100vw);
    background: var(--panel);
    border-right: 2px solid var(--ink);
    outline: none;
    font: 12.5px var(--ui);
  }
  .top {
    display: flex;
    align-items: center;
    flex: none;
    gap: 2px;
    padding: 5px 8px 5px 10px;
    border-bottom: 1px solid var(--line);
  }
  .top button,
  .bring {
    min-height: 42px;
  }
  h1 {
    margin: 0 0 0 8px;
    font: 800 22px/1 var(--display);
  }
  .new {
    color: var(--ink);
    font-weight: 650;
  }
  .grow {
    flex: 1;
  }
  .bring {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 9px;
    color: var(--soft);
    cursor: pointer;
  }
  .bring input {
    position: absolute;
    inset: 0;
    width: 100%;
    opacity: 0;
    cursor: pointer;
  }
  .bring:focus-within {
    outline: 2px solid var(--accent);
  }
  .both {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  nav {
    flex: none;
    width: 208px;
    padding: 8px 0 20px;
    overflow: auto;
    overscroll-behavior: contain;
    border-right: 1px solid var(--line);
  }
  nav button {
    width: 100%;
    min-height: 40px;
    justify-content: start;
    padding: 0 12px;
  }
  nav span {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    text-align: left;
  }
  nav small {
    color: var(--sub);
  }
  nav [aria-current],
  nav [aria-current]:hover:hover {
    color: var(--bg);
    background: var(--ink);
  }
  nav [aria-current] small {
    color: inherit;
  }
  nav .over {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  .part {
    display: flex;
    align-items: center;
    padding: 12px 0 0 12px;
  }
  .part h2 {
    flex: 1;
    font: 600 11px var(--ui);
    color: var(--sub);
  }
  .part button,
  .way button + button {
    flex: none;
    width: 44px;
    justify-content: center;
    padding: 0;
  }
  .way {
    display: flex;
  }
  .way button:first-child {
    flex: 1;
    min-width: 0;
  }
  .main {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  .tools {
    display: flex;
    flex: none;
    gap: 6px;
    padding: 10px 12px 0 14px;
  }
  .tools button {
    width: 44px;
  }
  .seek {
    display: flex;
    align-items: center;
    flex: 1;
    gap: 9px;
    min-width: 0;
    height: 44px;
    padding: 0 12px;
    background: var(--lift);
    color: var(--sub);
  }
  .seek input {
    flex: 1;
    min-width: 0;
    height: 100%;
    color: var(--ink);
    background: none;
    border: 0;
    outline: none;
    font: 16px var(--ui);
  }
  .seek:focus-within {
    outline: 1px solid var(--ink);
  }
  .narrow,
  .several {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    flex: none;
    gap: 2px 6px;
    padding: 6px 12px 6px 14px;
  }
  .narrow button,
  .several button {
    min-height: 40px;
  }
  .narrow select,
  .several select {
    min-width: 0;
    max-width: 150px;
    min-height: 40px;
    font: 12px var(--ui);
  }
  .narrow [aria-pressed="true"],
  .tools [aria-pressed="true"] {
    color: var(--bg);
    background: var(--ink);
  }
  .speed {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-right: 8px;
    color: var(--sub);
  }
  .speed input {
    width: 52px;
    height: 32px;
    padding: 0 4px;
    color: var(--ink);
    background: var(--bg);
    border: 1px solid var(--line);
    font: 12px var(--ui);
    text-align: center;
  }
  @media (pointer: coarse) {
    .speed input {
      height: 40px;
      font-size: 16px;
    }
  }
  .rows {
    flex: 1;
    min-height: 0;
    padding: 4px 14px 24px;
    overflow: auto;
    overscroll-behavior: contain;
  }
  ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    min-width: 0;
    border-left: 4px solid var(--mark);
    border-bottom: 1px solid var(--line);
  }
  li.time {
    border: 0;
    padding: 14px 0 4px 4px;
  }
  h3 {
    font: 700 14px/1.2 var(--display);
    letter-spacing: 0;
  }
  .song {
    flex: 1;
    justify-content: start;
    min-width: 0;
    min-height: 52px;
    padding: 5px 8px;
    gap: 12px;
    text-align: left;
  }
  .song :global(.glyph:not(.large)) {
    width: 50px;
    height: 34px;
  }
  .said,
  .facts {
    display: grid;
    min-width: 0;
  }
  .said {
    flex: 1;
  }
  .said > * {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .said b {
    font-weight: 650;
    font-size: 14px;
    line-height: 1.35;
    color: var(--ink);
  }
  small {
    font-size: 11.5px;
    line-height: 1.45;
    color: var(--sub);
  }
  .note {
    color: var(--soft);
  }
  em {
    margin-left: 8px;
    font-style: normal;
    color: var(--accent);
  }
  .facts {
    flex: none;
    width: 172px;
    text-align: right;
  }
  .facts small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .acts {
    display: flex;
    flex: none;
  }
  .acts button {
    min-width: 44px;
    min-height: 44px;
  }
  .acts [aria-pressed="true"] {
    color: var(--accent);
  }
  .acts [aria-pressed="true"] :global(svg) {
    fill: currentColor;
  }
  .tick {
    display: grid;
    place-items: center;
    flex: none;
    width: 22px;
    height: 22px;
    border: 1px solid var(--edge);
  }
  .picked .tick {
    color: var(--bg);
    background: var(--ink);
  }
  .picked {
    background: var(--lift);
  }
  .gallery {
    grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
    gap: 10px;
  }
  .gallery .time {
    grid-column: 1 / -1;
  }
  .gallery li:not(.time) {
    flex-wrap: wrap;
    align-content: start;
    border-bottom: 0;
    background: var(--bg);
  }
  .gallery .song {
    flex: 1 0 100%;
    flex-direction: column;
    align-items: stretch;
    gap: 5px;
    padding: 0 0 4px;
  }
  .gallery .said,
  .gallery .facts {
    flex: none;
    width: auto;
    padding: 0 9px;
    text-align: left;
  }
  .gallery .acts {
    width: 100%;
  }
  .gallery .acts .bordered {
    flex: 1;
  }
  .several {
    border-top: 2px solid var(--ink);
  }
  .several select {
    max-width: 104px;
  }
  .line {
    width: 1px;
    height: 24px;
    background: var(--line);
  }
  .further {
    width: 100%;
    min-height: 46px;
    margin-top: 10px;
    border: 1px solid var(--line);
  }
  .bad {
    color: var(--bad);
  }
  .lost {
    margin: 22px 0 4px;
  }
  .orphan {
    padding: 8px;
  }
  .none {
    padding: 22px 6px;
    color: var(--sub);
    line-height: 1.6;
  }
  .link {
    display: inline;
    padding: 0;
    color: var(--ink);
    text-decoration: underline;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
  }
  button:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  @media (max-width: 860px) {
    nav {
      width: 168px;
    }
    .facts {
      width: 140px;
    }
  }
  /* A phone held upright. Everything above is reached, and the lists are a row to draw sideways. */
  @media (max-width: 620px) {
    .top {
      flex-wrap: wrap;
    }
    .top > button:last-child {
      order: -1;
      margin-left: auto;
    }
    .top > button:first-child,
    .top h1 {
      order: -2;
    }
    .top .grow {
      display: none;
    }
    .both {
      flex-direction: column;
    }
    .main {
      min-height: 0;
    }
    nav {
      display: flex;
      flex: none;
      align-items: center;
      width: auto;
      overflow: auto hidden;
      border-right: 0;
      border-bottom: 1px solid var(--line);
    }
    nav > button,
    nav > div {
      flex: none;
      width: auto;
      padding-top: 0;
    }
    .facts {
      display: none;
    }
  }
</style>
