<script lang="ts">
  // A screen on a case: somebody who lives there, a wave, a level, the notes, or
  // an animation from Shader Lab that follows what is played.
  import { onMount } from "svelte";
  import { surface } from "../patch/canvas";
  import { find, placed, type Group, type Patch } from "../patch/graph";
  import { drumRows, moduleOf } from "../patch/modules";
  import type { Case, Part } from "./case";
  import { paintBands, paintLoud, paintNotes } from "./displays";
  import { rowOf, stepNow } from "./lanes";
  import { critterOf } from "./look";
  import type { Now } from "./machine";
  import { lamps, pedal, stepAt, stepsOf, turnedTo, voiceOf, type Dial } from "./portable";
  import { paintScreen } from "./screen";
  import { painted, type Sight } from "./screens";
  let { k, look, p, g, now, at = (d) => turnedTo(d), still = false }: { k: Part; look: Case; p: Patch; g: Group; now: () => Now; at?: (d: Dial) => number; still?: boolean } = $props();
  let el: HTMLCanvasElement;
  const s = $derived(k.screen!),
    shader = $derived(s.shows === "shader" && s.of && g.members.includes(s.of) ? find(p, s.of) : undefined),
    glass = $derived(look.glass),
    ink = $derived(k.colour ?? look.ink);
  const NAMES = "C C# D D# E F F# G G# A A# B".split(" ");
  // The first steps on the case say how far it has come.
  const lane = $derived(look.parts.find((q) => q.type === "sequencer" && q.lanes?.length)?.lanes?.[0]);
  const fade = (since: number, long: number) => (since < 0 ? 0 : Math.exp(-since / long));
  let stepped = { at: -1, when: -1e9 };
  /** What an animation can follow, each from 0 to 1. */
  function facts(q: Now): Record<string, number> {
    const last = q.trail.at(-1),
      voice = voiceOf(p, g),
      steps = lane ? rowOf(p, lane) : voice && stepsOf(p, g, voice) ? rowOf(p, { node: stepsOf(p, g, voice)!.id, row: 0 }) : undefined,
      step = steps ? stepNow(steps, q.song) : -1;
    if (step !== stepped.at) stepped = { at: step, when: step >= 0 && steps!.cells[step]?.on ? q.now : stepped.when };
    return {
      note: last ? Math.max(0, Math.min(1, (last.note - 24) / 72)) : 0.5,
      strike: last ? fade(q.now - last.at, 170) * (0.4 + 0.6 * last.force) : 0,
      held: q.held.length || q.rings ? 1 : 0,
      step: steps && step >= 0 ? step / Math.max(1, steps.long - 1) : 0,
      on: fade(q.now - stepped.when, 140),
      beat: q.song < 0 ? 0 : (q.song * 4) % 1,
      bar: q.song < 0 ? 0 : q.song % 1,
      level: Math.min(1, (q.loud.at(-1) ?? 0)),
    };
  }
  const wave = new Float32Array(512);
  function sight(): Sight | undefined {
    if (s.shows !== "shader" || !shader) return;
    const q = now(),
      f = facts(q),
      params: Record<string, number> = {},
      band = (a: number, b: number) => {
        if (!q.bands) return f.level;
        let sum = 0;
        for (let i = a; i < b; i++) sum += q.bands[i];
        return Math.min(1, (sum / (b - a)) * 1.4);
      };
    for (const a of moduleOf(shader).params) {
      const from = s.feeds?.[a.key],
        u = from?.startsWith("part/") ? q.at(from.slice(5)) : from ? f[from] : at({ node: shader.id, key: a.key, param: a, n: shader, label: a.label });
      params[a.key] = placed(a, u ?? 0);
    }
    q.loud.forEach((v, i) => wave.fill(v * (i % 2 ? -1 : 1), Math.floor((i * 512) / q.loud.length), Math.floor(((i + 1) * 512) / q.loud.length)));
    return { lab: shader.values.lab, params, facts: { level: f.level, strike: Math.max(f.strike, f.on), beat: f.beat, bass: band(0, 40), mid: band(40, 120), treble: band(120, 224), bands: q.bands, wave }, colours: [ink, look.light, look.key, glass], saver: s.saver };
  }
  function draw(hint = "") {
    const q = now(),
      w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h) return;
    const c = surface(el, w, h, Math.min(3, devicePixelRatio * Math.max(1, el.getBoundingClientRect().width / w)));
    if (s.shows === "little" || hint) {
      const voice = voiceOf(p, g),
        steps = stepsOf(p, g, voice);
      return paintScreen(c, w, h, {
        name: g.name, critter: critterOf(g.look).frames,
        lamps: steps ? lamps(steps, q.held[0]?.row ?? 0) : [],
        at: steps ? stepAt(steps, q.song) : -1,
        cursor: q.cursor, writing: q.writing, loud: q.loud,
        notes: q.held.map((m) => (m.drums ? drumRows[m.row] : NAMES[((m.note % 12) + 12) % 12] + (Math.floor(m.note / 12) - 1))),
        beat: q.song < 0 ? -1 : q.song * 4,
        still, knob: q.told,
        hint: hint || (!voice ? (pedal(p, g) ? "SOUND IN\nSOUND OUT" : "NO SOUND\nIN HERE") : q.writing && q.song < 0 && !q.held.length ? "STEP " + (q.cursor + 1) + "\nPRESS A KEY" : ""),
      }, glass, ink);
    }
    c.fillStyle = glass;
    c.fillRect(0, 0, w, h);
    c.fillStyle = ink;
    ({ wave: paintLoud, level: paintBands, notes: paintNotes } as Record<string, typeof paintLoud>)[s.shows]?.(c, w, h, q);
  }
  onMount(() =>
    painted({
      el,
      paint: () => (s.shows !== "shader" ? draw() : shader ? undefined : draw("NO PICTURE")),
      sight,
      saver: () => !!s.saver,
      blank: () => draw(shader?.values.lab.guest ? "ASK FIRST" : "NO PICTURE"),
    }),
  );
</script>

<canvas bind:this={el} data-shows={s.shows} aria-hidden="true"></canvas>

<style>
  canvas {
    position: static;
    display: block;
    width: 100%;
    height: 100%;
    background: #08080a;
  }
</style>
