<script lang="ts">
  // From the library to a file. Everything that leaves this browser is named here,
  // before there is a file, and what stays at home is told in what it does.
  import { onMount } from "svelte";
  import { Download } from "lucide-svelte";
  import { folder } from "../player/pack";
  import { recording, recordings } from "../library";
  import { without } from "../player/review";
  import { askSure } from "../question.svelte";
  import { Told, entry, exchange, following, known, linkTo, pageOf, publish, type Whole } from "../exchange/client.svelte";
  import { maker } from "../exchange/maker";
  import { handOff } from "../exchange/handoff";
  import Paper from "./Paper.svelte";
  import Glyph from "./Glyph.svelte";
  import { groupOf } from "../portable/portable";
  import { isFile, kindOf } from "./kinds";
  import { forbids, licenceOf, licences } from "./licences";
  import { needsOf, together } from "./needs";
  import { pack, type Going } from "./package";
  import { bytesOf, dataOf, itemOf, notesOf, restoreStock, say, shotOf, stock, type Notes } from "./stock.svelte";
  let { keys, close }: { keys: string[]; close: () => void } = $props();
  let name = $state(""),
    by = $state(""),
    licence = $state(""),
    credit = $state(""),
    about = $state(""),
    how = $state(""),
    version = $state("1"),
    left = $state<string[]>([]),
    along = $state(false),
    /** Tags of a song are often notes to oneself. */
    tagged = $state(false),
    allowed = $state<Record<string, string>>({}),
    step = $state(""),
    wrong = $state(""),
    made = $state(""),
    size = $state(0);
  const going = $derived.by((): Going[] =>
    (stock.turn, keys).flatMap((key) => {
      const i = itemOf(key),
        data = i && !isFile(i.kind) ? dataOf(key) : undefined;
      return i && (isFile(i.kind) || data) ? [{ kind: i.kind, id: i.id, name: i.name, data, notes: i.notes, shot: shotOf(i), needs: needsOf(i.kind, data, isFile(i.kind) ? i.id : i.name) }] : [];
    }),
  );
  const needs = $derived(together(going.map((g) => g.needs)));
  const songs = $derived(going.some((g) => g.kind === "project")),
    tags = $derived([...new Set(going.filter((g) => g.kind === "project").flatMap((g) => g.notes.tags))]);
  /** What is said about a thing, for others. Where a song lies at home is nobody else's business. */
  const forOthers = (n: Notes, project = false): Notes => ({ ...n, ...(songs ? { folder: "" } : {}), ...(project && !tagged ? { tags: [] } : {}) });
  const single = $derived(going.length === 1 ? going[0] : undefined);
  onMount(() => {
    void restoreStock().then(() => {
      const n = single?.notes;
      name = single?.name ?? "Collection";
      if (n) ({ by, licence, credit, about, how, version } = n);
      if (n?.shared && exchange.at) void entry(n.shared).then((e) => e.version === version && (version = following(version)), () => {});
      // What was said about a file the last time is not asked again.
      for (const f of needs.files) if (!f.bound && f.notes.licence) allowed[f.key] = "allowed";
    });
    return () => made && URL.revokeObjectURL(made);
  });
  const origins = $derived([
    ...going.filter((g) => g.notes.origin && !left.includes(g.kind + "/" + g.id)).map((g) => ({ name: g.name, licence: g.notes.origin!.licence, by: g.notes.origin!.by })),
    ...needs.files.filter((f) => f.notes.origin && !left.includes(f.key)).map((f) => ({ name: f.notes.title || f.name.replace(/^own_/, ""), licence: f.notes.licence, by: f.notes.by })),
  ]);
  const trouble = $derived([
    ...(going.length ? [] : ["There is nothing to put in it."]),
    ...(name.trim() ? [] : ["Give it a name."]),
    ...needs.files.filter((f) => !left.includes(f.key) && f.missing).map((f) => `${f.notes.title || f.name.replace(/^own_/, "")} is not in this browser. Find it in the library, or leave it out.`),
    ...needs.files.filter((f) => !left.includes(f.key) && !f.missing && !["mine", "allowed"].includes(allowed[f.key])).map((f) => `Say whether ${f.notes.title || f.name.replace(/^own_/, "")} may be handed on.`),
  ]);
  const terms = $derived(licence && licence !== "Ask first" ? forbids(origins, licence, true) : undefined);
  // Changed since the file was made, so the file is an old one.
  $effect(() => {
    void [name, by, licence, credit, about, how, version, left, along, tagged, JSON.stringify(allowed)];
    return () => {
      if (made) URL.revokeObjectURL(made);
      made = "";
    };
  });
  async function packed() {
    const said = { by, licence, credit, about, how, version };
    if (single) await say(keys[0], said);
    const wrapped = going.map((g) => ({ ...g, notes: forOthers($state.snapshot(g.notes) as Notes, g.kind === "project") }));
    return pack(wrapped, { name: name.trim(), said: { ...said, tags: single ? [...forOthers(single.notes, single.kind === "project").tags] : [] }, left: $state.snapshot(left), recordings: along }, { file: bytesOf, recording, recordings, notes: (k) => forOthers($state.snapshot(notesOf(k)) as Notes) }, (t) => (step = t));
  }
  const tried = async (run: () => Promise<void>) => {
    wrong = "";
    step = "Reading files";
    try {
      await run();
    } catch (e) {
      wrong = String((e as Error)?.message ?? e);
    } finally {
      step = "";
    }
  };
  const make = () => tried(async () => {
    const zip = await packed();
    made = URL.createObjectURL(new Blob([zip], { type: "application/zip" }));
    size = zip.length;
  });
  // --- for everybody ----------------------------------------------------------------
  let link = $state(""),
    asked = $state(false),
    elsewhere = $state(false),
    lost = $state(false);
  onMount(() => void known().then(() => (asked = true)));
  /** At an Exchange with passkeys the page there shows it once more, and nothing is sent before a yes. */
  function onItsPage() {
    wrong = "";
    lost = false;
    elsewhere = handOff("/publish", {
      entry: before,
      pack: packed,
      published: (id) => {
        link = pageOf("/i/" + id) || linkTo(id);
        if (single) void say(keys[0], { shared: id });
      },
      closed: (reached) => {
        elsewhere = false;
        step = "";
        lost = !reached;
      },
    });
    lost = !elsewhere;
  }
  const before = $derived(single?.notes.shared);
  const lacking = $derived([...(by.trim() ? [] : ["who made it"]), ...(licence ? [] : ["what others may do with it"])]);
  const forEverybody = () => tried(async () => {
    if (!(await askSure(`Publish ${name.trim()} for everybody?`, `Anybody can find it, try it and take a copy${licenceOf(licence)?.share ? ", and hand it on on the terms you chose" : ""}. You can take it back, but not the copies that people have by then. The name “${by.trim()}” is shown with it.`, before ? "Publish the new version" : "Publish it", false))) return;
    const zip = await packed();
    step = "Sending it to the Exchange";
    let got: Whole;
    try {
      got = await publish(zip, before);
    } catch (e) {
      // It is there already, from before this library knew.
      if (single && !before && e instanceof Told && e.status === 409 && e.id && (await entry(e.id).catch(() => undefined))?.maker === (await maker())?.id) await say(keys[0], { shared: e.id });
      throw e;
    }
    if (single) await say(keys[0], { shared: got.id });
    await known();
    link = pageOf("/i/" + got.id) || linkTo(got.id);
  });
