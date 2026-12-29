<script lang="ts">
  // The Exchange, in the same place as the library: what others have given out. A thing
  // is fetched when somebody wants to try it, and nothing of it is kept until they say so.
  import { onMount, tick, untrack } from "svelte";
  import { ArrowLeft, Flag, KeyRound, Link, Search, Trash2 } from "lucide-svelte";
  import Glyph from "../stock/Glyph.svelte";
  import Try from "../stock/Try.svelte";
  import { tryPacked } from "../stock/before";
  import { kindOf, kinds, type Kind } from "../stock/kinds";
  import { licenceOf } from "../stock/licences";
  import { open, type Coming, type Opened } from "../stock/package";
  import { restoreStock, stock, type Origin } from "../stock/stock.svelte";
  import { askName, askSure } from "../question.svelte";
  import { appeal, browse, cameFrom, collectionOf, collections, describe, entry, exchange, forgetMe, gathered, known, linkTo, me as whoAmI, mine, moderate, packageOf, pageOf, previewOf, report, reports, scatter, settle, settleNote, Told, wish, withdraw, type Entry, type Me, type Told_, type Whole } from "./client.svelte";
  import { keyFile, maker, useKey } from "./maker";
  import { handOff } from "./handoff";
  import { listened, view } from "../stock/shelfview.svelte";
  import type { Facet } from "../stock/seek";
  let { start = "", playing, quiet, take, version, level = 0.8, tries, swapping }: {
    /** Show this one from the start. */
    start?: string;
    playing: boolean;
    quiet: () => void;
    /** It is wanted. The same sheet as for a file asks the rest. */
    take: (bytes: Uint8Array<ArrayBuffer>, origin: (c: Coming) => Origin, name: string) => void;
    /** Show one of the kept things, to give it a new version. */
    version: (entry: string) => void;
    /** How loud what is tried is. */
    level?: number;
    /** Something is tried, or nothing any more. */
    tries?: (name: string) => void;
    /** A module in the patch that something is wanted for. */
    swapping?: string;
  } = $props();
  const s = view.searches.exchange;
  let q = $state(s.query),
    kind = $state<string>(["all", "fav", "heard"].includes(s.facet) ? "" : s.facet),
    tag = $state(s.tag),
    from = $state<{ id: string; name: string }>(),
    list = $state.raw<Entry[]>([]),
    after = $state<string>(),
    it = $state.raw<Whole>(),
    box = $state.raw<Opened>(),
    bytes: Uint8Array<ArrayBuffer> | undefined,
    trying = $state.raw<Coming>(),
    side = $state<"all" | "mine" | "told" | "sets">("all"),
    sets = $state.raw<Awaited<ReturnType<typeof collections>>["collections"]>(),
    set = $state.raw<Awaited<ReturnType<typeof collectionOf>>>(),
    own = $state.raw<Awaited<ReturnType<typeof mine>>>(),
    told = $state.raw<Told_>(),
    self = $state<Me>(),
    link = $state({ name: "", url: "" }),
    busy = $state(""),
    wrong = $state(""),
    notice = $state(""),
    telling = $state(false),
    reason = $state("rights"),
    words = $state(""),
    address = $state(""),
    rows = $state<HTMLElement>();
  let asking: AbortController | undefined;
  const tried = async (what: string, run: () => Promise<unknown>) => {
    busy = what;
    wrong = "";
    try {
      await run();
    } catch (e) {
      if ((e as Error).name !== "AbortError") wrong = (e as Error).message;
    }
    busy = "";
  };
  async function search(more = false) {
    asking?.abort();
    const mine = (asking = new AbortController());
    await tried(more ? "" : "Looking", async () => {
      const got = await browse({ q: q.trim(), kind, tag, maker: from?.id, after: more ? after : undefined }, mine.signal);
      list = more ? [...list, ...got.items] : got.items;
      after = got.after;
    });
  }
  // What is searched for here is remembered with the other two, and a saved search fills it in.
  $effect(() => {
    const now = view.searches.exchange;
    untrack(() => ((q = now.query), (tag = now.tag), (kind = ["all", "fav", "heard"].includes(now.facet) ? "" : now.facet)));
  });
  $effect(() => {
    const next = { query: q, tag, facet: (kind || "all") as Facet | "all" };
    untrack(() => Object.assign(view.searches.exchange, next));
  });
  $effect(() => tries?.(trying ? (it?.name ?? trying.name) : ""));
  export const stop = () => void (trying = undefined);
  /** Show one of them. */
  export const see = (id: string) => show(id);
  const recent = $derived(view.heard.filter((h) => h.source === "exchange").slice(0, 6));
  let first = true;
  $effect(() => {
    void [q, kind, tag, from, exchange.at];
    if (!exchange.at) return;
    const wait = setTimeout(() => untrack(() => void search()), first ? 0 : 250);
    first = false;
    return () => clearTimeout(wait);
  });
  onMount(() => {
    void restoreStock();
    void known();
    if (start) void show(start).then(() => {
      // Asked for on a page of the Exchange. The sheet that says what is in it still asks.
      if (wish.add === start && it) void add();
      wish.add = "";
    });
    return () => asking?.abort();
  });
  $effect(() => void (playing && (trying = undefined)));
  async function show(id: string) {
    it = box = trying = bytes = undefined;
    notice = "";
    telling = false;
    await tried("Fetching it", async () => (it = await entry(id)));
    await tick();
    rows?.scrollTo(0, 0);
  }
  export function back(): boolean {
    if (!it && side === "all") return false;
    if (it) it = box = trying = bytes = undefined;
    else if (side === "sets" && set) set = undefined;
    else side = "all";
    wrong = notice = "";
    return true;
  }
  /** The package is fetched once, and only read. */
  async function fetched(): Promise<Opened> {
    if (box) return box;
    bytes = await packageOf(it!);
    return (box = await open(bytes));
  }
  const attempt = (c?: Coming) => tried("Fetching it", async () => {
    const o = await fetched();
    quiet();
    listened({ key: "exchange/" + it!.id, name: it!.name, kind: it!.kind, source: "exchange" });
    trying = c ?? o.items[0];
  });
  const add = () => tried("Fetching it", async () => {
    await fetched();
    const e = it!;
    trying = undefined;
    take(bytes!, (c) => ({ id: c.uid, name: c.name, by: c.by || e.by, licence: c.licence || e.licence, version: e.version, url: linkTo(e.id) }), e.name);
  });
  /** What is in the library already and came from here. */
  const have = $derived(it ? stock.items.filter((i) => cameFrom(i.notes.origin?.url) === it!.id) : []);
  const ours = $derived(it ? stock.items.find((i) => i.notes.shared === it!.id) : undefined);
  let me = $state("");
  onMount(() => void maker().then((m) => (me = m?.id ?? "")));
  const can = (what: string) => exchange.can.includes(what);
  const showMine = () => ((side = "mine"), tried("Looking", async () => {
    // Asked for afresh, so that what is written there is not written over when the answer comes.
    self = own = undefined;
    await known();
    // Whoever only has a passkey has no key here, and needs none.
    if (can("passkeys") && !me) return;
    try {
      own = await mine();
    } catch (e) {
      // Retired, on the page of its owner.
      if (can("passkeys") && e instanceof Told && e.status === 403) return void (notice = e.message);
      throw e;
    }
    if (can("profiles")) await myself();
  }));
  /** One's own page there, where the key that is here can be given a passkey. */
  const there = () => {
    wrong = "";
    if (!handOff("/you", { closed: () => void showMine() })) wrong = `Your browser did not open the page. It is at ${exchange.at}/you`;
  };
  async function myself() {
    self = await whoAmI();
    link = { name: self.links[0]?.name ?? "", url: self.links[0]?.url ?? "" };
  }
  const saveSelf = () => tried("Saving", async () => {
    await describe({ name: self!.name, bio: self!.bio, links: link.url.trim() ? [{ name: link.name, url: link.url.trim() }] : [] });
    await myself();
    notice = "Your page says so now.";
  });
  async function plead(e: Entry) {
    const words = await askName("Why should it be back?", "", { yes: "Ask" });
    if (words) await tried("Asking", async () => { await appeal(e.id, words); notice = "Somebody will look at it once more."; });
  }
  async function vanish() {
    if (!(await askSure("Take back everything?", "All that you have given out goes, and so do your name, your lines and your collections there. The terms that others got things on still hold. Nothing in your library is touched. This cannot be undone.", "Take back everything"))) return;
    await tried("Taking it back", async () => { await forgetMe(); own = await mine(); await myself(); void search(); });
  }
  /** Which collection it goes in. A new one is given a name. */
  async function gather(to: string) {
    const id = it!.id;
    if (to === "new") {
      const title = await askName("New collection", "", { yes: "Make it" });
      if (title) await tried("Saving", async () => { await gathered({ title, items: [id] }); await myself(); notice = `It is in ${title}, for everybody to see.`; });
      return;
    }
    await tried("Saving", async () => {
      const c = await collectionOf(to);
      if (!c.items.some((e) => e.id === id)) await gathered({ title: c.title, about: c.about, items: [...c.items.map((e) => e.id), id] }, to);
      await myself();
      notice = `It is in ${c.title}, for everybody to see.`;
    });
  }
  async function undo(c: { id: string; title: string }) {
    if (await askSure(`Take the collection ${c.title} away?`, "Only the list goes. The things in it stay where they are.", "Take it away")) await tried("", async () => { await scatter(c.id); await myself(); });
  }
  const showSets = () => ((side = "sets"), (set = undefined), tried("Looking", async () => (sets = (await collections()).collections)));
  const showTold = () => ((side = "told"), tried("Looking", async () => (told = await reports())));
  async function drop(e: Entry) {
    if (!(await askSure(`Take ${e.name} back?`, "Nobody can find or fetch it any more. Those who have it keep their copy. What you have in your library is not touched.", "Take it back"))) return;
    await tried("Taking it back", async () => {
      await withdraw(e.id);
      it = undefined;
      own = await mine();
      side = "mine";
      void search();
    });
  }
  const tell = () => tried("Sending", async () => {
    await report(it!.id, reason, words);
    telling = false;
    words = "";
    notice = "Thank you. Somebody will look at it.";
  });
  async function judge(id: string, does: string, what: string) {
    const why = does === "open" ? "" : await askName(what, "", { yes: what });
    if (why === undefined) return;
    await tried("", async () => { await moderate(id, does, why); told = await reports(); });
  }
  async function judgeNote(about: string, does: string, what: string) {
    const why = does === "fine" ? "" : await askName(what, "", { yes: what });
    if (why === undefined) return;
    await tried("", async () => { await settleNote(about, does, why); told = await reports(); });
  }
  async function copy() {
    const to = pageOf("/i/" + it!.id) || linkTo(it!.id);
    await navigator.clipboard.writeText(to).then(() => (notice = "The link is copied."), () => (notice = to));
  }
  async function saveKey() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await keyFile());
    a.download = "phase-maker-key.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function loadKey(e: Event & { currentTarget: HTMLInputElement }) {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = "";
    if (!f || (me && !(await askSure("Use the other key?", "The one that is here is replaced. Without a copy of it nobody can change what it has published.", "Use the other")))) return;
    await tried("", async () => { await useKey(await f.text()); me = (await maker())!.id; self = undefined; own = await mine(); if (can("profiles")) await myself(); });
  }
  const glyph = (e: { kind: string }): Kind => (e.kind === "collection" ? "preset" : (e.kind as Kind));
  const called = (k: string) => (k === "collection" ? "Collection" : kindOf(k)?.title ?? k);
  const mb = (n: number) => (n < 1e5 ? Math.max(1, Math.round(n / 1e3)) + " kB" : (n / 1e6).toFixed(1) + " MB");
  const reasons = { rights: "It uses something without leave", harmful: "It does harm", private: "It shows something private", broken: "It does not work", other: "Something else" };
