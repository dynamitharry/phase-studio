<script lang="ts">
  // Hum a tune or beatbox a beat, and a band comes in round it. What comes out is a patch like any other.
  import { onMount, tick, untrack } from "svelte";
  import { Check, Drum, FileAudio, Mic, Minus, Music, Pause, Play, Plus, RotateCcw, Shuffle, Sparkles, X } from "lucide-svelte";
  import { getSampleBuffer, soundMap } from "@strudel/web";
  import { askSure } from "../question.svelte";
  import { ctx } from "../engine";
  import { clock, cycleNow } from "../playback.svelte";
  import { forget, keepSound, own } from "../own.svelte";
  import { patched, type Project } from "../projects";
  import type { Session } from "../session.svelte";
  import { roots, type Key } from "../patch/graph";
  import { surface } from "../patch/canvas";
  import { body, head } from "../takes/wav";
  import { LONGEST, fromFile, listen, type Ear } from "./ear";
  import { band, players, scoreOf, styles, type Ask, type Lead, type Sounds } from "./band";
  import { arrangeTune, beatOf, hitsIn, MOST, now as pitchNow, tuneOf, type Beat, type Hit, type Look, type Tune } from "./listen";
  import { choir, strokes } from "./throat";
  import { manners, perform } from "./singer";
  import { madeUp } from "./example";
  import { beating, inkOf, playing, sight, singing, waiting, type Ink, type Live } from "./scene";
  import { pitchName } from "../patch/graph";

  let { music, draft, start, keep, drop, close }: {
    music: Session;
    /** The project that is being made, once there is one. */
    draft?: Project;
    start: (p: Project) => Promise<void>;
    /** It stays, and is opened. */
    keep: () => void;
    /** It goes, and what was open comes back. */
    drop: () => Promise<void>;
    close: () => void;
  } = $props();
  type What = "tune" | "beat";
  let step = $state<"ready" | "listening" | "thinking" | "band">("ready"),
    what = $state<What>("tune"),
    trouble = $state(""),
    seconds = $state(0),
    /** The note or the drum that was heard last. */
    note = $state(""),
    silent = $state(true),
    asking = $state(false);
  let ear: Ear | undefined,
    live: Live[] = [],
    hits: Hit[] = [],
    tops: number[] = [];
  let tune = $state.raw<Tune>(),
    beat = $state.raw<Beat>(),
    looks = $state.raw<Look[]>(),
    sounds = $state.raw<Sounds>({}),
    style = $state(styles[0].name),
    key = $state.raw<Key>({ root: "D", mode: "minor" }),
    bpm = $state(96),
    turn = $state(0),
    lead = $state<Lead>("both"),
    manner = $state(manners[0].name),
    player = $state(players[0].name),
    busy = $state(false);
  /** What was recorded, for when it has to be made once more in another tempo or key. */
  let sung: { sound: Float32Array; rate: number } | undefined,
    settledAt = 0;
  const ask = (): Ask => ({ style, tune, beat, bpm, key, sounds, turn, lead, player }),
    score = $derived(scoreOf({ style, tune, beat, bpm, key, sounds, turn, lead, player })),
    sections = $derived(draft?.patch?.sections ?? []);
  const MOST_BPM = 200,
    LEAST_BPM = 50;

  // --- the ear -------------------------------------------------------------------
  async function hear(which: What) {
    if (asking || busy || step === "thinking") return;
    trouble = "";
    what = which;
    asking = true;
    const back = step;
    try {
      music.halt();
      const mine = await listen(() => void done());
      if (gone) return void mine.stop();
      ear = mine;
      live = [], hits = [], tops = [], seconds = 0, note = "", silent = true, eye = sight();
      step = "listening";
      await tick();
      doneButton?.focus({ preventScroll: true });
    } catch (e) {
      trouble = (e as Error).message;
      step = back;
    } finally {
      asking = false;
    }
  }
  async function done() {
    const mine = ear;
    if (!mine) return;
    ear = undefined;
    step = "thinking";
    await take(await mine.stop(), mine.rate);
  }
  async function again() {
    const mine = ear;
    ear = undefined;
    await mine?.stop();
    step = draft ? "band" : "ready";
    if (draft) void music.toggle();
  }
  let picker: HTMLInputElement;
  async function file(f?: File) {
    if (!f) return;
    picker.value = "";
    trouble = "";
    music.halt();
    try {
      const got = await fromFile(f);
      step = "thinking";
      await take(got.sound, got.rate);
    } catch (e) {
      trouble = (e as Error).message;
      step = draft ? "band" : "ready";
    }
  }
  async function pretend() {
    trouble = "";
    what = "tune";
    void ctx.resume();
    step = "thinking";
    await breath();
    const v = madeUp(ctx.sampleRate);
    await take(v.sound, v.rate);
  }
  /** Long enough for the page to be painted before a long sum. */
  const breath = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 20)));

  // --- what is made of it ----------------------------------------------------------
  /** Sounds that were kept on the way. Those that are not in the end result go with the others. */
  const made = new Set<string>();
  async function put(name: string, sides: Float32Array[], rate: number): Promise<string> {
    const s: [Float32Array, Float32Array] = [sides[0], sides[1] ?? sides[0]],
      file = await new Blob([head(rate, s[0].length, 16), body(s, 16)]).arrayBuffer(),
      before = new Set(own.names),
      kept = await keepSound(name, "audio/wav", file);
    // The very same sound may belong to a song that was kept before. Then it is not ours to throw away.
    if (!before.has(kept)) made.add(kept);
    // It is here before the first key, so that the first note is not lost.
    const bank = (soundMap as any).get()[kept]?.data?.samples;
    if (bank) await Promise.resolve((getSampleBuffer as any)({ s: kept, n: 0, note: 36 }, bank)).catch(() => {});
    return kept;
  }
  async function take(sound: Float32Array, rate: number) {
    step = "thinking";
    await breath();
    try {
      if (what === "tune") {
        const got = tuneOf(sound, rate, { ...(beat ? { bpm } : {}) });
        if (!got.tune) throw Error(sound.every((v) => Math.abs(v) < 0.003) ? "Nothing was heard. Is the right microphone chosen, and not muted?" : "No tune was found in that. Sing a few clear notes on “da” or “la”, a little closer to the microphone.");
        // The first that is heard says how fast it goes. Later ones follow.
        const first = !beat;
        tune = got.tune, looks = got.looks, key = got.tune.key, turn = 0;
        if (first) bpm = got.tune.bpm;
        sung = { sound, rate };
        settledAt = 0;
        await breath();
        const c = choir(sound, rate, looks, tune);
        sounds = { ...sounds, voice: await voice(), choir: c && { sound: await put("own_hum_choir", c.sound, rate), root: +c.root.toFixed(2) } };
        if (got.tune.more) trouble = `It went on for longer than ${MOST} bars. The first ${MOST} are used.`;
      } else {
        const got = beatOf(sound, rate, tune ? bpm : undefined);
        if (!got) throw Error("No beat was found in that. Try “boots and cats”, with a clear b, t and k.");
        beat = got;
        if (!tune) bpm = got.bpm;
        const cut = strokes(sound, rate, got),
          kit: NonNullable<Sounds["kit"]> = {};
        for (const [drum, x] of Object.entries(cut)) kit[drum as "kick"] = await put("own_hum_" + drum, [x], rate);
        sounds = { ...sounds, kit };
        if (!draft && style === styles[0].name) style = "Back room";
      }
      await write(true);
    } catch (e) {
      trouble = (e as Error).message;
      step = draft ? "band" : "ready";
    }
  }
  const named = () => `${style} in ${key.root} ${key.mode}`;
  /** The patch as it should be now. It comes in while the music goes on. */
  let wish = 0;
  async function write(anew = false) {
    const mine = ++wish,
      next = patched(named(), Math.round(bpm), band(ask()));
    busy = true;
    try {
      if (!draft) {
        await start(next);
        if (gone) return;
        step = "band";
        settledAt = performance.now();
        await music.toggle();
        return;
      }
      for (let i = 0; i < 400 && (music.waiting || music.busy); i++) {
        await new Promise((r) => setTimeout(r, 25));
        if (mine !== wish || gone) return;
      }
      if (anew) music.halt();
      draft.name = next.name;
      music.tempo(next.bpm);
      for (let i = 0; i < 100 && !(await music.fromPatch(next.patch!)); i++) await new Promise((r) => setTimeout(r, 25));
      if (gone) return;
      if (anew) {
        step = "band";
        settledAt = performance.now();
        await music.toggle();
      } else full();
    } finally {
      if (mine === wish) busy = false;
    }
  }
  /** Whoever chooses between bands wants to hear all of it, and not the bars where one is alone. It stays there. */
  function full() {
    const from = sections.slice(0, -1).reduce((n, s) => n + s.length, 0),
      last = sections.at(-1);
    if (!last || clock.status !== "Playing" || music.move.loop) return;
    music.travelTo(from, { name: last.name, start: from, length: last.length } as NonNullable<Session["move"]["loop"]>, style);
  }
  function choose(name: string) {
    if (name === style) return full();
    style = name;
    void write();
  }
  function other() {
    turn = (turn + 1) % 4;
    void write();
  }
  /** Another key for the same voice: every note goes to the nearest one in it. */
  async function rekey(next: Key) {
    key = next;
    if (tune) tune = arrangeTune(tune.sung, tune.off, { key: next, bpm: tune.bpm });
    turn = 0;
    await revoice();
  }
  async function revoice() {
    busy = true;
    try {
      if (tune && sung && lead !== "melody") {
        await breath();
        const name = await voice();
        sounds = { ...sounds, voice: name };
      }
    } catch (e) {
      busy = false;
      throw e;
    }
    await write();
  }
  /** The ways it has been sung already, so that going back to one of them is quick. */
  let ways = new Map<string, string>(),
    waysOf: unknown;
  async function voice(): Promise<string> {
    if (waysOf !== sung) (ways = new Map()), (waysOf = sung);
    const as = manners.find((m) => m.name === manner)!,
      is = [manner, bpm, as.free ? "" : key.root + key.mode].join(),
      had = ways.get(is);
    if (had) return had;
    const name = await put("own_hum_voice", perform(sung!.sound, sung!.rate, looks!, tune!, as, bpm), sung!.rate);
    ways.set(is, name);
    // A long song is large, so only the last few ways are kept at hand.
    for (const [old, sound] of ways) {
      if (ways.size <= 3) break;
      if (sound === name || sound === sounds.voice) continue;
      ways.delete(old);
      if (made.delete(sound)) await forget(sound).catch(() => {});
    }
    return name;
  }
  const say = (e: unknown) => (trouble = (e as Error).message);
  function leads(next: Lead) {
    if (next === lead) return full();
    lead = next;
    // The tempo or the key may have changed while nobody sang.
    void revoice().catch(say);
  }
  function sound(as: string) {
    if (as === manner) return full();
    manner = as;
    void revoice().catch(say);
  }
  function plays(who: string) {
    if (who === player) return full();
    player = who;
    void write();
  }
  let later: ReturnType<typeof setTimeout>;
  function pace(next: number) {
    bpm = Math.max(LEAST_BPM, Math.min(MOST_BPM, Math.round(next) || bpm));
    clearTimeout(later);
    later = setTimeout(() => void revoice().catch((e) => (trouble = e.message)), 260);
  }

  // --- leaving ------------------------------------------------------------------------
  let gone = false;
  /** Sounds that nothing uses any more. */
  async function sweep(code: string) {
    for (const name of made) if (!new RegExp(`\\b${name}\\b`).test(code)) await forget(name).catch(() => {});
  }
  async function stay() {
    if (!draft || busy) return;
    clearTimeout(later);
    gone = true;
    void sweep(JSON.stringify(draft.patch) + draft.code);
    keep();
  }
  async function leave() {
    if (step === "listening") return void again();
    if (draft && !(await askSure("Throw it away?", "The tune and everything that was made of it is gone then.", "Throw away"))) return;
    gone = true;
    clearTimeout(later);
    if (draft) {
      await drop();
      await sweep("");
    } else close();
  }
  function keys(e: KeyboardEvent) {
    if (document.querySelector("dialog[open]")) return;
    const on = e.target as HTMLElement;
    if (e.key === "Escape") (e.preventDefault(), void leave());
    else if (e.code === "Space" && !e.repeat && !on.closest("button, input, select, a")) {
      e.preventDefault();
      if (step === "listening") void done();
      else if (step === "band") void music.toggle();
    }
  }

  // --- the picture -----------------------------------------------------------------------
  let stage: HTMLCanvasElement,
    eye = sight(),
    ink: Ink | undefined,
    doneButton = $state<HTMLButtonElement>(),
    firstButton = $state<HTMLButtonElement>();
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  onMount(() => {
    firstButton?.focus({ preventScroll: true });
    let frame = 0,
      heardTo = 0,
      hitsAt = 0;
    const paint = (t: number) => {
      frame = requestAnimationFrame(paint);
      const w = stage.clientWidth,
        h = stage.clientHeight;
      if (!w || !h) return;
      ink ??= inkOf(stage.parentElement!);
      const c = surface(stage, w, h, Math.min(2, devicePixelRatio));
      if (step === "listening" && ear) {
        const now = ear.seconds;
        if (now < heardTo) heardTo = 0;
        if (now - heardTo > 0.012) {
          heardTo = now;
          if (what === "tune") {
            const p = pitchNow(ear.last(Math.round(ear.rate * 0.056)), ear.rate);
            live.push({ at: now, ...p });
            note = p.key === undefined ? "" : pitchName(p.key);
            if (note) silent = false;
          } else if (now - hitsAt > 0.09 || now < hitsAt) {
            hitsAt = now;
            // Only the newest seconds are asked again. What has been struck stays.
            const from = Math.max(0, now - 3);
            hits = [...hits.filter((x) => x.at < from + 0.3), ...hitsIn(ear.last(Math.round(ear.rate * 3)), ear.rate).map((x) => ({ ...x, at: x.at + from })).filter((x) => x.at >= from + 0.3 || from === 0)];
            note = hits.at(-1)?.drum ?? "";
            if (note) silent = false;
          }
          const every = 0.02;
          while (tops.length * every < now - every) {
            const back = Math.round((now - tops.length * every) * ear.rate),
              piece = ear.last(back).subarray(0, Math.round(every * ear.rate));
            let top = 0;
            for (const v of piece) top = Math.max(top, Math.abs(v));
            tops.push(top);
          }
        }
        if (Math.floor(now * 10) !== Math.floor(seconds * 10)) seconds = now;
        if (what === "tune") singing(c, w, h, live, now, eye(live), ink);
        else beating(c, w, h, hits, tops, 0.02, now, ink);
      } else if (step === "band") {
        const on = clock.status !== "Stopped",
          cycle = on ? music.localCycle(cycleNow()) : undefined;
        let at = 0,
          part = 0;
        if (cycle !== undefined) while (part < sections.length - 1 && cycle >= at + sections[part].length) at += sections[part++].length;
        const all = part === sections.length - 1,
          full = cycle === undefined || all || part > 1;
        playing(c, w, h, {
          score, key, tune, looks, cycle, lead,
          on: { lead: true, chords: full || part > 0 || style === styles[0].name || style === "Fog", bass: full || part > 0, drums: full },
          settled: calm.matches ? 1 : (t - settledAt - 350) / 1500,
        }, ink);
      } else waiting(c, w, h, calm.matches ? 0 : t / 1000 * (step === "thinking" ? 5 : 1), ink);
    };
    frame = requestAnimationFrame(paint);
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      clearTimeout(later);
      void ear?.stop();
    };
  });
  $effect(() => {
    // Another theme is another ink.
    void step;
    untrack(() => (ink = undefined));
  });
  const clockOf = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const facts = $derived([tune ? `${tune.notes.length} notes` : "", tune ? `${tune.bars} ${tune.bars === 1 ? "bar" : "bars"}` : "", beat ? "your beat" : ""].filter(Boolean).join(" · "));
