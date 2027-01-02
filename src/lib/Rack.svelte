<script lang="ts">
  import { destinations, params } from "./slider";
  import type { Project, Scene } from "./projects";
  import { snapshot } from "./projects";
  import { fxNames, targets, type Dial, type FX } from "./performance";
  import type { Track } from "./tracks";
  import { midi, disconnect, enable } from "./midi.svelte";
  import { clock } from "./playback.svelte";
  import { askName, askSure } from "./question.svelte";
  import { plain } from "./songs/still.svelte";
  import Knob from "./Knob.svelte";
  import type { Snippet } from "svelte";
  import { Plus, Trash2, Pencil, RotateCcw } from "lucide-svelte";
  let {
    p,
    tracks,
    dials,
    view,
    launch,
    queued,
    locked,
    addSlider,
    activeScene,
    glide,
    glideTo,
  }: {
    p: Project;
    tracks: Track[];
    dials: Dial[];
    view: string;
    launch: (s: Scene) => void;
    queued: string;
    locked: boolean;
    addSlider: (from:number,method:string) => void;
    activeScene: string;
    /** The surface between two scenes. */
    glide: Snippet;
    glideTo?: (at: number) => void;
  } = $props();
  let picking = $state(false);
  let routes = $derived(picking ? destinations(p.code) : []);
  let route = $state(0);
  let param = $state<keyof typeof params>("Cutoff");
  let performance = $derived(view === "Perform");
  let selected = $state(""),
    track = $derived(tracks.find((t) => t.id === selected) ?? tracks[0]);
  let choices = $derived(targets(p, tracks, dials, glideTo)),
    target = $state("master");
  async function capture() {
    const home = p,
      taken = (name: string) => home.scenes.findIndex((s) => s.name === name);
    // What is heard when the button is pressed, however long the name takes.
    const scene = snapshot(plain(home), "");
    let count = home.scenes.length + 1,
      free = ["Intro", "Verse", "Chorus", "Breakdown"][count - 1];
    while (!free || taken(free) >= 0) free = "Scene " + count++;
    const name = await askName("Keep this as a scene", free, {
      text: "It holds the sound, the mix and every knob as they were when you pressed.",
      yes: "Keep",
      says: (name) => (taken(name) >= 0 ? "Replace " + name : undefined),
    });
    if (!name) return;
    const i = taken(name);
    home.scenes[i < 0 ? home.scenes.length : i] = { ...scene, name };
  }
  async function rename(scene: Scene) {
    const { scenes } = p;
    const name = await askName("Rename the scene", scene.name, {
      yes: "Rename",
      wrong: (name) => (scenes.some((s) => s !== scene && s.name === name) ? "Another scene has that name." : undefined),
    });
    if (name) scene.name = name;
  }
  async function discard(scene: Scene) {
    const home = p;
    if (await askSure("Delete " + scene.name + "?", "The scene cannot be brought back.", "Delete"))
      home.scenes = home.scenes.filter((s) => s !== scene);
  }
  function fx(id: string, k: keyof FX, n: number) {
    p.controls.fx[id] ??= {};
    p.controls.fx[id][k] = n;
  }
</script>