</script>

<Paper title="Make a package" {close}>
      <p>One file with everything in it. Whoever opens it in Phase can play it, change it and take it apart. Nothing is sent anywhere until you say so.</p>
      <div class="things">{#each going as g (g.kind + g.id)}<span><Glyph kind={g.kind} shot={g.shot} look={g.kind === "portable" ? groupOf(g.data.patch).look : undefined} /><b>{g.name}</b><small>{kindOf(g.kind).title}</small></span>{/each}</div>
      <div class="form">
        <label>Name<input maxlength="60" bind:value={name} /></label>
        <label>Made by<input maxlength="80" bind:value={by} placeholder="Nobody is named unless you write it" /></label>
        <label class="broad">What others may do with it<select bind:value={licence}><option value="">Not said. They have to ask you</option>{#each licences as l}<option value={l.name}>{l.name}: {l.says}</option>{/each}</select></label>
        {#if terms}<p class="warn broad">{terms}</p>{/if}
        <label class="broad">What it is<textarea rows="2" maxlength="1000" bind:value={about}></textarea></label>
        <label class="broad">How to play it<textarea rows="2" maxlength="2000" bind:value={how}></textarea></label>
        <label>Credits<input maxlength="1000" bind:value={credit} /></label>
        <label>Version<input maxlength="20" bind:value={version} /></label>
      </div>
      <h3>What goes along</h3>
      {#if !needs.files.length && !needs.library.length}<p>It needs no files. All of it is in the package.</p>{/if}
      {#each needs.files as f (f.key)}
        {const out = $derived(left.includes(f.key))}
        <div class={["asset", { bad: !out && (f.missing || !["mine", "allowed"].includes(allowed[f.key])) }]}>
          <b>{f.notes.title || f.name.replace(/^own_/, "")}</b><small>{kindOf(f.kind).title}{f.by.length ? ", " + f.by.join(", ") : ""}{f.notes.by ? ", by " + f.notes.by : ""}{f.notes.licence ? ", " + f.notes.licence : ""}</small>
          {#if out}<small>It stays here. {f.by.length ? without(f) : ""}</small>
          {:else if f.missing}<small class="warn">It is not in this browser.</small>
          {:else}
            {#if f.bound}<small class="warn">Somebody else made it and has not said that it may be handed on. Ask first, or leave it out.</small>{/if}
            <select aria-label={"May " + f.name + " be handed on?"} value={allowed[f.key] ?? ""} onchange={(e) => (allowed[f.key] = e.currentTarget.value)}><option value="" disabled>May it be handed on?</option><option value="mine">I made it</option><option value="allowed">I have permission</option><option value="unclear">I am not sure</option></select>
          {/if}
          <button onclick={() => (left = out ? left.filter((k) => k !== f.key) : [...left, f.key])}>{out ? "Take it along" : "Leave it out"}</button>
        </div>
      {/each}
      {#if needs.library.length}
        <div class="asset"><b>{needs.library.map((l) => l.name).join(", ")}</b><small>From the free library VCSL, CC0. {along ? `${needs.library.reduce((n, l) => n + l.files, 0)} recordings go along, so it plays without a net.` : "Fetched from the net the first time it plays."}</small><label class="tick"><input type="checkbox" bind:checked={along} />Take the recordings along</label></div>
      {/if}
      {#if needs.written.length}<div class="asset"><b>Written by hand</b><small>{[...new Set(needs.written.map((w) => w.by))].join(", ")}. Whoever opens the package is shown the code, and asked before it runs.</small></div>{/if}
      {#each needs.requests as r}<p class="warn">Its code asks for {r}</p>{/each}
      {#if tags.length}<label class="tick"><input type="checkbox" bind:checked={tagged} />Take your tags along: {tags.join(", ")}</label>{/if}
      <p>{songs ? "Not your notes, status, folder, versions or sets, not" : "Not"} your other projects, not what you have undone, and nothing about you that you have not written here.</p>
      {#if trouble.length}<ul>{#each trouble as t}<li>{t}</li>{/each}</ul>{/if}
      {#if wrong}<p class="warn" role="alert">{wrong}</p>{/if}
      {#if made}<a class="bordered go" href={made} download={folder(name) + ".phase"}><Download />Save {folder(name)}.phase · {(size / 1e6).toFixed(1)} MB</a>
      {:else}<button class="bordered go" disabled={!!trouble.length || !!terms || !!step} onclick={make}>{step || "Make the file"}</button>{/if}
      {#if exchange.at}
        <h3>On the Exchange</h3>
        {#if link}<p role="status">It is there for everybody now. <a href={link} target="_blank" rel="noreferrer">{link}</a></p>
        {:else}<p>{before ? "It is there already. This gives it a new version, and those who have it can choose to get it." : "A shelf that everybody can see."}{lacking.length ? ` Say ${lacking.join(" and ")} first.` : ""}</p>
          <button class="bordered" disabled={!!trouble.length || !!terms || !!step || !!lacking.length || !asked || elsewhere} onclick={() => (exchange.can.includes("passkeys") ? onItsPage() : void forEverybody())}>{before ? "Publish the new version" : "Publish it"}</button>
          {#if elsewhere}<p role="status">Go on in the window that opened. Nothing is published until you say so there.</p>
          {:else if lost}<p role="status">The page of the Exchange could not be reached from here. Make the file above, and choose it at <a href={exchange.at + "/publish"} target="_blank" rel="noreferrer">{exchange.at.replace("https://", "")}/publish</a>.</p>
          {:else if exchange.can.includes("passkeys")}<small>It opens a page of the Exchange, where you see it once more and say who you are. That takes a passkey and any name, and no e-mail address.</small>{/if}{/if}
      {/if}
</Paper>

<style>
  .things {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    max-height: 170px;
    overflow: auto;
  }
  .things > span {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 5px 12px 5px 5px;
    border: 1px solid var(--line);
  }
  .things b {
    font: 700 13px/1.1 var(--display);
  }
</style>
