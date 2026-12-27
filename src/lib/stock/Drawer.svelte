<script lang="ts">
  // The library, beside whatever is open. A press shows a thing, and it can be
  // dragged into the patch, or sent there with a press for those who have no mouse.
  import { onMount, tick, untrack } from "svelte";
  import { ArrowLeft, Copy, Download, Folder, FolderPlus, Import, Pencil, Plus, Search, Star, Trash2, X } from "lucide-svelte";
  import { adoptClip, clipFile, clips } from "../clips.svelte";
  import { atHand } from "../library";
  import { adoptModel } from "../models.svelte";
  import { adopt, own } from "../own.svelte";
  import { adoptPhoto, photos } from "../photos.svelte";
  import { link } from "../panel/link";
  import { groupOf } from "../portable/portable";
  import type { Project } from "../projects";
  import { askName, askSure } from "../question.svelte";
  import Glyph from "./Glyph.svelte";
  import Exchange from "../exchange/Exchange.svelte";
  import { cameFrom } from "../exchange/client.svelte";
  import type { Coming } from "./package";
  import Try from "./Try.svelte";
  import { isFile, kindOf, kinds, welcomed, writtenIn, type FileKind, type Kind, type Made } from "./kinds";
  import { licences } from "./licences";
  import { needsOf } from "./needs";
  import { panelInWords, projectInWords, rulesInWords, ways, type Way } from "./place";
  import { bytesOf, copiesOf, dataOf, duplicate, folder, itemOf, keep, refold, refresh, relink, remove, rename, restoreStock, say, shotOf, stock, studio, taken, unfold, usersOf, visible, type Item, type Notes, type Origin } from "./stock.svelte";
  import { parcelOf } from "./tryout";
  let {
    p, close, go, send, arrive, quiet, playing, start = "", found: linked = "", wanted,
  }: {
    p: Project;
    close: () => void;
    /** Take it where it was sent. Answers with what went wrong, if anything did. */
    go: (way: Way["to"], item: { kind: Kind; data: any; name: string }) => Promise<string | void>;
    /** Make a package of these. */
    send: (keys: string[]) => void;
    /** A file that may be a package. */
    arrive: (file: File) => void;
    /** Stop the music in the studio, so that the two are not heard at once. */
    quiet: () => void;
    /** The studio plays. */
    playing: boolean;
    /** Show this one from the start. */
    start?: string;
    /** Show this one on the Exchange. */
    found?: string;
    /** Something on the Exchange is to be taken in. */
    wanted: (bytes: Uint8Array<ArrayBuffer>, origin: (c: Coming) => Origin, name: string) => void;
  } = $props();
  // svelte-ignore state_referenced_locally
  let out = $state(!!linked),
    // svelte-ignore state_referenced_locally
    there = $state(linked),
    shelf = $state<Exchange>();
  let query = $state(""),
    kind = $state<Kind | "all" | "fav">("all"),
    where = $state(""),
    tag = $state(""),
    // svelte-ignore state_referenced_locally
    open = $state(start),
    trying = $state(false),
    notice = $state(""),
    several = $state<string[]>(),
    limit = $state(60),
    more = $state(false);
  let list = $state<HTMLElement>();
  onMount(() => void restoreStock().then(refresh));
  // Projects are made and named elsewhere too.
  $effect(() => {
    studio.projects().map((k) => k.name + k.id).join();
    untrack(() => stock.ready && refresh());
  });
  const words = $derived(query.toLowerCase().split(/\s+/).filter(Boolean));
  const all = $derived(stock.items.filter((i) => !i.notes.hidden));
  const tags = $derived([...new Set(all.flatMap((i) => i.notes.tags))].sort());
  const here = (i: Item, k: typeof kind) => k === "all" || (k === "fav" ? !!i.notes.fav : i.kind === k);
  const found = $derived(
    all
      .filter((i) => here(i, kind) && (!where || i.notes.folder === where) && (!tag || i.notes.tags.includes(tag)))
      .filter((i) => { const text = [i.name, i.notes.by, i.notes.origin?.by, kindOf(i.kind).title, ...i.notes.tags, i.notes.about].join(" ").toLowerCase(); return words.every((w) => text.includes(w)); })
      .sort((a, b) => +!!b.notes.fav - +!!a.notes.fav || (b.notes.changed ?? 0) - (a.notes.changed ?? 0) || a.name.localeCompare(b.name)),
  );
  const it = $derived(open ? stock.items.find((i) => i.key === open) : undefined);
  const data = $derived((stock.turn, it && !isFile(it.kind) ? dataOf(it.key) : undefined));
  const needs = $derived(it && (isFile(it.kind) || data) ? needsOf(it.kind, data, it.id === it.name || isFile(it.kind) ? it.id : it.name) : undefined);
  const lookOf = (i: Item) => (i.kind === "portable" ? groupOf(dataOf(i.key).patch).look : undefined);
  const tell = (text: string) => (notice = text);
  const tried = async (run: () => Promise<unknown>) => {
    try {
      await run();
    } catch (e) {
      tell(e instanceof Error ? e.message : String(e));
    }
  };
  $effect(() => void (playing && untrack(() => (trying = false))));
  function show(key: string) {
    open = key;
    trying = false;
    notice = "";
    more = false;
    tick().then(() => list?.scrollTo(0, 0));
  }
  // --- into the project ---------------------------------------------------------------
  /** Code from somebody else runs as soon as it plays, so somebody has to have seen it. */
  async function welcome(i: Item, d: any): Promise<any | undefined> {
    if (!i.notes.guest) return d;
    const text = writtenIn(i.kind, d, i.name).filter((w) => !w.glsl).map((w) => `${w.by}:\n${w.text}`).join("\n\n");
    if (!(await askSure(`${i.name} has code of its own`, "It runs in this browser when you play it, and it can reach everything Phase keeps here. Go on only if you trust whoever made it.\n\n" + text.slice(0, 900) + (text.length > 900 ? "\n…" : ""), "I trust it"))) return;
    await say(i.key, { guest: undefined });
    return welcomed(i.kind as Made, d);
  }
  async function place(i: Item, way: Way["to"]) {
    const d = await welcome(i, isFile(i.kind) ? undefined : dataOf(i.key));
    if (!isFile(i.kind) && !d) return;
    trying = false;
    await tried(async () => {
      const wrong = await go(way, { kind: i.kind, data: d, name: isFile(i.kind) ? i.id : i.name });
      if (wrong) tell(wrong);
      else if (window.innerWidth < 900) close();
    });
  }
  // --- held by a finger -----------------------------------------------------------------
  let held: { i: Item; id: number; x: number; y: number } | undefined,
    ghost = $state.raw<{ i: Item; x: number; y: number; fits: boolean }>(),
    dragged = false;
  function grab(e: PointerEvent, i: Item) {
    if (e.button) return;
    dragged = false;
    held = { i, id: e.pointerId, x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  const canGo = (i: Item) => !["project", "panel"].includes(i.kind) && !!link.take;
  let panelBox = $state<HTMLElement>(),
    from = $state(46);
  // Play and Stop stay in sight above it.
  const settle = () => (from = Math.max(0, document.querySelector(".transport")?.getBoundingClientRect().bottom ?? 46));
  onMount(settle);
  function move(e: PointerEvent) {
    if (held?.id !== e.pointerId) return;
    if (!ghost && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 7) return;
    dragged = true;
    const outside = e.clientX > (panelBox?.getBoundingClientRect().right ?? 0);
    ghost = { i: held.i, x: e.clientX, y: e.clientY, fits: canGo(held.i) && outside && !!link.over?.(e) };
  }
  async function letGo(e: PointerEvent, take = true) {
    if (held?.id !== e.pointerId) return;
    const { i } = held,
      was = ghost,
      outside = e.clientX > (panelBox?.getBoundingClientRect().right ?? 0);
    held = ghost = undefined;
    link.over?.(undefined);
    if (!take || !was || !outside) return;
    if (was.fits) {
      const d = await welcome(i, isFile(i.kind) ? undefined : dataOf(i.key));
      if (isFile(i.kind) || d) link.take?.(i.kind, d, isFile(i.kind) ? i.id : i.name, e);
    } else {
      const not = ways(i.kind, p)[0].not;
      show(i.key);
      tell(not ? `${not} Start a project with it instead.` : i.kind === "project" ? "A project is opened, and not put in another one." : i.kind === "panel" ? "A panel is not a module. Press “Use it for this project”." : "Open Patch first, and let go of it there.");
    }
  }
  const press = (i: Item) => (dragged ? (dragged = false) : several ? (several = several.includes(i.key) ? several.filter((k) => k !== i.key) : [...several, i.key]) : show(i.key));
  // --- what is said about it --------------------------------------------------------------
  const note = (more: Partial<Notes>) => it && tried(() => say(it.key, more));
  async function name() {
    if (!it) return;
    const i = it,
      next = await askName(`Rename ${i.name}`, i.name, { yes: "Rename", wrong: (n) => (!isFile(i.kind) && !["project", "portable"].includes(i.kind) && taken(i.kind, n, i.key) ? "There is one with that name already." : undefined) });
    if (next) await tried(async () => (open = await rename(i.key, next)));
  }
  async function gone() {
    if (!it) return;
    const i = it;
    if (isFile(i.kind)) {
      const users = usersOf(i.kind as FileKind, i.id).filter((u) => !itemOf(u.key)?.notes.hidden);
      if (users.length) {
        const names = users.slice(0, 6).map((u) => `${u.name} (${kindOf(u.kind).title.toLowerCase()})`).join(", ") + (users.length > 6 ? ` and ${users.length - 6} more` : "");
        if (!(await askSure(`Take ${i.name} out of the library?`, `${names} ${users.length === 1 ? "plays" : "play"} it. The file stays in this browser for ${users.length === 1 ? "it" : "them"}, so nothing goes silent. It is only not listed here any more.`, "Take it out", false))) return;
        await tried(() => remove(i.key, false));
        return (open = "");
      }
    }
    const copies = i.kind === "portable" ? copiesOf(i.id) : [];
    const text =
      i.kind === "project" ? "It is removed from this browser and cannot be brought back. Make a package of it first if you may want it again."
      : isFile(i.kind) ? "Nothing in this browser plays it. It cannot be brought back."
      : copies.length ? `${copies.map((c) => c.name).join(", ")} ${copies.length === 1 ? "has a copy of its own and keeps it" : "have copies of their own and keep them"}. This one cannot be brought back.`
      : "Projects that have it keep the copy they have. This one cannot be brought back.";
    if (!(await askSure(`Delete ${i.name}?`, text, "Delete"))) return;
    await tried(async () => {
      await remove(i.key);
      open = "";
    });
  }
  // --- lost files ---------------------------------------------------------------------------
  function choose(accept: string, then: (f: File) => Promise<unknown>) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => input.files?.[0] && void tried(() => then(input.files![0]));
    input.click();
  }
  const accepts = { sound: "audio/*", picture: "image/*", film: "video/*", model: ".glb" };
  const take = (k: FileKind, f: File) => (k === "sound" ? adopt(f) : k === "picture" ? adoptPhoto(f, clips.names) : k === "film" ? adoptClip(f, photos.names) : adoptModel(f));
  function find(n: { kind: FileKind; key: string }) {
    const key = it!.key;
    choose(accepts[n.kind], async (f) => {
      const to = await take(n.kind, f);
      await relink(key, { [n.key]: to });
      tell(`${to.replace(/^own_/, "")} is played in its place.`);
    });
  }
  const others = (k: FileKind) => stock.items.filter((i) => i.kind === k);
  // --- more of them ---------------------------------------------------------------------------
  async function bring(e: Event & { currentTarget: HTMLInputElement }) {
    const files = [...(e.currentTarget.files ?? [])];
    e.currentTarget.value = "";
    for (const f of files) {
      if (/\.(phase|json)$/i.test(f.name)) return arrive(f);
      await tried(async () => {
        const k: FileKind = clipFile(f) ? "film" : /\.glb$/i.test(f.name) ? "model" : f.type.startsWith("image/") ? "picture" : "sound",
          to = await take(k, f);
        await say(`${k}/${to}`, { changed: Date.now(), ...(where ? { folder: where } : {}), hidden: undefined });
        show(`${k}/${to}`);
      });
    }
  }
  const panelHere = $derived(p.surface?.controls.length);
  let keeping = $state(false);
  const chosen = () => link.chosen?.();
  async function keepPanel() {
    keeping = false;
    const surface = $state.snapshot(p.surface)!;
    const to = await link.keep?.("panel", { name: "", surface, bpm: p.bpm, ...(p.patch && p.patch.code === p.code ? { patch: $state.snapshot(p.patch) } : {}) }, p.name);
    if (to) show("panel/" + to);
  }
  async function newFolder() {
    const n = await askName("New folder", "", { yes: "Make it" });
    if (n) await tried(async () => { await folder(n); where = n; });
  }
  async function renameFolder() {
    const was = where,
      n = await askName(`Rename ${was}`, was, { yes: "Rename" });
    if (n) await tried(async () => { await refold(was, n); where = n; });
  }
  async function dropFolder() {
    if (!(await askSure(`Take away the folder ${where}?`, "What is in it stays in the library.", "Take away", false))) return;
    await tried(async () => { await unfold(where); where = ""; });
  }
  const inWords = $derived(!it || !data ? [] : it.kind === "logic" ? rulesInWords(data) : it.kind === "panel" ? panelInWords(data) : it.kind === "project" ? projectInWords(data) : []);
  let picture = $state("");
  $effect(() => {
    const i = it;
    picture = "";
    if (i?.kind !== "picture" && i?.kind !== "film") return;
    let url = "",
      off = false;
    void bytesOf(i.kind, i.id).then((f) => { if (f && !off) picture = url = URL.createObjectURL(new Blob([f.data], { type: f.type })); });
    return () => ((off = true), url && URL.revokeObjectURL(url));
  });
  function keys(e: KeyboardEvent) {
    if (e.key !== "Escape" || document.querySelector("dialog[open], .paper")) return;
    if (ghost) (held = ghost = undefined), link.over?.(undefined);
    else if (open) open = "";
    else if (out && shelf?.back()) void 0;
    else close();
    e.stopPropagation();
    e.preventDefault();
  }
</script>

{#snippet row(i: Item)}
  <li>
    <button class={["row", { chosen: several?.includes(i.key) }]} aria-pressed={several ? several.includes(i.key) : undefined} onpointerdown={(e) => grab(e, i)} onpointermove={move} onpointerup={(e) => letGo(e)} onpointercancel={(e) => letGo(e, false)} onclick={() => press(i)}>
      <Glyph kind={i.kind} shot={shotOf(i)} look={lookOf(i)} />
      <span class="said"><b>{i.name}</b><small>{kindOf(i.kind).title}{i.notes.by ? " · " + i.notes.by : i.notes.origin?.by ? " · " + i.notes.origin.by : ""}{i.notes.folder && !where ? " · " + i.notes.folder : ""}</small></span>
    </button>
    <button class={["star", { on: i.notes.fav }]} title={i.notes.fav ? "Not a favourite any more" : "Make it a favourite"} aria-label={`Favourite, ${i.name}`} aria-pressed={!!i.notes.fav} onclick={() => tried(() => say(i.key, { fav: !i.notes.fav }))}><Star /></button>
  </li>
{/snippet}

<svelte:window onkeydowncapture={keys} onresize={settle} />
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<aside class="stock" aria-label="Library" bind:this={panelBox} style:top={from + "px"}>
  <div class="top">
    {#if it}<button class="back" onclick={() => ((open = ""), (trying = false), (notice = ""))}><ArrowLeft />Library</button>{:else}<h2 class="sr">Library</h2><button class="tab" aria-pressed={!out} onclick={() => (out = false)}>Library</button><button class="tab" aria-pressed={out} onclick={() => (out ? shelf?.back() : (out = true))}>Exchange</button>{/if}
    <span class="grow"></span>
    {#if !it && !out}
      <span class="holds"><button aria-expanded={keeping} title="Keep something from this project" onclick={() => (keeping = !keeping)}><Plus />Keep</button>
        {#if keeping}{const c = $derived(chosen())}<div class="menu keepers"><button disabled={!c} onclick={() => ((keeping = false), c?.keep())}>{c ? `“${c.name}” from the patch` : "Choose something in Patch to keep it"}</button><button disabled={!panelHere} onclick={keepPanel}>{panelHere ? "The panel of this project" : "This project has no panel"}</button></div>{/if}
      </span>
      <label class="bring" title="A package, a portable, a project, a sound, a picture, a film or a model"><Import />Bring in<input type="file" multiple accept=".phase,.json,.glb,audio/*,image/*,video/*" onchange={bring} /></label>
    {/if}
    <button aria-label="Close the library" title="Close" onclick={close}><X /></button>
  </div>
  {#if out && !it}
    <Exchange bind:this={shelf} start={there} {playing} {quiet} take={wanted} version={(key) => send([key])} />
  {:else}
  {#if !it}
    <label class="seek"><Search /><input type="search" placeholder="Find by name, maker or tag" aria-label="Find in the library" bind:value={query} /></label>
    <div class="sorts" role="group" aria-label="Kind">
      <button aria-pressed={kind === "all"} onclick={() => (kind = "all")}>All<small>{all.length}</small></button>
      <button aria-pressed={kind === "fav"} onclick={() => (kind = "fav")}>Favourites<small>{all.filter((i) => i.notes.fav).length}</small></button>
      {#each kinds as k}{const n = $derived(all.filter((i) => i.kind === k.kind).length)}{#if n || kind === k.kind}<button aria-pressed={kind === k.kind} title={k.says} onclick={() => (kind = k.kind)}>{k.many}<small>{n}</small></button>{/if}{/each}
    </div>
    <div class="places">
      <Folder /><select aria-label="Folder" bind:value={where}><option value="">Every folder</option>{#each stock.folders as f}<option>{f}</option>{/each}</select>
      {#if where}<button aria-label="Rename the folder" title="Rename the folder" onclick={renameFolder}><Pencil /></button><button aria-label="Take away the folder" title="Take away the folder" onclick={dropFolder}><Trash2 /></button>{/if}
      <button aria-label="New folder" title="New folder" onclick={newFolder}><FolderPlus /></button>
      {#if tags.length}<select aria-label="Tag" bind:value={tag}><option value="">Any tag</option>{#each tags as t}<option>{t}</option>{/each}</select>{/if}
      <span class="grow"></span>
      <button aria-pressed={!!several} onclick={() => (several = several ? undefined : [])}>{several ? "Done" : "Choose several"}</button>
    </div>
  {/if}
  <div class="rows" bind:this={list}>
    {#if notice}<p class="notice" role="status">{notice}</p>{/if}
    {#if !stock.ready}<p>Looking at your shelves…</p>
    {:else if it}
      {#key it.key}
        <div class="card">
          <div class="who"><Glyph kind={it.kind} shot={shotOf(it)} look={lookOf(it)} /><div><h3>{it.name}</h3><small>{kindOf(it.kind).title}{it.notes.by ? " by " + it.notes.by : ""}{it.notes.version !== "1" ? " · version " + it.notes.version : ""}</small></div>
            <button class={["star", { on: it.notes.fav }]} aria-label="Favourite" aria-pressed={!!it.notes.fav} title="Favourite" onclick={() => note({ fav: !it!.notes.fav })}><Star /></button></div>
          {#if it.notes.about}<p>{it.notes.about}</p>{/if}
          {#if it.notes.how}<p><b>How to play it.</b> {it.notes.how}</p>{/if}
          {#if it.kind === "picture" && picture}<img class="large" src={picture} alt={it.name} />
          {:else if it.kind === "film" && picture}<!-- svelte-ignore a11y_media_has_caption --><video class="large" src={picture} controls playsinline></video>
          {:else if trying && needs}
            {const i = $derived(it)}
            <Try name={i.name} shot={["project", "shader", "world", "model", "panel"].includes(i.kind) && !shotOf(i) ? (d) => void say(i.key, { shot: d }).catch(() => {}) : undefined} load={() => parcelOf(i.kind, data, isFile(i.kind) ? i.id : i.name, needs!, bytesOf, { by: i.notes.by }, atHand)} />
            <small>It plays on its own here, and has not touched your project.</small>
          {/if}
          <div class="does">
            {#if it.kind !== "picture" && it.kind !== "film"}<button class="bordered" aria-pressed={trying} onclick={() => { if (!trying) quiet(); trying = !trying; }}>{trying ? "Stop trying it" : "Try it"}</button>{/if}
            {#each ways(it.kind, p) as w (w.to)}<button class={["bordered", { strong: w === ways(it!.kind, p)[0] || !w.not }]} disabled={!!w.not} onclick={() => place(it!, w.to)}>{w.label}</button>{/each}
          </div>
          {#each ways(it.kind, p).filter((w) => w.not) as w}<p class="warn">{w.not}</p>{/each}
          {#if it.notes.guest}<p class="warn">It has code that somebody else wrote. You are asked before it runs in your project. When you try it here it runs behind glass.</p>{/if}
          {#if inWords.length}<ul class="words">{#each inWords.slice(0, more ? 200 : 8) as w}<li>{w}</li>{/each}</ul>{#if inWords.length > 8 && !more}<button onclick={() => (more = true)}>Show all {inWords.length}</button>{/if}{/if}
          {#if needs && !isFile(it.kind) && (needs.files.length || needs.library.length || needs.requests.length)}
            <h4>What it needs</h4>
            {#each needs.files as f (f.key)}
              <div class={["need", { bad: f.missing }]}><b>{f.notes.title || f.name.replace(/^own_/, "")}</b><small>{kindOf(f.kind).title}, {f.by.join(", ")}{f.missing ? ". It is not in this browser, so " + (f.kind === "sound" ? "it is silent." : "it is empty.") : ""}</small>
                <button onclick={() => find(f)}>{f.missing ? "Find the file" : "Use another file"}</button>
                {#if others(f.kind).length > (f.missing ? 0 : 1)}<select aria-label={"Use another for " + f.name} value="" onchange={(e) => { const to = e.currentTarget.value; if (to) void tried(() => relink(it!.key, { [f.key]: to })); }}><option value="">Use one of yours…</option>{#each others(f.kind).filter((o) => o.id !== f.name) as o}<option value={o.id}>{o.name}</option>{/each}</select>{/if}</div>
            {/each}
            {#if needs.library.length}<p>From the free sound library: {needs.library.map((l) => l.name).join(", ")}.</p>{/if}
            {#each needs.requests as r}<p class="warn">Asks for {r}</p>{/each}
          {/if}
          <div class="tasks">
            <button onclick={name}><Pencil />Rename</button>
            {#if !isFile(it.kind)}<button onclick={() => tried(async () => show(await duplicate(it!.key)))}><Copy />Duplicate</button>{/if}
            <button onclick={() => send([it!.key])}><Download />Make a package</button>
            <button onclick={gone}><Trash2 />Delete</button>
          </div>
          <h4>What is said about it</h4>
          <div class="form">
            <label>Made by<input maxlength="80" value={it.notes.by} placeholder="Nobody is named unless you write it" onchange={(e) => note({ by: e.currentTarget.value })} /></label>
            <label>Version<input maxlength="20" value={it.notes.version} onchange={(e) => note({ version: e.currentTarget.value })} /></label>
            <label>Folder<select aria-label="Folder" value={it.notes.folder} onchange={(e) => note({ folder: e.currentTarget.value })}><option value="">None</option>{#each stock.folders as f}<option>{f}</option>{/each}</select></label>
            <label>Tags<input value={it.notes.tags.join(", ")} placeholder="dark, slow" onchange={(e) => note({ tags: e.currentTarget.value.split(",") })} /></label>
            <label class="broad">What others may do with it<select value={it.notes.licence} onchange={(e) => note({ licence: e.currentTarget.value })}><option value="">Not said</option>{#each licences as l}<option value={l.name}>{l.name}: {l.says}</option>{/each}</select></label>
            <label class="broad">Credits<textarea rows="2" maxlength="1000" value={it.notes.credit} onchange={(e) => note({ credit: e.currentTarget.value })}></textarea></label>
            <label class="broad">What it is<textarea rows="2" maxlength="1000" value={it.notes.about} onchange={(e) => note({ about: e.currentTarget.value })}></textarea></label>
            <label class="broad">How to play it<textarea rows="2" maxlength="2000" value={it.notes.how} onchange={(e) => note({ how: e.currentTarget.value })}></textarea></label>
          </div>
          {#if it.notes.origin}<p>Made from <b>{it.notes.origin.name}</b>{it.notes.origin.by ? " by " + it.notes.origin.by : ""}{it.notes.origin.licence ? ", " + it.notes.origin.licence : ""}.{#if cameFrom(it.notes.origin.url)} <button class="link" onclick={() => { there = cameFrom(it!.notes.origin!.url)!; open = ""; out = true; }}>See it on the Exchange</button>{:else if it.notes.origin.url} <a href={it.notes.origin.url} target="_blank" rel="noreferrer">See the first one</a>{/if}</p>{/if}
        </div>
      {/key}
    {:else}
      <ul class="all">{#each found.slice(0, limit) as i (i.key)}{@render row(i)}{/each}</ul>
      {#if found.length > limit}<button class="further" onclick={() => (limit += 60)}>Show {Math.min(60, found.length - limit)} more</button>{/if}
      {#if all.length > 1 && !query && !tag && !where && kind === "all"}<button class="further" title="One file with all of it, to keep somewhere else. Bring it in to have it back" onclick={() => send(all.map((i) => i.key))}>Save a copy of everything</button>{/if}
      {#if !found.length}<p class="none">{kind === "fav" && !query ? "Press the star on something, and it is here." : all.length && (query || tag || where || kind !== "all") ? "Nothing here answers to that." : "Nothing is kept yet."}</p>{/if}
    {/if}
  </div>
  {#if several && !it}<div class="chosen-bar"><small>{several.length} chosen</small><span class="grow"></span><button class="bordered" onclick={() => (several = found.map((i) => i.key))}>All of these</button><button class="bordered strong" disabled={!several.length} onclick={() => send(several!)}><Download />Make a package</button></div>
  {:else if !it}<p class="hint">Press one to see it, or drag it into the patch.</p>{/if}
  {/if}
</aside>
{#if ghost}<div class={["ghost", { fits: ghost.fits }]} style:left={ghost.x + "px"} style:top={ghost.y + "px"}><Glyph kind={ghost.i.kind} shot={shotOf(ghost.i)} look={lookOf(ghost.i)} /><b>{ghost.i.name}</b></div>{/if}

<style>
  .stock {
    position: fixed;
    z-index: 31;
    left: 0;
    bottom: 0;
    display: flex;
    flex-direction: column;
    width: min(430px, 100vw);
    background: var(--panel);
    border-right: 2px solid var(--ink);
    font: 12px var(--ui);
  }
  .top,
  .places,
  .chosen-bar {
    display: flex;
    align-items: center;
    flex: none;
    gap: 2px;
    padding: 6px 8px 6px 14px;
  }
  .top .back {
    margin-left: -8px;
  }
  h2 {
    font: 800 24px/1 var(--display);
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
  }
  .tab {
    padding: 4px 10px 4px 0;
    font: 800 20px/1 var(--display);
    color: var(--faint);
  }
  .tab[aria-pressed="true"],
  .tab:hover:hover {
    color: var(--ink);
    background: none;
  }
  .link {
    padding: 0;
    color: var(--ink);
    text-decoration: underline;
  }
  h3 {
    font: 750 20px/1.15 var(--display);
    overflow-wrap: anywhere;
  }
  h4 {
    margin-top: 8px;
    font: 750 14px/1.2 var(--display);
  }
  .grow {
    flex: 1;
  }
  .bring {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 9px;
    color: var(--soft);
    font-size: 12.5px;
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
  .holds {
    position: relative;
  }
  .keepers {
    position: absolute;
    right: 0;
    top: 36px;
    width: 270px;
  }
  .keepers button {
    white-space: normal;
    text-align: left;
    justify-content: start;
  }
  .seek {
    display: flex;
    align-items: center;
    flex: none;
    gap: 9px;
    margin: 0 14px;
    padding: 0 11px;
    height: 40px;
    background: var(--lift);
    color: var(--sub);
  }
  .seek input {
    flex: 1;
    min-width: 0;
    height: 100%;
    background: none;
    border: 0;
    outline: none;
    color: var(--ink);
    font: 13px var(--ui);
  }
  .seek:focus-within {
    outline: 1px solid var(--ink);
  }
  .sorts {
    display: flex;
    flex-wrap: wrap;
    flex: none;
    gap: 4px;
    padding: 9px 14px 3px;
  }
  .sorts button {
    gap: 6px;
    padding: 5px 8px;
    border: 1px solid var(--line);
    font-size: 11.5px;
  }
  .sorts small {
    color: var(--sub);
    font-size: 10.5px;
  }
  .sorts button[aria-pressed="true"],
  .places button[aria-pressed="true"] {
    background: var(--ink);
    color: var(--bg);
  }
  .sorts button[aria-pressed="true"] small {
    color: inherit;
  }
  .places select {
    min-width: 0;
    max-width: 128px;
    font: 12px var(--ui);
  }
  .rows {
    flex: 1;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding: 6px 14px 20px;
  }
  .all {
    display: grid;
    gap: 5px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    min-width: 0;
  }
  .all li {
    display: flex;
    border: 1px solid var(--line);
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: start;
    flex: 1;
    gap: 11px;
    min-width: 0;
    padding: 6px;
    text-align: left;
    cursor: grab;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    touch-action: pan-y;
  }
  .row.chosen {
    background: var(--on);
    outline: 1px solid var(--accent);
  }
  .said {
    display: grid;
    gap: 3px;
    min-width: 0;
  }
  .said b,
  .said small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .said b {
    font: 700 14px/1.15 var(--display);
    color: var(--ink);
  }
  .said small,
  .card small {
    font: 11px/1.4 var(--ui);
    color: var(--sub);
  }
  .star {
    flex: none;
    width: 40px;
    color: var(--faint);
  }
  .star.on {
    color: var(--accent);
  }
  .star.on :global(svg) {
    fill: currentColor;
  }
  .hint,
  .none {
    flex: none;
    padding: 9px 14px;
    color: var(--sub);
    border-top: 1px solid var(--line);
  }
  .none {
    border: 0;
    padding: 24px 0;
  }
  .notice {
    padding: 9px 11px;
    margin-bottom: 8px;
    line-height: 1.5;
    color: var(--ink);
    border: 1px solid var(--accent);
  }
  .chosen-bar {
    padding: 8px 14px;
    gap: 6px;
    border-top: 1px solid var(--line);
  }
  .further {
    width: 100%;
    margin-top: 8px;
    border: 1px solid var(--line);
  }
  .card {
    display: grid;
    gap: 10px;
    line-height: 1.55;
    color: var(--soft);
  }
  .who {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .who > div {
    flex: 1;
    min-width: 0;
  }
  .large {
    display: block;
    width: 100%;
    max-height: 320px;
    object-fit: contain;
    background: #000;
  }
  .does,
  .tasks {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .does button {
    min-height: 38px;
    padding: 0 13px;
  }
  .strong:not(:disabled),
  .strong:not(:disabled):hover:hover {
    background: var(--accent);
    color: #050506;
    font-weight: 650;
  }
  .tasks {
    gap: 2px;
    margin: 0 -8px;
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
    padding: 4px 0;
  }
  .warn {
    color: var(--warn);
  }
  .words {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0 0 0 16px;
    list-style: square;
  }
  .need {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 8px;
    padding: 8px 10px;
    border: 1px solid var(--line);
  }
  .need small {
    flex: 1 0 100%;
  }
  .need button {
    padding-left: 0;
  }
  .need select {
    max-width: 190px;
    font: 12px var(--ui);
  }
  .need.bad {
    border: 1px dashed var(--warn);
  }
  .form {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 9px;
  }
  .form label {
    display: grid;
    gap: 4px;
    min-width: 0;
    font-size: 11.5px;
    color: var(--sub);
  }
  .broad {
    grid-column: 1 / -1;
  }
  .form :is(input, textarea, select) {
    width: 100%;
    min-width: 0;
    padding: 8px;
    color: var(--ink);
    background: var(--bg);
    border: 1px solid var(--line);
    font: 13px var(--ui);
    resize: vertical;
  }
  a {
    color: var(--ink);
    text-decoration: underline;
  }
  .ghost {
    position: fixed;
    z-index: 40;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 12px 6px 6px;
    transform: translate(-50%, -50%);
    pointer-events: none;
    background: var(--panel);
    border: 2px dashed var(--faint);
    opacity: 0.85;
  }
  .ghost.fits {
    border: 2px solid var(--accent);
    opacity: 1;
  }
  @media (pointer: coarse) {
    .stock button,
    .bring {
      min-height: 38px;
    }
  }
</style>