<div class="rack">
  {#if performance || view === "Scenes"}
    <div class="title">
      <strong>Scenes</strong><button
        disabled={locked || !p.code.trim()}
        onclick={capture}
      >
        <Plus />Snapshot
      </button>
    </div>
    {#if queued}<p>Queued · {queued}</p>{:else if !performance}
      <p>
        A scene keeps the code, the mix and every knob. While the music plays it
        comes in with the next cycle. Update your edits before you change scene.
      </p>{/if}
    <div class="pads">
      {#each p.scenes as scene, i}
        <div class="pad">
          <button
            class={["launch", { active: activeScene === scene.name }]}
            disabled={locked}
            onclick={() => launch(scene)}
          >
            <small>{String(i + 1).padStart(2, "0")}</small>{scene.name}
          </button>
          {#if !performance}<div class="flex items-center">
              <small class="grow">{scene.bpm} BPM</small>
              <button
                title="Rename scene"
                disabled={locked}
                onclick={() => rename(scene)}
              >
                <Pencil />
              </button>
              <button
                title="Delete scene"
                disabled={locked}
                onclick={() => discard(scene)}
              >
                <Trash2 />
              </button>
            </div>{/if}
        </div>
      {:else}<p>{performance
          ? "A scene keeps how everything sounds right now. Press Snapshot, change something, and press again. Then move between them here, in time with the music."
          : "There are no scenes yet. Press Snapshot to keep how everything sounds right now."}</p>{/each}
    </div>
    {#if performance && p.scenes.length}
      <div class="title"><strong>Glide</strong></div>
      {@render glide()}
    {/if}
  {/if}
  {#if performance || view === "Live"}
    <div class="title">
      <strong>Live controls</strong>{#if !performance}<button
          disabled={locked || !tracks.length || !p.code.trim()}
          title="Choose a track, section or voice" aria-expanded={picking}
          onclick={() => {route=0; picking=!picking}}
        >
          <Plus />Slider
        </button>{/if}
    </div>
    {#if picking && !performance}
      <div class="picker">
        {#if routes.length}
          <label>Target<select bind:value={route}>
            {#each routes as item,i}<option value={i}>{item.label}</option>{/each}
          </select></label>
          <label>Parameter<select bind:value={param}>
            {#each Object.keys(params) as name}<option value={name}>{name}</option>{/each}
          </select></label>
          <code>.{params[param]}</code>
          {#if param==="Resonance"}<p>Requires a low-pass filter on the sound.</p>{/if}
          <div class="title">
            <button onclick={()=>picking=false}>Cancel</button>
            <button class="selected" disabled={locked||!routes[route]} onclick={()=>{
              addSlider(routes[route].end,params[param]);picking=false;
            }}>Add slider</button>
          </div>
        {:else}<p>Check the code or use a named pattern with a direct call.</p>{/if}
      </div>
    {/if}
    {#if !dials.length && !picking}<p>
        {#if p.patch}
          Knobs of your own appear here. Add a <b>Macro</b> in Patch and connect
          it to the values it should turn.
        {:else if performance}
          Knobs of your own appear here. Open <b>Knobs</b> beside the code and
          press Slider to choose what one should turn.
        {:else}
          Press Slider and choose what it should turn, or write
          <code>.lpf(slider(800, 100, 5000, 10))</code> on a track and press Update.
        {/if}
      </p>{:else}
      <div class="knobs">
        {#each dials as d, i}
          <Knob
            label={d.label + " " + (i + 1)}
            value={p.controls.values[d.key]}
            min={d.min}
            max={d.max}
            step={d.step}
            change={(n) => (p.controls.values[d.key] = n)}
            reset={() =>
              (p.controls.values[d.key] = Number(d.key.split(":")[1]))}
          />
        {/each}
      </div>{/if}
  {/if}
  {#if performance || view === "FX"}
    <div class="title">
      <strong>Track FX</strong>{#if track}<button
          onclick={() => (p.controls.fx[track!.id] = {})}
          title={"Let " + track.name + " sound as it is written again"}
          disabled={!Object.keys(p.controls.fx[track.id] ?? {}).length}
        >
          <RotateCcw />Reset
        </button>{/if}
    </div>
    <div class="flex flex-wrap gap-1">
      {#each tracks as t}<button
          style:--accent={t.color}
          class={["pick", { active: t === track }]}
          onclick={() => (selected = t.id)}
        >
          {t.name}
        </button>{/each}
    </div>
    {#if track}
      <div class="knobs" style:--accent={track.color}>
        {#each fxNames as key}
          {@render effect(track, key, p.controls.fx[track.id]?.[key])}
        {/each}
      </div>
      {#if !performance}<p>
          Drag a knob up or down. <b>as written</b> means that the {p.patch ? "patch" : "code"} decides.
          Press the value under a knob to go back to that. A change is heard from the next note.
        </p>{/if}
    {:else}<p>Write a pattern and press Update, and its tracks appear here.</p>{/if}
  {/if}
  {#if view === "MIDI"}
    <div class="title">
      <strong>MIDI input</strong>
      <button
        class={{ learn: !midi.enabled }}
        disabled={clock.status === "Paused"}
        onclick={() =>
          midi.enabled
            ? disconnect()
            : enable(
                () => p,
                () => choices,
              )}
      >
        {midi.enabled ? "Disconnect" : "Connect MIDI"}
      </button>
    </div>
    <p>{midi.status}</p>
    <label>
      Keyboard voice<select bind:value={midi.voice}>
        {#each ["triangle", "sine", "square", "sawtooth", "sbd"] as voice}<option>
            {voice}
          </option>{/each}
      </select>
    </label>
    <p>
      Play a keyboard and hear this sound, as hard as you strike. The browser asks
      for permission first. Safari has no MIDI.
    </p>
    <label>
      Knob or fader turns<select bind:value={target}>
        {#each choices as item}<option value={item.key}>
            {item.label}
          </option>{/each}
      </select>
    </label>
    <button
      class="learn"
      disabled={!midi.enabled}
      onclick={() => (midi.learn = midi.learn ? "" : target)}
    >
      {midi.learn ? "Move it now · Cancel" : "Connect a knob"}
    </button>
    <p>
      {midi.enabled
        ? "Choose what to turn, press Connect a knob, and move a knob or fader on your controller."
        : "Press Connect MIDI first. Then a knob or fader on your controller can turn anything in the list."}
    </p>
    {#each Object.entries(p.controls.bindings) as [id, key]}<div class="title">
        Ch {Number(id.split(":")[0]) + 1} · CC {id.split(":")[1]} → {choices.find(
          (t) => t.key === key,
        )?.label ?? key}<button
          title="Remove binding"
          onclick={() => delete p.controls.bindings[id]}
        >
          <Trash2 />
        </button>
      </div>{/each}
  {/if}
</div>
{#snippet effect(t: Track, key: keyof FX, value: number | undefined)}
  <Knob
    label={key}
    value={value ?? (key === "Cutoff" ? 1 : 0)}
    display={p.controls.curves?.[t.id]?.[key]
      ? "follows a curve"
      : value === undefined
      ? "as written"
      : key === "Cutoff"
        ? Math.round(60 * 333 ** value) + " Hz"
        : Math.round(100 * value) + "%"}
    change={(n) => fx(t.id, key, n)}
    reset={() => {
      if (p.controls.fx[t.id]) delete p.controls.fx[t.id][key];
    }}
  />
{/snippet}

<style>
  .picker {padding: 4px 12px;border:1px solid var(--line);background:var(--surface)}
  .picker select{max-width:75%;min-width:0}
  .picker code{font-size:12px;color:var(--accent)}
  .rack {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 8px 18px 24px;
  }
  .title,
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 10px 0;
    gap: 8px;
    min-height: 32px;
  }
  .title {
    border-top: 1px solid var(--line);
    padding-top: 12px;
  }
  .title:first-child {
    border: 0;
    padding: 0;
  }
  .pads {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(125px, 1fr));
    gap: 3px;
  }
  .pad {
    background: var(--lift);
  }
  .pad > div {
    padding-left: 12px;
  }
  /* Pads to hit without looking. */
  .launch {
    width: 100%;
    height: 78px;
    flex-direction: column;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0;
    padding: 9px 12px 10px;
    overflow: hidden;
    font: 800 19px/1.1 var(--display);
    font-stretch: 95%;
    color: var(--ink);
  }
  .launch small {
    font: 12px var(--mono);
    color: var(--sub);
  }
  .launch:hover,
  .learn {
    background: var(--rail);
    color: var(--ink);
  }
  .launch:active:active,
  .launch.active,
  .launch.active:hover {
    background: var(--accent);
    color: #08080a;
  }
  .launch:is(:active, .active) small {
    color: inherit;
  }
  .pick {
    font-weight: 600;
    color: var(--accent);
    border: 1px solid currentColor;
    padding: 8px 12px;
  }
  .pick.active,
  .pick.active:hover {
    color: #08080a;
    background: var(--accent);
    border-color: var(--accent);
  }
  .knobs {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px 3px;
    padding: 20px 0 10px;
  }
  p,
  label {
    color: var(--sub);
    font: 12.5px/1.6 var(--ui);
    margin: 10px 0;
  }
  code {
    font-family: var(--mono);
    color: var(--accent);
  }
  select {
    max-width: 65%;
    background-color: var(--raised);
    color: var(--ink);
    border-radius: var(--nook);
    padding: 9px 26px 9px 10px;
  }
  p b {
    color: var(--ink);
    font-weight: 600;
  }
</style>