</script>

<svelte:window onkeydown={keys} />
<div class={["hum", step]} role="dialog" aria-modal="true" aria-label="Hum">
  <div class="top">
    <strong>Hum</strong>
    {#if step === "band"}<span class="facts">{facts}</span>{/if}
    <div class="grow"></div>
    <button onclick={leave} aria-label={step === "listening" ? "Stop listening" : draft ? "Throw it away" : "Close"} title={step === "listening" ? "Stop listening" : draft ? "Throw it away" : "Close"}><X /></button>
  </div>
  <div class="stage">
    <canvas bind:this={stage} aria-hidden="true"></canvas>
    {#if step === "ready"}
      <div class="middle">
        <h1>Got a tune<br />in your head?</h1>
        <p>Hum it, sing it or whistle it. Phase finds the key and the tempo, and a band comes in round your voice.</p>
        <div class="ways">
          <button class="big first" bind:this={firstButton} disabled={asking} onclick={() => hear("tune")}><Mic />{asking && what === "tune" ? "Waiting for the microphone" : "Hum a tune"}</button>
          <button class="big" disabled={asking} onclick={() => hear("beat")}><Drum />{asking && what === "beat" ? "Waiting for the microphone" : "Beatbox a beat"}</button>
        </div>
        <div class="others">
          <button onclick={() => ((what = "tune"), picker.click())} disabled={asking}><FileAudio />Use a recording</button>
          <button onclick={pretend} disabled={asking}><Sparkles />Try it with a made-up voice</button>
        </div>
        <small aria-live="polite">{asking ? "The browser asks whether Phase may listen. Say yes to go on." : "What you sing stays in this browser."}</small>
      </div>
    {:else if step === "listening"}
      <div class="now" aria-live="off">
        <b>{note || "…"}</b>
      </div>
      {#if silent}<p class="hint">{what === "tune" ? "Sing now. “Da da da” is easiest to hear." : "Go on. “Boots and cats” is a beat."}</p>{/if}
    {:else if step === "thinking"}
      <div class="middle"><h1 class="soft">{what === "tune" ? "Finding your notes" : "Finding your beat"}</h1></div>
    {/if}
  </div>
  {#if trouble}<p class="trouble" role="alert">{trouble}<button aria-label="Close" onclick={() => (trouble = "")}><X /></button></p>{/if}
  {#if step === "listening"}
    <div class="foot listening">
      <span class="lamp" aria-hidden="true"></span><span class="count">{clockOf(seconds)}</span><small>of {clockOf(LONGEST)}</small>
      <div class="grow"></div>
      <button class="big" onclick={again}>Cancel</button>
      <button class="big first" bind:this={doneButton} onclick={done}><Check />Done</button>
    </div>
  {:else if step === "band"}
    <div class="foot bandrow">
      <div class="bands" role="group" aria-label="Band">
        {#each styles as s}<button aria-pressed={s.name === style} onclick={() => choose(s.name)}><b>{s.name}</b><small>{s.blurb}</small></button>{/each}
      </div>
      {#if tune && sounds.voice}
        <div class="leads">
          <div class="set who" role="group" aria-label="Who has the tune">
            <button aria-pressed={lead === "voice"} onclick={() => leads("voice")}><Mic />Your voice</button><button aria-pressed={lead === "both"} onclick={() => leads("both")}>Both</button><button aria-pressed={lead === "melody"} onclick={() => leads("melody")}><Music />Melody</button>
          </div>
          {#if lead !== "melody"}
            <div class="ways-of" role="group" aria-label="How you sound">
              {#each manners as m}<button aria-pressed={m.name === manner} title={m.blurb} onclick={() => sound(m.name)}>{m.name}</button>{/each}
            </div>
          {:else}
            <div class="ways-of" role="group" aria-label="What plays the tune">
              {#each players as p}<button aria-pressed={p.name === player} onclick={() => plays(p.name)}>{p.name}</button>{/each}
            </div>
          {/if}
        </div>
      {/if}
      <div class="tools">
        <button class="boxed" title={clock.status === "Playing" ? "Pause" : "Play"} aria-label={clock.status === "Playing" ? "Pause" : "Play"} onclick={() => music.toggle()}>{#if clock.status === "Playing"}<Pause fill="currentColor" />{:else}<Play fill="currentColor" />{/if}</button>
        <div class="set" role="group" aria-label="Tempo">
          <button aria-label="Slower" title="Slower" onclick={() => pace(bpm - 2)}><Minus /></button><span class="bpm"><b>{Math.round(bpm)}</b> BPM</span><button aria-label="Faster" title="Faster" onclick={() => pace(bpm + 2)}><Plus /></button>
        </div>
        <div class="set">
          <select aria-label="Key" value={key.root} onchange={(e) => rekey({ ...key, root: e.currentTarget.value })}>{#each roots as r}<option>{r}</option>{/each}</select>
          <select aria-label="Scale" value={key.mode} onchange={(e) => rekey({ ...key, mode: e.currentTarget.value })}>{#each ["major", "minor", "dorian", "mixolydian"] as m}<option>{m}</option>{/each}</select>
        </div>
        <button class="bordered" onclick={other} title="Put other chords under the same tune"><Shuffle />Other chords</button>
        <div class="grow"></div>
        <button class="bordered" disabled={asking || busy} onclick={() => hear("tune")}>{#if tune}<RotateCcw />Sing again{:else}<Mic />Add a tune{/if}</button>
        <button class="bordered" disabled={asking || busy} onclick={() => hear("beat")}>{#if beat}<RotateCcw />Beat again{:else}<Drum />Add a beat{/if}</button>
        <button class="big first" disabled={busy} onclick={stay}><Check />Keep it</button>
      </div>
    </div>
  {/if}
  <input hidden type="file" accept="audio/*,.m4a,.mp3,.wav,.ogg,.flac" bind:this={picker} onchange={(e) => file(e.currentTarget.files?.[0])} />
</div>

<style>
  .hum {
    position: fixed;
    inset: 0;
    z-index: 42;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    color: var(--ink);
    padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
    animation: come 0.35s both;
  }
  @keyframes come {
    from {
      opacity: 0;
    }
  }
  .grow {
    flex: 1;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 16px;
    height: 46px;
    padding: 0 6px 0 16px;
    flex: none;
  }
  .top strong {
    font: 800 21px/1 var(--display);
    font-stretch: 130%;
  }
  .top button {
    min-width: 40px;
    min-height: 40px;
  }
  .facts {
    color: var(--sub);
    font-size: 13px;
  }
  .stage {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .middle {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: safe center;
    overflow: auto;
    text-align: center;
    padding: 16px 20px 46px;
  }
  h1 {
    font: 850 clamp(34px, min(8vw, 11vh), 96px) / 1 var(--display);
    font-stretch: 135%;
    text-wrap: balance;
  }
  h1.soft {
    font-size: clamp(24px, 4.5vw, 52px);
  }
  .middle p {
    max-width: 52ch;
    margin: 22px 0 28px;
    font-size: 15px;
    line-height: 1.55;
    color: var(--soft);
  }
  .middle small {
    margin-top: 22px;
    color: var(--sub);
    font-size: 12.5px;
  }
  .ways,
  .others {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }
  .others {
    margin-top: 14px;
  }
  .others button {
    min-height: 40px;
    color: var(--sub);
  }
  .big {
    min-height: 48px;
    padding: 0 22px;
    font-size: 14.5px;
    border: 1px solid var(--edge);
    background: var(--bg);
  }
  .big.first {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--bg);
  }
  .big.first:not(:disabled):hover {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--on);
  }
  .now {
    position: absolute;
    right: 4vw;
    top: 50%;
    transform: translateY(-50%);
    width: 24%;
    text-align: center;
    pointer-events: none;
  }
  .now b {
    font: 850 clamp(36px, 8vw, 128px) / 1 var(--display);
    font-stretch: 110%;
  }
  .hint {
    position: absolute;
    left: 0;
    right: 32%;
    bottom: 12%;
    text-align: center;
    color: var(--soft);
    font-size: 15px;
    padding: 0 16px;
  }
  .trouble {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 6px 12px;
    color: var(--warn);
    font-size: 13.5px;
    line-height: 1.45;
    flex: none;
  }
  .foot {
    flex: none;
    border-top: 1px solid var(--line);
    background: var(--panel);
    height: auto;
    padding: 12px 14px;
  }
  .listening.foot {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .lamp {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--bad);
    animation: lamp 1.2s infinite alternate;
  }
  @keyframes lamp {
    to {
      opacity: 0.35;
    }
  }
  .count {
    font-size: 20px;
    font-variant-numeric: tabular-nums;
  }
  .foot small {
    color: var(--sub);
  }
  .bandrow {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
  .bands {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 8px;
  }
  .bands button {
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-start;
    gap: 5px;
    min-height: 68px;
    padding: 11px 13px;
    border: 1px solid var(--edge);
    white-space: normal;
    text-align: left;
  }
  .bands b {
    font: 800 17px/1.1 var(--display);
    font-stretch: 115%;
  }
  .bands small {
    font-size: 12px;
    line-height: 1.35;
  }
  .bands button[aria-pressed="true"] {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--on);
  }
  .bands button[aria-pressed="true"] small {
    color: inherit;
  }
  .leads {
    display: flex;
    align-items: center;
    gap: 8px 14px;
  }
  .who {
    flex: none;
  }
  .who button {
    padding: 0 14px;
  }
  .who button + button {
    border-left: 1px solid var(--edge);
  }
  .who [aria-pressed="true"] {
    background: var(--accent);
    color: var(--on);
  }
  .ways-of {
    display: flex;
    gap: 6px;
    min-width: 0;
    overflow: auto hidden;
    scrollbar-width: none;
  }
  .ways-of button {
    flex: none;
    min-height: 40px;
    padding: 0 14px;
    border: 1px solid var(--edge);
  }
  .ways-of [aria-pressed="true"] {
    border-color: var(--accent);
    color: var(--accent);
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .tools > button,
  .tools select {
    min-height: 40px;
  }
  .tools .boxed {
    width: 48px;
  }
  .tools [aria-pressed="true"] {
    border-color: var(--accent);
    color: var(--accent);
  }
  .set {
    display: flex;
    align-items: center;
    border: 1px solid var(--edge);
    height: 40px;
  }
  .set button {
    min-width: 38px;
    height: 100%;
  }
  .set select {
    height: 100%;
    min-height: 0;
    padding: 0 8px;
    background: none;
    border: 0;
    color: var(--soft);
    font-size: 13px;
  }
  .set option {
    background: var(--panel);
  }
  .bpm {
    min-width: 78px;
    text-align: center;
    color: var(--sub);
    font-size: 12.5px;
  }
  .bpm b {
    color: var(--ink);
    font-size: 15px;
  }
  @media (max-width: 1000px) {
    .bands {
      grid-auto-flow: column;
      grid-template-columns: none;
      grid-auto-columns: minmax(150px, 1fr);
      overflow: auto hidden;
      margin: 0 -14px;
      padding: 0 14px;
      scrollbar-width: none;
    }
  }
  @media (max-width: 760px) {
    .leads {
      flex-direction: column;
      align-items: stretch;
    }
    .who button {
      flex: 1;
      padding: 0 6px;
    }
    .ways-of {
      margin: 0 -14px;
      padding: 0 14px;
    }
  }
  @media (max-width: 600px) {
    .ways {
      flex-direction: column;
      width: min(320px, 100%);
    }
    .tools .big.first {
      flex: 1 1 100%;
    }
    .tools > .grow {
      display: none;
    }
    .tools > .bordered {
      flex: 1 1 40%;
    }
    .big {
      padding: 0 16px;
    }
  }
  @media (max-height: 560px) {
    .middle p {
      margin: 10px 0 14px;
    }
    .bands button {
      min-height: 0;
      padding: 8px 11px;
    }
    .bands small {
      display: none;
    }
    .bands b {
      font-size: 14px;
      white-space: nowrap;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .hum,
    .lamp {
      animation: none;
    }
  }
</style>