</script>

{#snippet line(e: Entry | Whole)}
  <li><button class="entry" onclick={() => show(e.id)}><Glyph kind={glyph(e)} shot={previewOf(e)} /><span class="said"><b>{e.name}</b><small>{called(e.kind)} · {e.by}{stock.items.some((i) => cameFrom(i.notes.origin?.url) === e.id) ? " · You have it" : ""}{"state" in e && e.state !== "open" ? " · " + e.state : ""}</small></span></button></li>
{/snippet}

<div class="exchange" bind:this={rows}>
  {#if !exchange.at}
    <h3>No Exchange yet</h3>
    <p>The Exchange is a shelf that everybody can see. Nobody has opened one for this Phase. Until then you can send things as a <b>package</b>, which works without anything in between.</p>
    <p>If you know the address of one, write it here. Whoever runs it sees what you search for and publish there, and nothing else.</p>
    <form onsubmit={(e) => { e.preventDefault(); wrong = ""; try { settle(address); } catch (e) { wrong = (e as Error).message; } }}><input aria-label="Address of the Exchange" placeholder="https://" bind:value={address} /><button class="bordered" disabled={!address.trim()}>Use it</button></form>
  {:else if it}
    <button class="up" onclick={back}><ArrowLeft />{side === "mine" ? "Yours" : side === "sets" ? (set?.title ?? "Collections") : "Everything"}</button>
    <div class="who"><Glyph kind={glyph(it)} shot={previewOf(it)} /><div><h3>{it.name}</h3><small>{called(it.kind)} by {it.by} · version {it.version}</small></div></div>
    {#if it.about}<p>{it.about}</p>{/if}
    {#if it.how}<p><b>How to play it.</b> {it.how}</p>{/if}
    {#if trying && box}{#key trying}<Try name={trying.name} {level} load={() => tryPacked(box!, trying!)} />{/key}<small>Behind glass: it can be heard and seen, and it reaches nothing that Phase keeps.</small>{/if}
    <div class="does">
      <button class="bordered" disabled={!!busy} onclick={() => (trying ? (trying = undefined) : attempt())}>{trying ? "Stop trying it" : "Try it"}</button>
      <button class="bordered strong" disabled={!!busy} onclick={add}>{have.length ? (have.some((h) => h.notes.origin?.version === it!.version) ? "Add it again" : `Get version ${it.version}`) : "Add to my library"}</button>
      <button class="bordered" onclick={copy}><Link />Copy the link</button>
    </div>
    {#if have.length}<p>You have {have.map((h) => `${h.name}, version ${h.notes.origin?.version}`).join(" and ")}. A new version is kept beside it unless you choose otherwise.</p>{/if}
    {#if box && box.items.length > 1}<div class="inside">{#each box.items as c}<button aria-pressed={trying === c} onclick={() => attempt(c)}>{c.name}</button>{/each}</div>{/if}
    <dl>
      <dt>Terms</dt><dd>{it.licence}. {licenceOf(it.licence)?.says ?? ""}.</dd>
      {#if it.credit}<dt>Credits</dt><dd>{it.credit}</dd>{/if}
      {#each it.origins as o}<dt>Made from</dt><dd>{#if o.entry}<button class="text" onclick={() => show(o.entry!)}>{o.name}</button>{:else}{o.name}{/if} by {o.by}, {o.licence}</dd>{/each}
      {#if it.detail.many > 1}<dt>In it</dt><dd>{it.detail.items.map((i) => `${i.name} (${called(i.kind).toLowerCase()})`).join(", ")}{it.detail.many > it.detail.items.length ? ` and ${it.detail.many - it.detail.items.length} more` : ""}</dd>{/if}
      <dt>Files</dt><dd>{it.detail.files.length ? it.detail.files.map((f) => f.name + (f.left ? " (left out)" : "") + (f.by && f.by !== it!.by ? ` by ${f.by}` : "")).join(", ") : "None. All of it is made in Phase"}</dd>
      {#if it.detail.library.length}<dt>Also plays</dt><dd>{it.detail.library.join(", ")} from the free library{it.detail.recordings ? ", which come along" : ""}</dd>{/if}
      <dt>Size</dt><dd>{mb(it.bytes)}, given out {new Date(it.changed).toLocaleDateString()}</dd>
      {#if it.versions && it.versions.length > 1}<dt>Versions</dt><dd>{it.versions.map((v) => v.version).join(", ")}</dd>{/if}
    </dl>
    {#if it.tags.length}<div class="inside">{#each it.tags as t}<button onclick={() => { tag = t; it = undefined; side = "all"; }}>{t}</button>{/each}</div>{/if}
    <div class="tasks">
      {#if it.maker === me}{#if ours}<button onclick={() => version(ours!.key)}>Give it a new version</button>{/if}<button onclick={() => drop(it!)}><Trash2 />Take it back</button>
      {:else if can("passkeys") && ours}<button onclick={() => version(ours!.key)}>Give it a new version</button><button onclick={there}>Take it back on your page</button>
      {:else}<button onclick={() => { from = { id: it!.maker, name: it!.by }; it = undefined; side = "all"; }}>More by {it.by}</button><button aria-expanded={telling} onclick={() => (telling = !telling)}><Flag />Something is wrong</button>{/if}
    </div>
    {#if can("collections") && (me || !can("passkeys"))}<div class="does"><select aria-label="Put it in a collection" value="" onchange={(e) => { const to = e.currentTarget.value; e.currentTarget.value = ""; if (to) void gather(to); }} onfocus={() => { if (!self) void tried("", myself); }}><option value="">Put it in a collection</option>{#each self?.collections ?? [] as c}<option value={c.id}>{c.title}</option>{/each}<option value="new">A new one</option></select></div>{/if}
    {#if telling}<div class="telling"><select aria-label="What is wrong" bind:value={reason}>{#each Object.entries(reasons) as [k, v]}<option value={k}>{v}</option>{/each}</select><textarea rows="3" maxlength="1000" aria-label="Tell more" placeholder="What should we look at?" bind:value={words}></textarea><button class="bordered" disabled={!!busy} onclick={tell}>Send it</button></div>{/if}
  {:else if side === "mine"}
    <button class="up" onclick={() => (side = "all")}><ArrowLeft />Everything</button>
    {#if can("passkeys")}
      <h3>You, on the Exchange</h3>
      <p>What you publish is looked after on a page there, with a passkey. {me ? "The key in this browser can be given one too, and everything stays yours." : "Nothing here needs you to sign in."}</p>
      <div class="does"><button class="bordered strong" onclick={there}>Open your page</button></div>
    {/if}
    {#if me || !can("passkeys")}
    <h3>{can("passkeys") ? "With the key in this browser" : "Given out by you"}</h3>
    {#if own && !own.items.length}<p>Nothing yet. Open something in your library and press <b>Make a package</b>.</p>{/if}
    <ul>{#each own?.items ?? [] as e (e.id)}{@render line(e)}{#if e.why}<li class="warn">{e.why}{#if can("appeals")} <button class="text" onclick={() => plead(e)}>Ask for it back</button>{/if}</li>{/if}{/each}</ul>
    {#if self && can("profiles")}
      <h4>Your page there</h4>
      <form class="self" onsubmit={(e) => { e.preventDefault(); void saveSelf(); }}>
        <label>Name<input maxlength="80" bind:value={self.name} /></label>
        <label>About you<textarea rows="3" maxlength="600" bind:value={self.bio}></textarea></label>
        <label>A link<input placeholder="https://" maxlength="300" bind:value={link.url} /></label>
        {#if link.url}<label>What the link says<input maxlength="40" bind:value={link.name} /></label>{/if}
        <div class="does"><button class="bordered" disabled={!!busy || !self.name.trim()}>Save</button>{#if pageOf("/")}<a class="bordered" href={pageOf("/m/" + self.id)} target="_blank" rel="noreferrer">See it</a>{/if}</div>
        <small>Everybody can see this. Others can have the same name, so yours also has the mark #{self.mark}.</small>
      </form>
      {#if self.collections.length}<h4>Your collections</h4>{#each self.collections as c (c.id)}<div class="case"><b>{c.title}</b><small>{c.count} {c.count === 1 ? "thing" : "things"}</small><div class="does">{#if pageOf("/")}<a class="bordered" href={pageOf("/c/" + c.id)} target="_blank" rel="noreferrer">See it</a>{/if}<button onclick={() => undo(c)}>Take it away</button></div></div>{/each}{/if}
    {/if}
    <h4>Your key</h4>
    <p>{can("passkeys") ? "This is from before there were passkeys, and goes on working until you retire it on your page." : "There is no account. What says that something is yours is a key in this browser."} Save a copy: with it you can go on in another browser, and without it nobody can help you change what you have published.</p>
    {/if}
    {#if can("passkeys") && !me}<h4>A key from before</h4>{/if}
    <div class="does">{#if me || !can("passkeys")}<button class="bordered" onclick={saveKey}><KeyRound />Save my key</button>{/if}<label class="bordered file">Use a key from a file<input type="file" accept=".json" onchange={loadKey} /></label></div>
    {#if own}<small>You are known here as {own.maker}</small>{/if}
    {#if self && own?.items.length}<div class="does"><button onclick={vanish}><Trash2 />Take back everything</button></div>{/if}
    {#if own?.moderates}<div class="does">{#if can("guarded")}<a class="bordered" href={pageOf("/admin")} target="_blank" rel="noreferrer"><Flag />Look after the Exchange</a>{:else}<button class="bordered" onclick={showTold}><Flag />What people have reported</button>{/if}</div>{/if}
  {:else if side === "sets"}
    <button class="up" onclick={back}><ArrowLeft />{set ? "Collections" : "Everything"}</button>
    {#if set}
      <h3>{set.title}</h3>
      {#if set.about}<p>{set.about}</p>{/if}
      <ul>{#each set.items as e (e.id)}{@render line(e)}{/each}</ul>
      {#if !set.items.length}<p>What was in it has been taken back by those who made it.</p>{/if}
    {:else}
      <h3>Collections</h3>
      {#each sets ?? [] as c (c.id)}<button class="entry" onclick={() => tried("Fetching it", async () => (set = await collectionOf(c.id)))}><Glyph kind="preset" /><span class="said"><b>{c.title}</b><small>{c.count} {c.count === 1 ? "thing" : "things"}</small></span></button>{/each}
      {#if sets && !sets.length}<p>Nobody has put one together yet.</p>{/if}
    {/if}
  {:else if side === "told"}
    <button class="up" onclick={() => (side = "mine")}><ArrowLeft />Yours</button>
    <h3>Reported</h3>
    {#each told?.appeals ?? [] as r (r.id)}<div class="case"><b>{r.item.name}</b><small>by {r.item.by} · {r.item.state} · Its maker asks for it back</small><p>{r.words}</p><p>It was taken down because: {r.item.why}</p><div class="does"><button onclick={() => judge(r.item.id, "open", "Let it be")}>Put it back</button><button onclick={() => judge(r.item.id, r.item.state === "held" ? "hold" : "remove", "Say no")}>Say no</button></div></div>{/each}
    {#each told?.notes ?? [] as r (r.id)}{const maker = $derived(r.about.startsWith("maker/"))}<div class="case"><b>{maker ? "A maker" : "A collection"}</b><small>{reasons[r.reason as "other"]} {#if pageOf("/")}<a href={pageOf(r.about.replace(/^(m|c)\w+/, "/$1"))} target="_blank" rel="noreferrer">See it</a>{/if}</small>{#if r.words}<p>{r.words}</p>{/if}<div class="does"><button onclick={() => judgeNote(r.about, "fine", "Let it be")}>Let it be</button>{#if maker}<button onclick={() => judgeNote(r.about, "clear", "Clear the profile")}>Clear the profile</button><button onclick={() => judgeNote(r.about, "block", "Block this maker")}>Block this maker</button>{:else}<button onclick={() => judgeNote(r.about, "remove", "Remove it")}>Remove it</button>{/if}</div></div>{/each}
    {#each told?.reports ?? [] as r (r.id)}<div class="case"><b>{r.item.name}</b><small>by {r.item.by} · {r.item.state} · {reasons[r.reason as "other"]}</small>{#if r.words}<p>{r.words}</p>{/if}<div class="does"><button onclick={() => judge(r.item.id, "open", "Let it be")}>Let it be</button><button onclick={() => judge(r.item.id, "hold", "Hold it back")}>Hold it back</button><button onclick={() => judge(r.item.id, "remove", "Remove it")}>Remove it</button>{#if can("appeals")}<button onclick={() => judge(r.item.id, "erase", "Erase it at once")}>Erase it at once</button>{/if}<button onclick={() => judge(r.item.id, "block", "Block its maker")}>Block its maker</button></div></div>{/each}
    {#if told && !told.reports.length && !told.appeals?.length && !told.notes?.length}<p>Nothing is waiting.</p>{/if}
  {:else}
    <label class="seek"><Search /><input type="search" placeholder="Find what others have made" aria-label="Find on the Exchange" bind:value={q} /></label>
    <div class="top"><select aria-label="Kind on the Exchange" bind:value={kind}><option value="">Every kind</option>{#each kinds as k}<option value={k.kind}>{k.many}</option>{/each}</select>
      {#if tag}<button onclick={() => (tag = "")}>{tag} ×</button>{/if}{#if from}<button onclick={() => (from = undefined)}>by {from.name} ×</button>{/if}<span class="grow"></span>{#if can("collections")}<button onclick={showSets}>Collections</button>{/if}<button onclick={showMine}>Yours</button></div>
    {#if swapping}<p>What lies here is added to Mine first. There it can be heard in the place of {swapping}, once you have seen what is in it.</p>{/if}
    {#if recent.length && !q && !kind && !tag && !from}<div class="inside" role="group" aria-label="Heard last"><small>Heard last</small>{#each recent as h (h.key)}<button onclick={() => show(h.key.slice(9))}>{h.name}</button>{/each}</div>{/if}
    <ul>{#each list as e (e.id)}{@render line(e)}{/each}</ul>
    {#if after}<button class="bordered" onclick={() => search(true)}>Show more</button>{/if}
    {#if pageOf("/")}<small><a href={pageOf("/")} target="_blank" rel="noreferrer">Collections, makers and all of it on pages of its own</a></small>{/if}
    {#if !list.length && !busy && !wrong}<p>{q || kind || tag || from ? "Nothing here answers to that." : "Nobody has given anything out yet. You could be the first."}</p>{/if}
  {/if}
  {#if busy}<p role="status">{busy}…</p>{/if}
  {#if notice}<p role="status">{notice}</p>{/if}
  {#if wrong}<p class="warn" role="alert">{wrong}</p>{#if !it}<button class="bordered" onclick={() => (side === "mine" ? showMine() : side === "sets" ? showSets() : start && !list.length ? show(start) : search())}>Try again</button>{/if}{/if}
  {#if exchange.at && !it && side === "mine"}<small>{exchange.at.replace("https://", "")} <button class="text" onclick={() => { side = "all"; address = exchange.at; settle(""); exchange.at = ""; }}>Another address</button></small>{/if}
</div>

<style>
  .exchange {
    display: flex;
    flex-direction: column;
    gap: 10px;
    flex: 1;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding: 6px 14px 20px;
    line-height: 1.55;
    color: var(--soft);
  }
  .exchange > * {
    flex: none;
  }
  h3 {
    font: 750 20px/1.15 var(--display);
    overflow-wrap: anywhere;
  }
  h4 {
    font: 750 14px/1.2 var(--display);
  }
  small {
    font: 11px/1.4 var(--ui);
    color: var(--sub);
  }
  form,
  .who,
  .top,
  .does,
  .inside,
  .tasks {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .who {
    flex-wrap: nowrap;
    gap: 12px;
  }
  .grow {
    flex: 1;
  }
  .seek {
    display: flex;
    align-items: center;
    gap: 9px;
    height: 40px;
    padding: 0 11px;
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
    font: 13px var(--ui);
  }
  .self {
    display: grid;
    gap: 8px;
  }
  .self label {
    display: grid;
    gap: 4px;
  }
  .does select {
    padding: 9px;
    color: var(--ink);
    background: var(--bg);
    border: 1px solid var(--line);
    font: 13px var(--ui);
  }
  form input,
  textarea,
  .telling select {
    flex: 1;
    min-width: 0;
    padding: 9px;
    color: var(--ink);
    background: var(--bg);
    border: 1px solid var(--line);
    font: 13px var(--ui);
  }
  ul {
    display: grid;
    gap: 5px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    min-width: 0;
  }
  .entry {
    display: flex;
    align-items: center;
    justify-content: start;
    gap: 11px;
    width: 100%;
    padding: 6px;
    text-align: left;
    border: 1px solid var(--line);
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
  .said b,
  .case b {
    font: 700 14px/1.15 var(--display);
    color: var(--ink);
  }
  .does > .bordered {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 38px;
    padding: 0 13px;
  }
  .strong,
  .strong:hover:hover {
    color: #050506;
    background: var(--accent);
    font-weight: 650;
  }
  .inside button {
    border: 1px solid var(--line);
  }
  .inside button[aria-pressed="true"] {
    background: var(--ink);
    color: var(--bg);
  }
  dl {
    display: grid;
    grid-template-columns: 82px 1fr;
    gap: 5px 10px;
    margin: 0;
  }
  dt {
    color: var(--sub);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .text {
    display: inline;
    padding: 0;
    color: var(--ink);
    text-decoration: underline;
  }
  .tasks {
    border-top: 1px solid var(--line);
  }
  .telling,
  .case {
    display: grid;
    gap: 6px;
  }
  .case {
    padding: 10px;
    border: 1px solid var(--line);
  }
  .up {
    align-self: start;
    margin-left: -8px;
  }
  .file {
    position: relative;
    cursor: pointer;
  }
  .file input {
    position: absolute;
    inset: 0;
    width: 100%;
    opacity: 0;
    cursor: pointer;
  }
  .warn {
    color: var(--warn);
  }
</style>
