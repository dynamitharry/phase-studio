<script lang="ts">
  // Everything that was recorded, and everything that can be made of it.
  import { AudioLines, Circle, Download, FileMusic, History, Layers, Pencil, Play, Piano, Redo2, Square, Trash2, Undo2, Video, X } from "lucide-svelte";
  import { askName, askSure } from "../question.svelte";
  import type { Target } from "../panel/reach";
  import type { Project } from "../projects";
  import { ways, type Way } from "../shoot";
  import { beginOf, endOf, songOf, type Take } from "./log";
  import { compared, readMidi, writeMidi } from "./midi";
  import NewSound from "./NewSound.svelte";
  import type { KeptSound } from "./resample";
  import { fileOf, masterWav, plain, stemWav, stemsOf, stemsZip, type Kind, type Stem } from "./stems";
  import { save, type Studio } from "./studio.svelte";
  import Timeline from "./Timeline.svelte";

  let { p, takes, targets, stopped, put, code }: {
    p: Project;
    takes: Studio;
    targets: () => Map<string, Target>;
    /** Nothing can begin now, since the piece is paused. */
    stopped: boolean;
    put?: (k: KeptSound) => boolean;
    code: (line: string) => void;
  } = $props();
  let panel = $state<"" | "stems" | "midi" | "film" | "sound">(""),
    kind = $state<Kind>("processed"),
    span = $state<[number, number]>(),
    answer = $state(""),
    past = $state.raw<Take[]>([]),
    ahead = $state.raw<Take[]>([]),
    held: Take | undefined,
    /** What is being moved right now. It is saved when the hand lets go. */
    moving = $state.raw<Take>();
  const saved = $derived(takes.take),
    take = $derived(moving && moving.id === saved?.id ? moving : saved),
    sound = $derived(take && takes.sound(take.id)),
    reel = $derived(take && takes.reel(take.id)),
    playing = $derived(takes.playing && takes.playing.id === take?.id ? takes.playing : undefined),
    song = $derived(take && panel === "midi" ? songOf(take) : undefined),
    label = $derived(take ? `${plain(p.name)} - ${take.name}` : ""),
    bpm = $derived(take ? [...new Set(take.tempo.map((t) => Math.round(t.cps * 2400) / 10))] : []);
  let seen = "";
  $effect(() => {
    if (saved?.id === seen) return;
    seen = saved?.id ?? "";
    past = ahead = [];
    span = undefined;
    answer = "";
  });
  const clock = (s: number) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"),
    size = (n: number) => (n > 1e9 ? (n / 1e9).toFixed(1) + " GB" : n > 1e6 ? Math.round(n / 1e6) + " MB" : Math.ceil(n / 1e3) + " kB"),
    when = (t: number) => new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  function change(next: Take, last: boolean) {
    held ??= saved;
    if (!last) return void (moving = next);
    if (held) past = [...past.slice(-99), held];
    ahead = [];
    held = moving = undefined;
    takes.change(next);
  }
  function step(back: boolean) {
    const next = (back ? past : ahead).at(-1);
    if (!next || !saved) return;
    if (back) ((past = past.slice(0, -1)), (ahead = [...ahead, saved]));
    else ((ahead = ahead.slice(0, -1)), (past = [...past, saved]));
    takes.change(next);
  }
  function keys(e: KeyboardEvent) {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z" || (e.target instanceof HTMLInputElement && e.target.type === "text")) return;
    e.preventDefault();
    step(!e.shiftKey);
  }
  async function rename() {
    if (!saved) return;
    const name = await askName("Rename the take", saved.name, { yes: "Rename" });
    if (name && saved) takes.change({ ...saved, name });
  }
  async function remove() {
    const it = saved;
    if (it && (await askSure(`Delete ${it.name}?`, "What was played in it is gone from this project, and its sound too.", "Delete"))) takes.remove(it.id);
  }
  async function master() {
    if (!sound) return;
    const blob = await takes.work("Writing the WAV", (step, off) => masterWav(sound, step, off));
    if (blob) save(blob, label + ".wav");
  }
  let stems = $state.raw<Stem[]>();
  $effect(() => {
    stems = undefined;
    if (panel !== "stems" || !sound) return;
    let gone = false;
    stemsOf(sound, kind).then((s) => !gone && (stems = s));
    return () => (gone = true);
  });
  const bars = (t: Take) => `Bar ${+(beginOf(t) + 1).toFixed(3)} is at the first sample. The tempo there is ${+(t.tempo[0].cps * 240).toFixed(3)} beats a minute.`;
  async function allStems() {
    if (!sound || !take) return;
    const it = take,
      blob = await takes.work("Packing the tracks", (step, off) => stemsZip(label, sound, kind, bars(it), step, off));
    if (blob) save(blob, `${label} - ${kind === "dry" ? "dry stems" : "stems"}.zip`);
  }
  async function oneStem(s: Stem, i: number) {
    if (!sound) return;
    const blob = await takes.work("Writing " + s.name, (step, off) => stemWav(sound, s, step, off));
    if (blob) save(blob, fileOf(label, i, s.name));
  }
  async function compare(e: Event & { currentTarget: HTMLInputElement }) {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = "";
    if (!f || !song) return;
    try {
      const c = compared(song, readMidi(new Uint8Array(await f.arrayBuffer())));
      answer = c.missing + c.extra || c.says.length ? `${c.same} notes are the same. ${c.says.join(". ")}.` : `All ${c.same} notes are the same, and so is the tempo.`;
    } catch (e) {
      answer = e instanceof Error ? e.message : String(e);
    }
  }
  const bent = $derived(panel === "midi" && take ? take.notes.filter((n) => Math.abs(n.note - Math.round(n.note)) > 0.05).length : 0);
  const open = (k: typeof panel) => (panel = panel === k ? "" : k);
  const show = (to: string, v: number) => targets().get(to)?.show(v) ?? (/^(mute|solo)\//.test(to) ? (v > 0.5 ? "on" : "off") : Math.round(v * 100) + "%");
  const turning = (to: string) => /^(mute|solo)\//.test(to) || targets().has(to);
</script>

<svelte:window onkeydown={keys} />
<section class="takes" aria-label="Takes">
  <div class="side">
    <div class="next">
      <button class={["go", { on: takes.running }]} disabled={takes.waiting || (stopped && !takes.running)} onclick={takes.press}>{#if takes.running}<Square fill="currentColor" />Finish {clock(takes.seconds)}{:else}<Circle fill="currentColor" />Record a take{/if}</button>
      {#if takes.running}
        <button onclick={takes.drop}><X />Discard</button>
        <p role="status">{size(takes.running.capture.bytes + (takes.filming?.bytes ?? 0))} so far{takes.filming ? ", with the picture" : ""}. Up to 10 minutes.</p>
      {:else}
        <label class="tick"><input type="checkbox" checked={takes.settings.apart} onchange={(e) => takes.set({ apart: e.currentTarget.checked })} />Every track by itself too</label>
        <label class="tick"><input type="checkbox" checked={takes.settings.picture} onchange={(e) => takes.set({ picture: e.currentTarget.checked })} />The picture too</label>
      {/if}
    </div>
    <div class="list" role="listbox" aria-label="Takes in this project">
      {#each takes.list as t (t.id)}
        <button role="option" aria-selected={t.id === take?.id} class={{ chosen: t.id === take?.id }} onclick={() => takes.choose(t.id)}>
          <b>{t.name}</b><span>{clock(t.seconds)}, {when(t.when)}</span>
          <span class={{ here: takes.sound(t.id) }}>{takes.sound(t.id) ? "sound is here" : "only what was played"}{takes.reel(t.id) ? ", film" : ""}</span>
        </button>
      {/each}
    </div>
    <p class="small">What was played is saved with the project. Sound and film stay until this page is closed, so save the ones you want.</p>
  </div>
  <div class="main">
    {#if takes.job}<div class="job" role="status"><span>{takes.job.what}, {Math.round(takes.job.u * 100)}%</span><progress max="1" value={takes.job.u}></progress><button class="bordered" onclick={takes.drop}>Cancel</button></div>{/if}
    {#if takes.note}<div class="note" role="status">{takes.note}<button aria-label="Close" onclick={() => (takes.note = "")}><X /></button></div>{/if}
    {#if takes.lost.length}<div class="note" role="status">Not here any more, so it did not move: {takes.lost.join(", ")}.</div>{/if}
    {#if !take}
      <div class="empty">
        <h2>Play it once.<br />Keep all of it.</h2>
        <p>Press REC and play: turn knobs, press keys, change scenes. The take gives you the mix, every track as a file of its own, the notes as MIDI, every movement as a line that can be bent and played again, a film, and new sounds to play.</p>
      </div>
    {:else}
      <div class="titles">
        <h2>{take.name}</h2>
        <button aria-label="Rename the take" title="Rename the take" onclick={rename}><Pencil /></button>
        <span class="facts">{clock(take.seconds)}, {(endOf(take) - beginOf(take)).toFixed(1)} bars, {bpm.length > 3 ? `${Math.min(...bpm)} to ${Math.max(...bpm)}` : bpm.join(", ")} BPM</span>
        <span class="grow"></span>
        {#if playing}<button class="bordered" onclick={() => playing.replay.stop()}><Square fill="currentColor" />Stop replay</button>
        {:else}
          <button class="bordered" title="The same music from the same place, with every movement again" disabled={!!takes.running || takes.waiting} onclick={() => takes.again(take)}><Play fill="currentColor" />Replay</button>
          <button class="bordered" title="Replay it, and record a new take of that" disabled={!!takes.running || takes.waiting} onclick={() => takes.again(take, true)}><Circle fill="currentColor" />Replay and record</button>
        {/if}
        {#if takes.changed && !playing}<button class="bordered" title="Everything as it was before the replay" disabled={!!takes.running} onclick={takes.back}><History />Put back</button>{/if}
        <button aria-label="Undo" title="Undo" disabled={!past.length} onclick={() => step(true)}><Undo2 /></button>
        <button aria-label="Redo" title="Redo" disabled={!ahead.length} onclick={() => step(false)}><Redo2 /></button>
        <button aria-label="Delete the take" title="Delete the take" onclick={remove}><Trash2 /></button>
      </div>
      <div class="outs" role="group" aria-label="What to make of it">
        <button disabled={!sound || !!takes.job} onclick={master}><Download /><b>WAV</b><span>the whole mix</span></button>
        <button aria-expanded={panel === "stems"} disabled={!sound?.tracks.length} title={sound && !sound.tracks.length ? "Tick Every track by itself before you record" : undefined} onclick={() => open("stems")}><Layers /><b>Stems</b><span>every track</span></button>
        <button aria-expanded={panel === "midi"} onclick={() => open("midi")}><Piano /><b>MIDI</b><span>the notes</span></button>
        <button aria-expanded={panel === "film"} onclick={() => open("film")}><Video /><b>Film</b><span>sound and picture</span></button>
        <button aria-expanded={panel === "sound"} disabled={!sound} onclick={() => open("sound")}><AudioLines /><b>New sound</b><span>a piece to play</span></button>
      </div>
      {#if panel}
        <div class="panel_">
          {#if panel === "stems" && sound}
            <div class="line">
              <label class="tick"><input type="radio" name="kind" value="processed" bind:group={kind} />As they were heard</label>
              <label class="tick"><input type="radio" name="kind" value="dry" bind:group={kind} />Before effects</label>
              <span class="grow"></span>
              <button class="key" disabled={!stems || !!takes.job} onclick={allStems}><Download />Save all as a zip</button>
            </div>
            <p>{kind === "dry"
                ? "The notes with the sound of the instrument itself. No reverb, delay, ducking, mixer or room. They do not add up to the master."
                : "Reverb, delay and ducking are in the file of the track they belong to, and so are its volume and the volume of the mix. Echoes of a room that all tracks share are in Room. Together they add up to the master."} Every file begins with the same sample and is {clock(sound.frames / sound.rate)} long.</p>
            <div class="stems">
              {#each stems ?? [] as s, i (s.name)}<button class="bordered" disabled={!!takes.job} title={"Save " + s.name} onclick={() => oneStem(s, i + 1)}><Download />{s.name}{#if !s.peak}<span>silent</span>{/if}</button>{:else}<span>Listening through the take…</span>{/each}
            </div>
            {#if sound.over.length}<p>There are more tracks than files. {sound.over.join(", ")} {kind === "dry" ? "are left out" : "are in Everything else"}.</p>{/if}
          {:else if panel === "midi" && song}
            <div class="line">
              <span>{song.tracks.length ? song.tracks.map((t) => `${t.name} (${t.notes.length})`).join(", ") : "No notes were played in this take."}</span>
              <span class="grow"></span>
              <label class="key file"><FileMusic />Compare with a file<input type="file" accept=".mid,.midi,audio/midi" onchange={compare} /></label>
              <button class="key" disabled={!song.tracks.length} onclick={() => save(new Blob([writeMidi(song)], { type: "audio/midi" }), label + ".mid")}><Download />Save MIDI</button>
            </div>
            <p>The notes that were heard, with how hard they were played, the tempo and its changes. One bar here is four beats. Drums are on channel 10, by the usual keys.{bent ? ` ${bent} notes lie between two keys and are moved to the nearest one.` : ""}</p>
            {#if answer}<p role="status">{answer}</p>{/if}
          {:else if panel === "film"}
            {#if reel}
              <div class="line"><span>{ways[reel.ending === "zip" ? "frames" : reel.ending === "webm" ? "webm" : "mp4"].name}, {clock(reel.seconds)}, {size(reel.blob.size)}{reel.cut ? ". It ended early" : ""}</span><span class="grow"></span><a class="key" href={reel.url} download={reel.name}><Download />Save the film</a></div>
              {#if reel.ending !== "zip"}<!-- svelte-ignore a11y_media_has_caption --><video src={reel.url} controls playsinline></video>{/if}
            {:else}
              <p>There is no film of this take. Tick The picture too and record, or press Film over the picture. Replay and record films what you played before.</p>
              <button class="bordered" disabled={!!takes.running || takes.waiting} onclick={() => (takes.set({ picture: true }), takes.again(take, true))}><Video />Replay and film it</button>
            {/if}
            <fieldset class="ways">
              <legend>This browser can make</legend>
              <label class="tick"><input type="radio" name="way" checked={!takes.settings.way} onchange={() => takes.set({ way: "" })} />The best one that works</label>
              {#each takes.able as w (w)}<label class="tick"><input type="radio" name="way" checked={takes.settings.way === w} onchange={() => takes.set({ way: w as Way })} /><b>{ways[w].name}</b><span>{ways[w].says}</span></label>{/each}
            </fieldset>
          {:else if panel === "sound" && sound}
            {#key take.id}<NewSound {take} {sound} bind:span loud={p.master / 100} blocked={!!takes.running || takes.waiting} work={takes.work} {put} {code} say={(t) => (takes.note = t)} />{/key}
          {/if}
        </div>
      {/if}
      <Timeline {take} {sound} bind:span at={() => playing?.replay.at} {show} {change} {turning} />
    {/if}
  </div>
</section>

<style>
  .takes {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: grid;
    grid-template-columns: 248px minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    background: var(--bg);
  }
  .side {
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-right: 1px solid var(--line);
    background: var(--panel);
  }
  .next {
    display: grid;
    gap: 6px;
    padding: 12px;
    border-bottom: 1px solid var(--line);
  }
  .go {
    min-height: 42px;
    border: 1px solid var(--edge);
    color: var(--ink);
    font-weight: 600;
  }
  .go :global(svg) {
    width: 13px;
    color: #ff4136;
  }
  .go.on,
  .go.on:hover {
    background: #ff4136;
    color: #08080a;
  }
  .go.on :global(svg) {
    color: inherit;
  }
  .next p,
  .small {
    font-size: 12px;
    line-height: 1.5;
    color: var(--sub);
  }
  .small {
    padding: 10px 12px;
    border-top: 1px solid var(--line);
  }
  .tick {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 26px;
    font-size: 12.5px;
    color: var(--soft);
  }
  .list {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
  .list button {
    width: 100%;
    display: grid;
    justify-content: stretch;
    justify-items: start;
    gap: 2px;
    padding: 9px 12px;
    border-bottom: 1px solid var(--line);
    text-align: left;
  }
  .list b {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--ink);
    font-weight: 600;
  }
  .list span {
    font-size: 11.5px;
    color: var(--sub);
  }
  .list .here {
    color: var(--good);
  }
  .list .chosen {
    background: var(--lift);
    box-shadow: inset 3px 0 var(--accent);
  }
  .main {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .titles,
  .line,
  .job,
  .note {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .titles {
    flex-wrap: wrap;
    padding: 8px 10px 8px 16px;
    border-bottom: 1px solid var(--line);
    background: var(--panel);
  }
  .titles h2 {
    max-width: 260px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font: 800 24px/1.1 var(--display);
  }
  .facts {
    color: var(--sub);
    font-size: 12px;
  }
  .grow {
    flex: 1;
  }
  .outs {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    border-bottom: 1px solid var(--line);
  }
  .outs button {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    justify-content: start;
    gap: 0 9px;
    padding: 9px 12px;
    border-right: 1px solid var(--line);
    text-align: left;
  }
  .outs button :global(svg) {
    grid-row: 1 / 3;
    align-self: center;
  }
  .outs b {
    font: 700 15px/1.2 var(--display);
    color: var(--ink);
  }
  .outs span {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 11.5px;
    color: var(--sub);
  }
  .outs [aria-expanded="true"] {
    background: var(--lift);
    box-shadow: inset 0 -3px var(--accent);
  }
  .panel_ {
    display: grid;
    gap: 10px;
    flex: none;
    max-height: 56%;
    overflow: auto;
    padding: 14px 16px;
    border-bottom: 1px solid var(--line);
    background: var(--panel);
    font-size: 12.5px;
  }
  .panel_ > .bordered {
    justify-self: start;
  }
  .panel_ p {
    max-width: 86ch;
    line-height: 1.55;
    color: var(--sub);
  }
  .panel_ .line {
    flex-wrap: wrap;
    gap: 8px 14px;
  }
  .key {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 12px;
    border: 1px solid var(--edge);
    color: var(--ink);
    font-size: 12.5px;
    cursor: pointer;
  }
  .key :global(svg) {
    width: 15px;
    height: 15px;
  }
  .key:hover {
    background: var(--lift);
  }
  .file:focus-within {
    outline: 2px solid var(--accent);
  }
  .file input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }
  .stems {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .stems span {
    color: var(--sub);
  }
  .ways {
    display: grid;
    gap: 2px;
  }
  .ways legend {
    padding-bottom: 3px;
    color: var(--sub);
  }
  .ways span {
    color: var(--sub);
    font-size: 12px;
  }
  video {
    width: 100%;
    max-width: 420px;
    max-height: 240px;
    background: #000;
  }
  .job,
  .note {
    padding: 8px 16px;
    gap: 12px;
    border-bottom: 1px solid var(--line);
    font-size: 12.5px;
  }
  .job progress {
    flex: 1;
    height: 6px;
    accent-color: var(--accent);
  }
  .note {
    justify-content: space-between;
    color: var(--warn);
  }
  .empty {
    margin: auto;
    padding: 24px;
    display: grid;
    gap: 16px;
    justify-items: center;
    text-align: center;
  }
  .empty h2 {
    font: 800 clamp(30px, 4.6vw, 60px) / 0.98 var(--display);
  }
  .empty p {
    max-width: 58ch;
    line-height: 1.6;
    color: var(--sub);
  }
  @media (max-width: 900px) {
    .takes {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr);
    }
    .side {
      flex-direction: row;
      border-right: 0;
      border-bottom: 1px solid var(--line);
    }
    .next {
      flex: none;
      width: 236px;
      border-bottom: 0;
      border-right: 1px solid var(--line);
    }
    .list {
      display: flex;
      overflow: auto;
    }
    .list button {
      width: 190px;
      flex: none;
      align-content: center;
      border-bottom: 0;
      border-right: 1px solid var(--line);
    }
    .small {
      width: 200px;
      flex: none;
      border-top: 0;
      border-left: 1px solid var(--line);
      font-size: 11px;
    }
  }
  @media (pointer: coarse) {
    .tick,
    .titles button,
    .panel_ .line button,
    .stems button,
    .key {
      min-height: 38px;
      min-width: 38px;
    }
  }
  @media (max-width: 600px) {
    .side {
      min-width: 0;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .list {
      flex: none;
      overflow: visible;
    }
  }
  /* A low screen: beside each other again, and each drawn by itself. */
  @media (max-height: 539px) and (min-width: 601px) {
    .takes {
      grid-template-columns: 236px minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr);
    }
    .side {
      flex-direction: column;
      overflow-y: auto;
      border-right: 1px solid var(--line);
      border-bottom: 0;
    }
    .next,
    .list button,
    .small {
      width: auto;
      border-inline: 0;
    }
    .next,
    .list button {
      border-bottom: 1px solid var(--line);
    }
    .list {
      display: block;
      flex: none;
      overflow: visible;
    }
    .main {
      overflow-y: auto;
    }
  }
</style>
