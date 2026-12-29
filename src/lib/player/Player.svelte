<script lang="ts">
  // One piece, as whoever made it wants it met. Everything it needs comes from
  // the folder it lies in.
  import { onMount } from "svelte";
  import { Fullscreen, Headphones, House, Info, Play, RotateCcw, Shrink, Speaker, Square, Volume2, X } from "lucide-svelte";
  import { samples } from "@strudel/web";
  import { hexes, pickPalette, palettes } from "../artPalette";
  import { mix, waterfall } from "../audio";
  import { OWN, calm as calmed, cinematic } from "../cinema";
  import { giveClips } from "../clips.svelte";
  import { ctx, init, repl } from "../engine";
  import { events } from "../events";
  import { registerLibrary } from "../library";
  import { giveModels } from "../models.svelte";
  import { givePhotos } from "../photos.svelte";
  import { painted, type Patch } from "../patch/graph";
  import { compile } from "../patch/compile";
  import PatchView from "../patch/Patch.svelte";
  import Panel from "../panel/Panel.svelte";
  import { hands } from "../panel/hands";
  import { panelist } from "../panel/runtime.svelte";
  import { clock, cycleNow, tick, wake } from "../playback.svelte";
  import { patchesIn } from "../song/model";
  import { imported, project, ready as written, type Project } from "../projects";
  import { setScore } from "../score";
  import { session } from "../session.svelte";
  import { spatial } from "../space/engine";
  import { modes as visualModes } from "../visuals";
  import type { Asset, Parcel } from "./pack";
  import { cleanedShow, show as plainShow } from "./show";

  let parcel = $state.raw<Parcel>(),
    p = $state<Project>(project("")),
    phase = $state<"loading" | "ready" | "open" | "broken">("loading"),
    trouble = $state(""),
    done = $state(0),
    many = $state(1),
    missed = $state.raw<Asset[]>([]),
    about = $state(false),
    light = $state(false),
    full = $state(false),
    started = $state(false),
    said = $state("");
  const show = $derived(cleanedShow(parcel?.show) ?? plainShow());
  const grown = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let still = $state(grown),
    root = $state<HTMLElement>()!,
    screen: HTMLCanvasElement | undefined;
  const music = session(() => p, { halting: () => grip.panic() });
  const grip = hands(() => p, () => music.tracks),
    desk = panelist(() => p, music, grip),
    room = spatial({ space: music.room, sounding: music.sounding, song: music.localCycle, keep: () => {} });
  let analyzer = "ASCII";
  const own = $derived(!!p.patch && p.code === p.patch.code && !!painted(p.patch));
  const pictures = visualModes.filter(cinematic);
  const surface = $derived(show.with === "panel" && p.surface?.controls.length ? p.surface : undefined);

  // --- what it is made of ---------------------------------------------------------
  /** In the library a thing is tried behind glass: it reaches nothing that Phase keeps. */
  const shut = typeof self !== "undefined" && self.origin === "null";
  /** The studio shows how it will be met, before there is any folder. */
  const preview = () =>
    window.parent !== window && (shut || new URLSearchParams(location.search).has("preview"))
      ? new Promise<{ parcel: Parcel; files: Record<string, Uint8Array<ArrayBuffer>> }>((got) => {
          const hear = (e: MessageEvent) => {
            // Only the page it lies in, and only from the same place. Shut in, it has no place
            // of its own and nothing to lose, so it may be given something by any page.
            if (e.source !== window.parent || (!shut && e.origin !== location.origin) || !e.data?.phaseParcel) return;
            window.removeEventListener("message", hear);
            // Whoever handed it over may know that the device is slow.
            if (e.data.parcel.show?.light) light = true;
            got(e.data);
          };
          window.addEventListener("message", hear);
          window.parent.postMessage({ phasePlayer: "ready" }, shut ? "*" : location.origin);
        })
      : undefined;
  /** In the studio the notices lie beside the player, and not in it. */
  const beside = typeof location !== "undefined" && new URLSearchParams(location.search).has("preview") ? "../" : "./";
  let given: Record<string, Uint8Array<ArrayBuffer>> | undefined;
  /** One short silence, for a sound that was left out. */
  const hush = () => {
    const b = new Uint8Array(44 + 64),
      v = new DataView(b.buffer),
      text = (at: number, s: string) => [...s].forEach((c, i) => (b[at + i] = c.charCodeAt(0)));
    text(0, "RIFF"), v.setUint32(4, 100, true), text(8, "WAVEfmt "), v.setUint32(16, 16, true), v.setUint16(20, 1, true), v.setUint16(22, 1, true), v.setUint32(24, 8000, true), v.setUint32(28, 16000, true), v.setUint16(32, 2, true), v.setUint16(34, 16, true), text(36, "data"), v.setUint32(40, 64, true);
    return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
  };
  const loaded = new Map<string, Uint8Array<ArrayBuffer>>();
  async function fetched(a: Asset) {
    if (given) return void (given[a.path] && loaded.set(a.path, given[a.path]));
    const res = await fetch("./" + a.path);
    if (!res.ok) throw Error(String(res.status));
    loaded.set(a.path, new Uint8Array(await res.arrayBuffer()));
  }
  async function load(list: Asset[]) {
    phase = "loading";
    many = list.length + 1;
    done = 1;
    const failed: Asset[] = [];
    await Promise.all(list.map((a) => fetched(a).catch(() => failed.push(a)).then(() => done++)));
    missed = failed;
    phase = "ready";
  }
  async function unpack() {
    const all = parcel!.assets,
      of = (kind: string) => all.filter((a) => a.kind === kind && loaded.has(a.path));
    await givePhotos(Object.fromEntries(of("picture").map((a) => [a.name, loaded.get(a.path)!])));
    giveModels(Object.fromEntries(of("model").map((a) => [a.name, loaded.get(a.path)!])));
    giveClips(Object.fromEntries(of("film").map((a) => [a.name, URL.createObjectURL(new Blob([loaded.get(a.path)!], { type: a.type }))])));
    const quiet = hush();
    for (const a of all.filter((a) => a.kind === "sound")) {
      const data = loaded.get(a.path);
      await samples({ [a.name]: [data ? URL.createObjectURL(new Blob([data], { type: a.type })) : quiet] } as any, "");
    }
    const { library } = parcel!;
    const local = (v: any): any => (typeof v === "string" ? URL.createObjectURL(new Blob([given![v] ?? new Uint8Array()])) : Array.isArray(v) ? v.map(local) : Object.fromEntries(Object.entries(v).map(([k, o]) => [k, local(o)])));
    if (library.map && given) await samples(local(library.map), "");
    else if (library.map) await samples(library.map as any, new URL("./", location.href).href);
    else if (library.names.length) await registerLibrary();
  }
  /** The project as it was saved, in the scene it opens in. */
  function opening(): Project {
    const next = imported(JSON.parse(JSON.stringify(parcel!.project))),
      first = next.scenes.find((s) => s.name === show.scene);
    if (first) Object.assign(next, JSON.parse(JSON.stringify({ code: first.code, bpm: first.bpm, mix: first.mix, controls: first.controls, patch: first.patch, space: first.space ?? next.space })));
    next.master = show.volume;
    // No scene is louder than what was chosen here.
    for (const s of next.scenes) s.master = show.volume;
    if (next.surface) next.surface.locked = true;
    if (next.surface) written(next);
    if (light) lighten(next);
    return next;
  }
  const lighten = (q: Project) => {
    for (const patch of [q.patch, ...q.scenes.map((s) => s.patch)].flatMap(patchesIn)) for (const n of patch.nodes) if (n.values.world) n.values.world.quality = "low";
  };
  async function begin() {
    // The press itself has to wake the sound. After that there is time.
    const awake = ctx.resume();
    phase = "open";
    try {
      await awake;
      if (!repl) {
        await init(music.message);
        await unpack();
      }
      await reopen(true);
      started = true;
    } catch (e) {
      trouble = String((e as Error)?.message ?? e);
    }
  }
  async function reopen(sounding: boolean) {
    room.forget();
    music.begin();
    p = opening();
    await music.opened();
    // It is told which scene it stands in, so that there is one to glide from.
    const first = p.scenes.find((s) => s.name === show.scene);
    if (first) await music.launch(first);
    if (sounding) await music.toggle();
  }
  async function reset() {
    const was = clock.status !== "Stopped";
    said = "Back to how it opened";
    setTimeout(() => (said = ""), 1800);
    await reopen(was);
  }
  const playing = $derived(clock.status === "Playing");
  async function press() {
    if (playing) return music.halt();
    await music.toggle();
  }

  // --- pictures and time ----------------------------------------------------------
  const accent = () => hexes(getComputedStyle(document.documentElement).getPropertyValue("--accent"))[0] ?? "#a88cff";
  const ink = () => parcel?.look.palette.colors[0] ?? accent();
  let cache = "",
    notes: ReturnType<typeof events> = [];
  function picture(name: string) {
    if (name === analyzer) return true;
    if (!(name === OWN ? own : pictures.includes(name))) return false;
    analyzer = name;
    return true;
  }
  $effect(() => {
    if (!own && analyzer === OWN) analyzer = parcel?.look.visual === OWN ? "ASCII" : (parcel?.look.visual ?? "ASCII");
  });
  $effect(() => {
    if (music.ready) mix(p, music.tracks);
  });
  $effect(() => {
    calmed.still = still || !!parcel?.look.still;
  });
  onMount(() => {
    // The library may ask for a small picture of what is seen.
    const pose = (e: MessageEvent) => {
      if (!shut || e.source !== window.parent) return;
      // Whoever tries it says how loud, and may hear it without its effects.
      if (typeof e.data?.phaseLevel === "number" && Number.isFinite(e.data.phaseLevel)) {
        show.volume = Math.round(100 * Math.max(0, Math.min(1, e.data.phaseLevel)));
        p.master = show.volume;
        for (const s of p.scenes) s.master = show.volume;
      }
      if (Array.isArray(e.data?.phaseDry) && p.patch) {
        const dry = new Set(e.data.phaseDry),
          next = { ...($state.snapshot(p.patch) as Patch) };
        next.nodes = next.nodes.map((n) => ({ ...n, off: dry.has(n.id) || undefined }));
        next.code = compile(next).code;
        void music.fromPatch(next);
      }
      if (!e.data?.phaseLook || !screen?.width) return;
      requestAnimationFrame(() => {
        if (!screen?.width) return;
        const c = document.createElement("canvas"),
          k = Math.max(480 / screen.width, 270 / screen.height);
        (c.width = 480), (c.height = 270);
        waterfall(screen, analyzer, ink());
        c.getContext("2d")!.drawImage(screen, (480 - screen.width * k) / 2, (270 - screen.height * k) / 2, screen.width * k, screen.height * k);
        window.parent.postMessage({ phaseShot: c.toDataURL("image/jpeg", 0.75) }, "*");
      });
    };
    window.addEventListener("message", pose);
    let frame = 0,
      last = 0,
      art = 0,
      off = false;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (!music.ready || music.busy) return;
      if (now - last > 30) {
        last = now;
        tick();
        music.pass();
        const start = Math.floor(clock.cycle / 4) * 4,
          key = [start, repl.scheduler.cps, music.fresh].join("/");
        if (music.pattern && key !== cache) {
          cache = key;
          try {
            notes = events(music.pattern, start, start + 4, repl.scheduler.cps);
          } catch {
            notes = [];
          }
        }
        setScore({ voices: music.tracks.filter((t) => !p.mix[t.id]?.mute), notes, start, length: 4, cps: repl.scheduler.cps, playing, code: music.active, cycle: cycleNow });
      }
      if (screen?.clientWidth && now - art > (light || still ? 48 : 15)) {
        art = now;
        waterfall(screen, analyzer, ink());
      }
    };
    frame = requestAnimationFrame(loop);
    const sized = () => (full = !!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sized);
    // Coming back wakes the clock that is there. It never starts another one.
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    ctx.addEventListener("statechange", wake);
    desk.start();
    room.start();
    (async () => {
      const seen = await preview();
      if (seen) (given = seen.files), (parcel = seen.parcel);
      else {
        const res = await fetch("./project.json");
        if (!res.ok) throw Error("project.json is missing beside index.html");
        parcel = await res.json();
      }
      if (off) return;
      if (parcel?.version !== 1) throw Error("This piece was made for another version of Player");
      const { look } = parcel;
      for (const [k, v] of Object.entries(look.vars)) if (/^#[0-9a-f]{3,8}$/i.test(v)) document.documentElement.style.setProperty("--" + k, v);
      if (look.terminal) document.documentElement.dataset.terminal = "on";
      pickPalette(look.palette.colors.length ? { name: "Theirs", colors: hexes(look.palette.colors), ...(hexes(look.palette.paper)[0] ? { paper: hexes(look.palette.paper)[0] } : {}) } : palettes[0]);
      if (visualModes.includes(look.visual)) analyzer = look.visual;
      document.title = show.title || String(parcel.project.name);
      await load(parcel.assets.filter((a) => a.path));
    })().catch((e) => {
      phase = "broken";
      trouble = String(e?.message ?? e);
    });
    return () => {
      off = true;
      window.removeEventListener("message", pose);
      cancelAnimationFrame(frame);
      desk.stop();
      room.stop();
      document.removeEventListener("fullscreenchange", sized);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
      ctx.removeEventListener("statechange", wake);
    };
  });
  const away = (e: KeyboardEvent) => {
    if (e.key === "Escape" && about) about = false;
  };
  /** Where recordings come from, when they do not lie here. */
  const outside = $derived(parcel?.library.names.length && !parcel.library.map ? new URL(parcel.library.from).host : "");
