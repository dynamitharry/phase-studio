<script lang="ts">
  // From a project to a small site. It is seen as others will meet it, and
  // everything that leaves this browser is named, before there is a file.
  import { onMount } from "svelte";
  import { base } from "$app/paths";
  import { Check, Copy, Download, ImagePlus, X } from "lucide-svelte";
  import { clips, restoreClips } from "$lib/clips.svelte";
  import { recordings } from "$lib/library";
  import { models, restoreModels } from "$lib/models.svelte";
  import { own } from "$lib/own.svelte";
  import { photos, restorePhotos } from "$lib/photos.svelte";
  import type { Project } from "$lib/projects";
  import { folder, look, parcel, snippet, zipped } from "./pack";
  import { problems, review, without } from "./review";
  import { show as plainShow, type Right } from "./show";
  let { p, visual, still, close, quiet }: { p: Project; visual: string; still: boolean; close: () => void; /** Stop the music here, so that the two are not heard at once. */ quiet: () => void } = $props();
  // svelte-ignore state_referenced_locally
  p.show ??= plainShow(p.name);
  // svelte-ignore state_referenced_locally
  if (!p.surface?.controls.length) p.show.with = "picture";
  const s = $derived(p.show!);
  let step = $state(""),
    wrong = $state(""),
    made = $state(""),
    size = $state(0),
    device = $state("Tablet"),
    frame = $state<HTMLIFrameElement>(),
    seen = $state(0),
    url = $state(""),
    copied = $state(false),
    known = $state(false),
    room = $state({ w: 600, h: 500 });
  const devices: Record<string, [number, number]> = { Phone: [390, 760], Tablet: [1112, 790], Desktop: [1440, 860] };
  const scale = $derived(Math.min(1, room.w / devices[device][0], room.h / devices[device][1]));
  const r = $derived(review($state.snapshot(p) as Project, { sounds: own.names, pictures: photos.names, films: clips.names, models: models.names, library: recordings }));
  const left = $derived(known ? problems(r, s.rights, s.left, s.read) : []);
  const readIt = $derived(s.read === r.mark + r.requests.join());
  let dialog = $state<HTMLElement>()!;
  onMount(() => {
    quiet();
    dialog.focus();
    Promise.allSettled([restorePhotos(), restoreClips(), restoreModels()]).then(() => (known = true));
    const hear = async (e: MessageEvent) => {
      if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin || e.data?.phasePlayer !== "ready") return;
      try {
        frame.contentWindow!.postMessage({ phaseParcel: true, ...(await parcel($state.snapshot(p) as Project, $state.snapshot(s), r, look(visual, still))) }, location.origin);
      } catch (e) {
        wrong = String((e as Error)?.message ?? e);
      }
    };
    window.addEventListener("message", hear);
    return () => {
      window.removeEventListener("message", hear);
      if (made) URL.revokeObjectURL(made);
    };
  });
  // Changed since the file was made, so the file is an old one.
  $effect(() => {
    JSON.stringify(s);
    return () => {
      if (made) URL.revokeObjectURL(made);
      made = "";
    };
  });
  async function make() {
    wrong = "";
    step = "Reading your files";
    try {
      const blob = await zipped($state.snapshot(p) as Project, $state.snapshot(s), r, look(visual, still), (text) => (step = text));
      if (made) URL.revokeObjectURL(made);
      made = URL.createObjectURL(blob);
      size = blob.size;
    } catch (e) {
      wrong = String((e as Error)?.message ?? e);
    } finally {
      step = "";
    }
  }
  async function cover(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = "";
    if (!file) return;
    try {
      // Drawn anew, so that nothing the camera wrote in the file goes along.
      const img = await createImageBitmap(file),
        k = Math.min(1, 1280 / Math.max(img.width, img.height)),
        c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      s.cover = c.toDataURL("image/jpeg", 0.84);
    } catch {
      wrong = `${file.name} is not a picture this browser can read`;
    }
  }
  const web = $derived(/^https:\/\/[^\s"<>]+$/.test(url.trim()) ? url.trim() : "");
  async function copy() {
    await navigator.clipboard?.writeText(snippet(web, s.title || p.name)).catch(() => {});
    copied = true;
    setTimeout(() => (copied = false), 1500);
  }
  const mb = (n: number) => (n / 1e6).toFixed(1) + " MB";
</script>

<div class="publish" role="dialog" aria-label="Player" aria-modal="true" tabindex="-1" bind:this={dialog}>
  <div class="top"><h2>Player</h2><p>A small site with this piece in it. You put it on the web yourself, if you want to.</p><button aria-label="Close" onclick={close}><X /></button></div>
  <div class="two">
    <div class="form fields">
      <h3>How it is met</h3>
      <label>Title<input bind:value={s.title} maxlength="80" placeholder={p.name} /></label>
      <label>By<input bind:value={s.by} maxlength="80" placeholder="Nobody is named unless you write it" /></label>
      <label>What to do, in one line<input bind:value={s.line} maxlength="140" placeholder="Hold a light and drag across the garden." /></label>
      <label>They play it with<select bind:value={s.with}><option value="panel" disabled={!p.surface?.controls.length}>The panel{p.surface?.controls.length ? "" : " (make one first)"}</option><option value="picture">A few buttons and the picture</option></select></label>
      {#if p.scenes.length}<label>Opens in<select bind:value={s.scene}><option value="">As it stands now</option>{#each p.scenes as k}<option>{k.name}</option>{/each}</select></label>{/if}
      <label>Volume from the start <output>{s.volume}%</output><input type="range" min="0" max="100" bind:value={s.volume} style:--v={s.volume + "%"} /></label>
      {#if s.volume > 85}<small class="warn">Loud, for somebody who does not know what is coming.</small>{/if}
      <div class="cover">
        {#if s.cover}<img src={s.cover} alt="Cover" /><button onclick={() => (s.cover = "")}>Take away</button>{:else}<label class="file bordered"><ImagePlus />Choose a cover<input type="file" accept="image/*" onchange={cover} /></label>{/if}
      </div>
      <label>Credits<textarea rows="3" maxlength="2000" bind:value={s.credits}></textarea></label>
      <label>What others may do with the music<textarea rows="2" maxlength="400" bind:value={s.terms} placeholder="For example: CC BY 4.0. Without this, Player asks people to ask you first."></textarea></label>

      <h3>What leaves this browser</h3>
      <p>{r.includes.join(", ")}. Not your other projects, not your history and nothing about you.</p>
      {#each r.own as o (o.key)}
        {const out = $derived(s.left.includes(o.key))}
        <div class={["asset", { bad: !out && (o.missing || !["mine", "allowed"].includes(s.rights[o.key])) }]}>
          <b>{o.name.replace(/^own_/, "")}</b><small>{o.kind} · {o.by.join(", ") || "the code"}</small>
          {#if out}<small>Left out. {without(o)}</small>
          {:else if o.missing}<small class="warn">It is not in this browser. {o.by.join(" and ")} needs it back, or another one in its place.</small>
          {:else}
            <select aria-label={"May " + o.name + " be handed on?"} value={s.rights[o.key] ?? ""} onchange={(e) => (s.rights[o.key] = e.currentTarget.value as Right)}><option value="" disabled>May it be handed on?</option><option value="mine">I made it</option><option value="allowed">I have permission</option><option value="unclear">I am not sure</option></select>
            {#if s.rights[o.key] === "unclear"}<small class="warn">Then leave it out, or use another. Anybody can take a file out of a site.</small>{/if}
          {/if}
          <button onclick={() => (s.left = out ? s.left.filter((k) => k !== o.key) : [...s.left, o.key])}>{out ? "Take it along" : "Leave it out"}</button>
        </div>
      {/each}
      {#if r.own.length}<small>Sounds, films and models go along as they are, with whatever is written inside the files. Pictures are drawn anew.</small>{/if}
      {#if r.library.length}
        <div class="asset"><b>{r.library.map((l) => l.name).join(", ")}</b><small>From the free library VCSL, CC0. {s.pack ? `${r.library.reduce((n, l) => n + l.files, 0)} recordings go along.` : "Fetched from cdn.jsdelivr.net while it plays, which then sees the address of whoever listens."}</small>
          <label class="tick"><input type="checkbox" bind:checked={s.pack} />Take the recordings along</label></div>
      {/if}
      {#if r.written.length || r.requests.length}
        <div class={["asset", { bad: !readIt }]}>
          <b>Written by hand</b>
          {#if r.written.length}<small>{r.written.join(", ")}</small>{/if}
          {#each r.requests as q}<small class="warn">Asks for {q}</small>{/each}
          <small>It runs in the browser of whoever opens the site.</small>
          <label class="tick"><input type="checkbox" checked={readIt} onchange={(e) => (s.read = e.currentTarget.checked ? r.mark + r.requests.join() : "")} />I have read it, and it does what I want</label>
        </div>
      {/if}
      {#each r.unsupported as u}<p class="warn">{u}</p>{/each}

      <h3>The file</h3>
      {#if left.length}<ul>{#each left as l}<li>{l.text}</li>{/each}</ul>{/if}
      {#if made}
        <a class="bordered go" href={made} download={folder(s.title || p.name) + ".zip"}><Download />Save {folder(s.title || p.name)}.zip · {mb(size)}</a>
        <small>Unpack it and put the folder on GitHub Pages, Cloudflare Pages or any web server. README.txt says how. Nothing has been sent anywhere.</small>
      {:else}
        <button class="bordered go" disabled={!known || !!left.length || !!step} onclick={make}>{step || "Make the file"}</button>
      {/if}
      {#if wrong}<p class="warn" role="alert">{wrong}</p>{/if}
      <h3>On another page</h3>
      <label>When it is on the web, its address<input bind:value={url} placeholder="https://" inputmode="url" /></label>
      {#if web}<pre>{snippet(web, s.title || p.name)}</pre><button class="bordered" onclick={copy}>{#if copied}<Check />Copied{:else}<Copy />Copy{/if}</button>{/if}
    </div>
    <div class="see">
      <div class="sizes" role="group" aria-label="Screen">{#each Object.keys(devices) as d}<button aria-pressed={device === d} onclick={() => (device = d)}>{d}</button>{/each}<span></span><button onclick={() => seen++}>Show the changes</button></div>
      <div class="space" bind:clientWidth={room.w} bind:clientHeight={room.h}>
        {#if known}{#key seen}<iframe bind:this={frame} title="As it will be met" src={base + "/player-kit/index.html?preview"} allow="autoplay; fullscreen" style:width={devices[device][0] + "px"} style:height={devices[device][1] + "px"} style:transform={`translate(-50%, -50%) scale(${scale})`}></iframe>{/key}{/if}
      </div>
    </div>
  </div>
</div>

<style>
  .publish {
    position: fixed;
    inset: 0;
    z-index: 33;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    outline: none;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 10px 18px;
    border-bottom: 1px solid var(--line);
    background: var(--panel);
  }
  .top p {
    flex: 1;
    color: var(--sub);
  }
  h2 {
    font: 850 26px/1 var(--display);
  }
  h3 {
    font: 750 18px/1.2 var(--display);
    margin: 14px 0 0;
  }
  .two {
    flex: 1;
    display: flex;
    min-height: 0;
  }
  .form {
    width: 400px;
    flex: none;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 11px;
    padding: 6px 18px 40px;
    border-right: 1px solid var(--line);
  }
  label {
    display: grid;
    gap: 5px;
    font-size: 12px;
    color: var(--soft);
  }
  input:not([type="range"], [type="checkbox"], [type="file"]),
  textarea {
    padding: 9px;
    color: var(--ink);
    background: var(--panel);
    border: 1px solid var(--line);
    font: inherit;
    font-size: 13px;
    resize: vertical;
  }
  select {
    min-width: 0;
    padding: 9px 24px 9px 9px;
    color: var(--ink);
    background-color: var(--panel);
    border: 1px solid var(--line);
    font-size: 13px;
  }
  input[type="range"] {
    width: 100%;
  }
  p,
  small,
  li {
    color: var(--sub);
    font-size: 12px;
    line-height: 1.55;
  }
  li {
    margin-left: 16px;
    list-style: square;
    color: var(--warn);
  }
  .publish .warn {
    color: var(--warn);
  }
  .asset {
    display: grid;
    gap: 5px;
    padding: 10px 12px;
    border: 1px solid var(--line);
    overflow-wrap: anywhere;
  }
  .asset.bad {
    border: 1px dashed var(--warn);
  }
  .asset button {
    justify-self: start;
    padding-left: 0;
  }
  .tick {
    display: flex;
    align-items: center;
    gap: 9px;
    min-height: 26px;
  }
  .file {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 10px;
    cursor: pointer;
  }
  .file input {
    position: absolute;
    opacity: 0;
    width: 1px;
    height: 1px;
  }
  .cover img {
    width: 100%;
    max-height: 170px;
    object-fit: cover;
  }
  .go {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 14px;
    color: #050506;
    background: var(--accent);
  }
  .go:disabled {
    opacity: 0.45;
  }
  pre {
    padding: 10px;
    font-size: 11px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: var(--panel);
    user-select: all;
  }
  .see {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .sizes {
    display: flex;
    gap: 2px;
    padding: 8px;
  }
  .sizes span {
    flex: 1;
  }
  .sizes button[aria-pressed="true"] {
    color: #050506;
    background: var(--accent);
  }
  .space {
    position: relative;
    flex: 1;
    margin: 0 14px 14px;
    overflow: hidden;
  }
  iframe {
    position: absolute;
    left: 50%;
    top: 50%;
    border: 0;
    outline: 1px solid var(--edge);
  }
  @media (max-width: 600px) {
    .two {
      flex-direction: column;
      overflow-y: auto;
    }
    .form {
      width: auto;
      overflow: visible;
      border-right: 0;
      border-bottom: 1px solid var(--line);
    }
    .see {
      flex: none;
      height: 80%;
    }
    .sizes {
      flex-wrap: wrap;
    }
  }
</style>