</script>

<svelte:window onkeydown={away} />
<main class="player" bind:this={root} data-phase={phase} data-status={clock.status}>
  {#if music.ready && p.patch}
    <PatchView visible={false} covered={false} headless {p} dials={music.dials} move={music.move} queued={music.queued} error={music.error} locked={music.busy || !!music.queued} send={music.fromPatch} jump={music.navigate} open={() => {}} leave={() => {}} {pictures} {picture} artAccent={ink} exported={() => ({ code: "", save: () => {}, link: () => "" })} />
  {/if}
  {#if phase === "open"}
    <div class="sees">
      {#if music.ready}
        {#if surface}
          <Panel {p} {surface} {music} {desk} hands={grip} {room} screen={(el) => (screen = el)} still={still || light} />
        {:else}
          <canvas class="picture" {@attach (el) => ((screen = el), () => (screen = undefined))} aria-label="The picture of the music"></canvas>
          {#if p.scenes.length > 1}<div class="hours">{#each p.scenes as s}<button aria-pressed={music.activeScene === s.name} disabled={!!music.queued} onclick={() => music.launch(s)}>{s.name}</button>{/each}</div>{/if}
        {/if}
      {/if}
      {#if !started && !trouble}<p class="wait" role="status">One moment…</p>{/if}
    </div>
    <footer>
      <button class="go" aria-label={playing ? "Stop" : "Play"} disabled={!music.ready || music.busy} onclick={press}>{#if playing}<Square fill="currentColor" />{:else}<Play fill="currentColor" />{/if}</button>
      <label class="loud" title="Volume"><Volume2 /><input type="range" aria-label="Volume" min="0" max="100" bind:value={p.master} oninput={() => p.scenes.forEach((s) => (s.master = p.master))} style:--v={p.master + "%"} /></label>
      <button aria-label="Begin again" title="Back to how it opened" disabled={!music.ready || music.busy} onclick={reset}><RotateCcw /></button>
      {#if p.space?.on}
        <button aria-label={p.space.mode === "headphones" ? "Heard in headphones. Press for speakers" : "Heard in speakers. Press for headphones"} title={p.space.mode === "headphones" ? "Headphones" : "Speakers"} onclick={() => { const mode = p.space!.mode === "headphones" ? "speakers" : "headphones"; p.space!.mode = mode; for (const s of p.scenes) if (s.space) s.space.mode = mode; }}>{#if p.space.mode === "headphones"}<Headphones />{:else}<Speaker />{/if}<span>{p.space.mode === "headphones" ? "Headphones" : "Speakers"}</span></button>
        <button aria-pressed={p.space.listener.still} title="Listen from one place, whatever moves" onclick={() => (p.space!.listener.still = !p.space!.listener.still)}><House /><span>Stay put</span></button>
      {/if}
      <p role="status">{music.error || said || show.line}</p>
      <button aria-label="About" title="About" aria-expanded={about} onclick={() => (about = !about)}><Info /></button>
      {#if typeof document !== "undefined" && !shut && document.fullscreenEnabled}<button aria-label={full ? "Leave fullscreen" : "Fullscreen"} onclick={() => (full ? document.exitFullscreen() : root.requestFullscreen()).catch(() => {})}>{#if full}<Shrink />{:else}<Fullscreen />{/if}</button>{/if}
    </footer>
  {:else}
    <div class="cover" style:background-image={show.cover ? `linear-gradient(#0006, #000c), url(${show.cover})` : undefined}>
      <h1>{show.title || String(parcel?.project.name ?? "")}</h1>
      {#if show.by}<p class="by">{show.by}</p>{/if}
      {#if phase === "broken"}
        <p class="bad" role="alert">It could not be opened. {trouble}</p>
        <button class="bordered" onclick={() => location.reload()}>Try again</button>
      {:else if phase === "loading"}
        <div class="bar" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round((100 * done) / many)}><i style:width={(100 * done) / many + "%"}></i></div>
      {:else}
        {#if missed.length}
          <p class="bad" role="alert">{missed.length === 1 ? "One file" : missed.length + " files"} did not arrive: {missed.map((a) => a.name.replace(/^own_/, "")).join(", ")}.</p>
          <button class="bordered" onclick={() => load([...missed])}>Fetch again</button>
        {/if}
        {#if show.line}<p class="line">{show.line}</p>{/if}
        <button class="enter" onclick={begin}><Play fill="currentColor" />{missed.length ? "Play without" : "Play"}</button>
        {#if parcel?.project.space && (parcel.project.space as any).on}<small>Best in headphones</small>{/if}
      {/if}
      <button class="under" onclick={() => (about = true)}>About</button>
    </div>
  {/if}
  {#if trouble && phase === "open"}<p class="bad over" role="alert">{trouble} <button onclick={() => location.reload()}>Try again</button></p>{/if}
  {#if about}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="shade" onclick={() => (about = false)}></div>
    <div class="about" role="dialog" aria-label="About">
      <button class="close" aria-label="Close" onclick={() => (about = false)}><X /></button>
      <h2>{show.title || String(parcel?.project.name ?? "")}</h2>
      {#if show.by}<p>By {show.by}</p>{/if}
      {#if show.credits}<p class="text">{show.credits}</p>{/if}
      <h3>The music</h3>
      <p class="text">{show.terms || "Whoever made this has not said what may be done with the music and its files. Ask before you use them."}</p>
      <h3>For you</h3>
      <label class="tick"><input type="checkbox" bind:checked={still} />Calmer: the picture does not pulse</label>
      <label class="tick"><input type="checkbox" bind:checked={light} onchange={() => light && lighten(p)} />Lighter pictures, for a slower device</label>
      <h3>The player</h3>
      <p>Made with Phase, which is built on Strudel. Free software under <a href={beside + "LICENSE.txt"} target="_blank">AGPL-3.0-or-later</a>, without warranty. Take <a href={beside + "source.zip"} download>its complete source</a> {#if beside === "./"}and <a href="./project.json" target="_blank">this piece as text</a>{/if}. Fonts: <a href={beside === "./" ? "./licences/fonts.txt" : "../font-license.txt"} target="_blank">OFL</a>.</p>
      <p>{outside ? `Recordings are fetched from ${outside} while it plays, which then sees your address.` : "Nothing is fetched from anywhere else by the player."} Nothing about you is kept.</p>
    </div>
  {/if}
</main>

<style>
  /* In somebody else's page, that page goes on scrolling. */
  :global(html, body) {
    overscroll-behavior: auto !important;
  }
  :global(body > #player) {
    display: block !important;
    min-width: 0;
    min-height: 0;
  }
  .player {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--bg);
    overflow: hidden;
  }
  .sees {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .picture {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .hours {
    position: absolute;
    left: 12px;
    bottom: 12px;
    display: flex;
    gap: 6px;
  }
  .hours button {
    padding: 14px 18px;
    background: var(--panel);
    color: var(--ink);
  }
  .wait {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    pointer-events: none;
  }
  footer {
    display: flex;
    align-items: center;
    gap: 2px;
    height: auto;
    min-height: 52px;
    padding: 0 6px;
    border-top: 1px solid var(--line);
    background: var(--panel);
  }
  footer button {
    min-width: 44px;
    min-height: 44px;
  }
  footer p {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: center;
    color: var(--soft);
    font-size: 13px;
  }
  .go {
    width: 60px;
    color: #050506;
    background: var(--accent);
  }
  button[aria-pressed="true"] {
    color: #050506;
    background: var(--accent);
  }
  .loud {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 8px;
  }
  .loud input {
    width: 84px;
  }
  .cover {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    padding: 24px;
    text-align: center;
    background-size: cover;
    background-position: center;
  }
  h1 {
    font: 850 clamp(34px, 9vw, 120px) / 0.92 var(--display);
    font-stretch: 120%;
    color: var(--ink);
    text-wrap: balance;
  }
  .by {
    color: var(--soft);
  }
  .line {
    max-width: 40ch;
    font-size: 16px;
    line-height: 1.5;
  }
  .enter {
    padding: 18px 40px;
    font: 750 22px/1 var(--display);
    color: #050506;
    background: var(--accent);
  }
  .under {
    margin-top: 12px;
    color: var(--sub);
    min-height: 44px;
  }
  .bar {
    width: min(320px, 70%);
    min-height: 0;
    height: 6px;
    padding: 0;
    border: 0;
    background: var(--line);
  }
  .bar i {
    display: block;
    height: 100%;
    margin: 0;
    border-radius: 0;
    background: var(--accent);
  }
  .bad {
    color: var(--bad);
    max-width: 52ch;
  }
  .over {
    position: absolute;
    left: 12px;
    right: 12px;
    top: 12px;
    padding: 12px;
    background: var(--panel);
  }
  .shade {
    position: absolute;
    inset: 0;
    z-index: 3;
    background: #0009;
  }
  .about {
    position: absolute;
    z-index: 4;
    right: 0;
    top: 0;
    bottom: 0;
    width: min(440px, 100%);
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 22px;
    background: var(--panel);
    border-left: 1px solid var(--line);
    line-height: 1.55;
    font-size: 14px;
  }
  .close {
    position: absolute;
    right: 8px;
    top: 8px;
    min-width: 44px;
    min-height: 44px;
  }
  .about h2 {
    font: 800 28px/1 var(--display);
    padding-right: 40px;
  }
  .about h3 {
    margin-top: 12px;
    font: 750 16px/1.2 var(--display);
  }
  .about a {
    color: var(--accent);
    text-decoration: underline;
  }
  .text {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .tick {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 36px;
  }
  @media (max-width: 720px) {
    footer span {
      display: none;
    }
  }
  @media (max-width: 480px) {
    footer p {
      display: none;
    }
    footer {
      justify-content: space-between;
    }
    footer button {
      min-width: 40px;
      padding: 6px;
    }
    .loud :global(svg) {
      display: none;
    }
    .loud input {
      width: 64px;
    }
  }
</style>
