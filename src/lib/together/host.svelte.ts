// The one who has the song. Others press and turn on their telephones, and here it becomes sound.
import { ctx, looped, output, repl } from "../engine";
import { clock, cycleDue } from "../playback.svelte";
import type { Project } from "../projects";
import type { Session } from "../session.svelte";
import type { Hands } from "../panel/hands";
import { eased } from "../panel/panel";
import type { Target } from "../panel/reach";
import { find, midi, modes, roots, title, type Node } from "../patch/graph";
import { playable } from "../patch/hand";
import { drumRows } from "../patch/modules";
import { awake } from "../sampler/cut";
import { fingers } from "../sampler/hand";
import { padName, type Kit } from "../sampler/kit";
import { base } from "$app/paths";
import { BUILT, ended, newCode, newKey, server, talk, type Talk } from "./talk";
import { MOST, VOICE, understood, wait, type Beat, type Part, type Said, type Stage } from "./parts";
import type { Hold } from "../song/hold.svelte";
import { lend } from "../own.svelte";
import { uid, MIXER } from "../patch/graph";
import { head } from "../takes/wav";
import { emptyKit, hit, nextFree, padOf } from "../sampler/kit";
import { moduleOf } from "../patch/modules";
import { caseOf } from "./front";
import { inputs } from "../patch/graph";
import { anyJam } from "./jams.svelte";
import { ALIVE, SPOKEN, wished, type Wish } from "./wire";
import { roleDesk } from "../shared/room";
import { cycleNow } from "../playback.svelte";
import { writing, type Guest, type Means, type Turn } from "./write.svelte";

const KEYS = 15,
  names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"],
  hues = [262, 20, 165, 330, 48, 205, 120, 290, 0, 190];
type Voice = { sound?: AudioBuffer; pieces: string[]; of: number };
export type Together = ReturnType<typeof together>;
export function together(project: () => Project, music: Session, hands: Hands, targets: () => Map<string, Target>, hold: () => Hold | undefined = () => undefined, mount: () => void = () => {}) {
  let on = $state(false),
    line = $state<"opening" | "open" | "lost">("opening"),
    code = $state(""),
    why = $state(""),
    steps = $state(16),
    guests = $state<Guest[]>([]),
    key = "",
    at = "",
    talking: Talk | undefined,
    timer: ReturnType<typeof setInterval> | undefined,
    lately: ReturnType<typeof setInterval> | undefined;
  const pads = fingers(),
    /** What each pad and key of a part is, here. */
    means = new Map<string, Means & { kit?: Kit; notes?: number[] }>(),
    voices = new Map<string, Voice>(),
    /** What is down, or waits for its step. */
    down = new Map<string, { lift: () => void; timer?: ReturnType<typeof setTimeout>; began: number }>(),
    going = new Map<string, { t: Turn; goal: number; now: number }>();
  let doors = $state<"open" | "ask" | "shut">("open"),
    /** The song that the parts belong to. */
    song = "";
  const desk = writing({ project, music, hands, hold, mount, guests: () => guests, tell: (to, m) => talking?.send({ to, tell: m }), means, partName: (id) => named(id), reaches: (to) => !!targets().get(to)?.key?.() });
  const world = roleDesk((to, m) => talking?.send({ to, tell: m }), () => guests, () => ({ cycle: cycleNow(), on: clock.status !== "Stopped" }));
  const named = (id: string) => (shown ? ((JSON.parse(shown) as Stage).parts.find((k) => k.id === id)?.name ?? "") : "");

  const ask = (e: BeforeUnloadEvent) => { if (anyJam() && on) e.preventDefault(); };
  if (typeof window !== "undefined") window.addEventListener("beforeunload", ask);

  // --- what there is to take ------------------------------------------------------------
  const asTurn = (t: Target): Turn => {
    const [is, id, key] = t.to.split("/"), n = is === "node" && project().patch ? find(project().patch!, id) : undefined,
      track = t.group === "Mixer" ? music.tracks.find((k) => k.name === t.of) : undefined;
    return { to: t.to, name: t.name, get: t.get, set: t.set, moved: t.moved, ...(n ? { node: id, key, param: moduleOf(n).params.find((a) => a.key === key) } : {}), ...(track ? { mixer: t.name === "Volume" ? "mix/" + track.id : `fx/${track.id}/${t.name}` } : {}) };
  };
  function stage(): Stage {
    const p = project(),
      parts: Part[] = [],
      hue = () => hues[parts.length % hues.length],
      patch = p.patch && p.patch.code === p.code ? p.patch : undefined,
      all = [...targets().values()].filter((t) => !t.moved);
    means.clear();
    const hand = patch ? playable(patch) : [],
      // Drums that are modules of their own are one set in somebody's hands.
      drums = hand.filter((n) => n.type === "drum").slice(0, 16);
    if (drums.length) means.set("play/drums", { drums }), parts.push({ id: "play/drums", name: "Drums", hue: hue(), kind: "drums", pads: drums.map((n) => title(n).slice(0, 16)) });
    for (const n of hand) {
      if (parts.length >= 10 || ["dub", "chop", "drum"].includes(n.type)) continue;
      const id = "play/" + n.id,
        it = caseOf(patch!, n.id)?.g,
        // A band in one box is one instrument for each who plays in it.
        part = { id, name: (!it ? title(n) : hand.filter((k) => it.members.includes(k.id)).length > 1 ? `${it.name}: ${title(n)}` : it.name).slice(0, 32), hue: hue() };
      if (n.type === "drums") means.set(id, { node: n }), parts.push({ ...part, kind: "drums", pads: drumRows.map((r) => r[0].toUpperCase() + r.slice(1)) });
      else if (n.type === "pads") {
        const kit = n.values.kit as Kit;
        if (kit.pads.some((k) => k.sound)) means.set(id, { node: n, kit }), parts.push({ ...part, kind: "pads", pads: kit.pads.map((k, i) => (k.sound ? padName(k, i).slice(0, 16) : "")) });
      } else {
        const octave = typeof n.values.octave === "number" ? n.values.octave : 3,
          notes = Array.from({ length: KEYS }, (_, i) => midi(patch!.key, octave, i));
        means.set(id, { node: n, notes });
        parts.push({ ...part, kind: "notes", pads: notes.map((v) => names[((v % 12) + 12) % 12]), home: notes.flatMap((_, i) => (i % modes[patch!.key.mode].length ? [] : [i])) });
      }
    }
    if (patch) for (const [id, m] of means) m.to = desk.knobs(patch, id, targets());
    means.set(VOICE, {});
    parts.push({ id: VOICE, kind: "voice", name: "Your voice", hue: hue() });
    const turns = (id: string, name: string, list: Target[], called: (t: Target) => string) => {
      if (!list.length) return;
      means.set(id, { to: list.map((t) => ({ ...asTurn(t), name: called(t) })) });
      parts.push({ id, kind: "turn", name, hue: hue(), knobs: list.map((t) => called(t).slice(0, 24)) });
    };
    const both = (t: Target) => (t.of === "Macro" || t.of === "Code" ? t.name : `${t.of}: ${t.name}`),
      made = all.filter((t) => t.of === "Macro"),
      first = (list: Target[]) => [...list].sort((a, b) => +/cutoff|tone|bright|filter|drive|space|room/i.test(b.to + b.name) - +/cutoff|tone|bright|filter|drive|space|room/i.test(a.to + a.name));
    turns("sound", "The sound", [...made, ...first(all.filter((t) => t.group === "Music" && t.of !== "Macro"))].slice(0, 6), both);
    turns("mixer", "The mixer", all.filter((t) => t.group === "Mixer" && t.name === "Volume").slice(0, 8), (t) => t.of);
    turns("effects", "Effects", all.filter((t) => t.group === "Mixer" && ["Delay", "Room", "Cutoff", "Drive"].includes(t.name)).slice(0, 32), both);
    turns("picture", "The picture", all.filter((t) => t.group === "Pictures").slice(0, 6), both);
    const roles = world.cards();
    return { title: p.name.slice(0, 60), parts, v: SPOKEN, ...(roles.length ? { roles } : {}) };
  }
  /** Which role everybody was last said to have. */
  const worn = new Map<string, string | undefined>();
  let rows = $state.raw<{ id: string; name: string }[]>([]);
  let shown = "",
    beat: (Beat & { said: number }) | undefined;
  const stands = (id: string) => means.get(id)?.to?.map((t) => +(going.get(t.to)?.goal ?? t.get() ?? 0).toFixed(3));
  const stood = new Map<string, string>();
  /** Everybody hears of what has changed here, and of nothing else. */
  function look(all = false) {
    if (song !== project().id) {
      if (song) for (const k of [...down.keys()]) lift(k);
      if (song) for (const k of [...held.keys()]) k.includes("/repeat/") ? drop(k) : held.delete(k);
      if (song) desk.moved(), going.clear();
      song = project().id;
    }
    if (line !== "open") return;
    const s = stage(),
      text = JSON.stringify(s);
    if (text !== shown) (shown = text), (rows = s.parts.filter((k) => k.id.startsWith("play/")).map(({ id, name }) => ({ id, name }))), talking?.send({ stage: s });
    desk.know(rows.map((k) => k.id));
    const playing = clock.status === "Playing",
      cps = repl?.scheduler?.cps || 0.5,
      cycle = playing ? cycleDue() : 0,
      shift = playing ? desk.shift() : 0,
      due = beat && beat.cycle + ((performance.now() - beat.said) / 1000) * beat.cps;
    if (all || !beat || beat.on !== playing || beat.shift !== shift || (playing && (Math.abs(beat.cps - cps) > 1e-4 || Math.abs(due! - cycle) > 0.03))) {
      beat = { on: playing, cps, cycle, shift, said: performance.now() };
      talking?.send({ tell: { beat: { on: playing, cps, cycle, shift } } });
    }
    for (const id of new Set(guests.map((g) => g.part))) {
      const now = JSON.stringify(stands(id));
      if (now && (all || stood.get(id) !== now)) stood.set(id, now), talking?.send({ tell: { stands: [id, JSON.parse(now)] } });
    }
    desk.tellAll();
  }
  const tellWho = () => talking?.send({ tell: { who: guests.map((g) => ({ id: g.id, name: g.name, part: g.role ?? g.part })) } });

  // --- what they do ---------------------------------------------------------------------
  function lift(name: string) {
    const d = down.get(name);
    if (!d) return;
    down.delete(name);
    // Something that still waits for its step is heard all the same, for a moment.
    const left = d.began - performance.now() + 90;
    left > 0 ? setTimeout(d.lift, left) : d.lift();
  }
  const empty = (from: string) => { for (const k of [...down.keys()]) if (k.startsWith(from + "/")) lift(k); for (const k of [...held.keys()]) if (k.startsWith(from + "/")) drop(k); };
  /** What a finger holds: something that goes round, or a knob that goes back. Here, so that it ends whatever happens to the telephone. */
  const held = new Map<string, { seen: number; cps?: number; from?: number; end: () => void }>();
  function drop(name: string) { const h = held.get(name); held.delete(name), h?.end(); }
  function turned(g: Guest, t: Turn, to: number): boolean {
    const may = desk.turns(g, t, to);
    if (may !== true) return !!may;
    const m = going.get(t.to);
    if (m) m.goal = to;
    else going.set(t.to, { t, goal: to, now: t.get() ?? 0 });
    return true;
  }
  function holds(g: Guest, w: Extract<Wish, { is: "hold" }>) {
    const name = `${g.id}/${w.part}/${w.what}/${w.at}`, there = held.get(name);
    if (!w.on) return drop(name);
    if (there) return void (there.seen = performance.now());
    if (w.part !== g.part || clock.status !== "Playing" || held.size > 24) return;
    const l = desk.lot(w.part), seen = performance.now();
    if (w.what === "throw") {
      const t = means.get(w.part)?.to?.[w.at], was = t && (going.get(t.to)?.goal ?? t.get() ?? 0);
      if (!t || was === undefined || (w.name && w.name !== t.name.slice(0, 32)) || !/Delay|Room/.test(t.name) || [...held.keys()].some((k) => k.endsWith(`/${w.part}/throw/${w.at}`)) || !turned(g, t, 0.85)) return;
      // Whoever has turned it since has the last word.
      held.set(name, { seen, end: () => { const at = going.get(t.to)?.goal ?? t.get(); if (at !== undefined && Math.abs(at - 0.85) < 0.01) turned(g, t, was), stood.delete(w.part); } });
      return;
    }
    if (!desk.can(g, l, "play")) return;
    // One at a time. Another length takes over on its own step.
    for (const k of [...held.keys()]) if (k.includes(`/${w.part}/repeat/`)) drop(k);
    const cps = repl.scheduler.cps, now = cycleDue(), at = ctx.currentTime + (Math.ceil((now + 0.012 * cps) * w.at) / w.at - now) / cps, ends = desk.orbitsOf(w.part).map((orbit) => looped(orbit, at, 1 / w.at / cps));
    if (!ends.length) return;
    g.busy++;
    held.set(name, { seen, cps, from: now - ctx.currentTime * cps, end: () => ends.forEach((e) => e()) });
  }
  /** Nobody holds on for somebody who is gone, and nothing goes round in another time than the song. */
  function watch() {
    const now = performance.now(), playing = clock.status === "Playing";
    for (const [k, h] of [...held]) if (now - h.seen > ALIVE * 2.5 || !playing || (h.cps && (Math.abs(repl.scheduler.cps - h.cps) > 1e-4 || Math.abs(cycleDue() - ctx.currentTime * h.cps - h.from!) > 0.05))) drop(k);
  }
  function press(g: Guest, s: Extract<Said, { is: "down" }>) {
    if (s.part !== g.part || !desk.can(g, desk.lot(s.part), "play")) return;
    const name = `${g.id}/${s.part}/${s.pad}`,
      id = "together/" + name + "/" + Math.random().toString(36).slice(2, 7),
      m = means.get(s.part);
    let sound: (() => void) | undefined,
      end = () => {};
    if (s.part === VOICE) {
      const v = voices.get(g.id)?.sound;
      if (v && s.pad < KEYS) sound = () => void (end = sing(v, s.pad, s.force));
    } else if (m?.kit) {
      const kit = m.kit, pad = kit.pads[s.pad];
      if (pad?.sound) (sound = () => void pads.press(id, pad, s.pad, s.force)), (end = () => pads.lift(id));
    } else if (m?.drums) {
      const n = m.drums[s.pad];
      if (n) (sound = () => void hands.press(id, n.id, 48, s.force)), (end = () => hands.lift(id));
    } else if (m?.node?.type === "drums") {
      if (s.pad < drumRows.length) (sound = () => void hands.press(id, m.node!.id, 48, s.force, s.pad)), (end = () => hands.lift(id));
    } else if (m?.node && m.notes?.[s.pad] !== undefined) (sound = () => void hands.press(id, m.node!.id, m.notes![s.pad], s.force)), (end = () => hands.lift(id));
    if (!sound || clock.status === "Paused") return;
    lift(name);
    g.busy++;
    const ms = clock.status === "Playing" ? wait(Math.max(0, cycleDue()), repl.scheduler.cps, steps) * 1000 : 0;
    const d = { lift: () => end(), began: performance.now() + ms };
    down.set(name, d);
    if (m?.node || m?.drums) desk.down(g, s.part, name, s.pad, m.notes?.[s.pad], s.force, ms / 1000);
    const end_ = d.lift;
    d.lift = () => (end_(), desk.up(s.part, name));
    ms ? setTimeout(sound, ms) : sound();
  }
  /** Somebody's own voice, as high as the pad. The first pad is the voice as it was. */
  function sing(b: AudioBuffer, pad: number, force: number): () => void {
    const k = project().patch?.key,
      scale = modes[k?.mode ?? "major pentatonic"],
      up = Math.floor(pad / scale.length) * 12 + scale[pad % scale.length],
      from = new AudioBufferSourceNode(ctx, { buffer: b, playbackRate: 2 ** (up / 12) }),
      g = new GainNode(ctx, { gain: force * 0.8 });
    from.connect(g).connect(output.output.destinationGain);
    from.onended = () => g.disconnect();
    from.start();
    return () => {
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
      try { from.stop(ctx.currentTime + 0.5); } catch {}
    };
  }
  async function voice(g: Guest, s: Extract<Said, { is: "voice" }>) {
    const v: Voice = s.at === 0 ? { pieces: [], of: s.of } : (voices.get(g.id) ?? { pieces: [], of: 0 });
    if (s.of !== v.of || s.at !== v.pieces.length) return;
    v.pieces.push(s.data);
    voices.set(g.id, v);
    if (v.pieces.length < v.of) return;
    const all = v.pieces.join("");
    v.pieces = [];
    let well = false;
    try {
      if (all.length > MOST) throw Error();
      const b = await ctx.decodeAudioData(Uint8Array.from(atob(all), (c) => c.charCodeAt(0)).buffer),
        sides = Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, i) => b.getChannelData(i)),
        [a, z] = awake(sides, b.sampleRate),
        from = Math.floor(a * b.sampleRate),
        many = Math.min(6 * b.sampleRate, Math.floor(z * b.sampleRate) - from);
      let top = 0;
      for (const x of sides) for (let i = from; i < from + many; i++) top = Math.max(top, Math.abs(x[i]));
      if (many > b.sampleRate * 0.04 && top > 0.004) {
        const made = new AudioBuffer({ length: many, numberOfChannels: sides.length, sampleRate: b.sampleRate }),
          soft = Math.min(many >> 1, Math.round(b.sampleRate * 0.004));
        sides.forEach((x, c) => {
          const y = made.getChannelData(c);
          for (let i = 0; i < many; i++) y[i] = (x[from + i] / top) * 0.9 * Math.min(1, i / soft, (many - 1 - i) / soft);
        });
        v.sound = made;
        well = true;
      }
    } catch {}
    talking?.send({ to: g.id, tell: { voice: well } });
  }
  /** A note on the keys of an instrument's own panel. It has the height that is written there. */
  function note(g: Guest, part: string, id: string, high: number, force: number) {
    const name = `${g.id}/${part}/n${id}`, m = means.get(part);
    lift(name);
    if (!force || !m?.node || part !== g.part || clock.status === "Paused" || !desk.can(g, desk.lot(part), "play")) return;
    const ms = clock.status === "Playing" ? wait(Math.max(0, cycleDue()), repl.scheduler.cps, steps) * 1000 : 0,
      mine = "together/" + name + "/" + Math.random().toString(36).slice(2, 7), drums = m.node.type === "drums",
      sound = () => void hands.press(mine, m.node!.id, drums ? 48 : high, force, drums ? high % 5 : 0),
      k = project().patch!.key, scale = modes[k.mode], octave = typeof m.node.values.octave === "number" ? m.node.values.octave : 3,
      pad = drums ? high % 5 : Math.max(0, Array.from({ length: 48 }, (_, i) => i).reduce((a, i) => (Math.abs(midi(k, octave - 1, i) - high) < Math.abs(midi(k, octave - 1, a) - high) ? i : a), 0)) - scale.length;
    down.set(name, { lift: () => (hands.lift(mine), desk.up(part, name)), began: performance.now() + ms });
    desk.down(g, part, name, pad, high, force, ms / 1000);
    ms ? setTimeout(sound, ms) : sound();
  }
  /** What somebody recorded becomes a pad: in a kit that is here, or in one of its own. */
  async function padded(g: Guest, kit: string, from: number, to: number) {
    const b = voices.get(g.id)?.sound, h = hold();
    if (!b || !h || h.detached || !(to > from + 0.02) || !desk.can(g, desk.lot(VOICE), "record")) return;
    const a = Math.floor(from * b.length), many = Math.floor((to - from) * b.length), file = new Uint8Array(44 + many * 2), view = new DataView(file.buffer), x = b.getChannelData(0), soft = Math.min(many >> 1, 200);
    file.set(new Uint8Array(head(b.sampleRate, many, 16, 1)).subarray(0, 44));
    for (let i = 0; i < many; i++) view.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, x[a + i] * Math.min(1, i / soft, (many - 1 - i) / soft))) * 32767), true);
    const name = await lend(g.name, "audio/wav", file.buffer), pad = padOf(name, { name: g.name.slice(0, 16), secs: +(many / b.sampleRate).toFixed(3) }), there = kit ? find(h.graph, kit) : undefined;
    let id = there?.id ?? "";
    if (there?.type === "pads") {
      const i = nextFree(there.values.kit), owner = desk.lot("play/" + there.id);
      if (i < 0 || there.values.kit.pads[i].sound || there.lock || owner.shut || (owner.owner && owner.owner !== (g.me ?? g.id))) return void talking?.send({ to: g.id, tell: { did: [0, there.id, 0, "There is no pad free for you in that one."] } });
      const s = desk.write("play/" + there.id, there.id, (Object.entries(pad) as [string, any][]).map(([k, v]) => ["kit.pads.*." + k, i, v] as [string, number, any]), g.me);
      if (s) desk.did("play/" + there.id, { steps: [s] });
    } else {
      id = uid();
      const low = Math.max(0, ...h.graph.nodes.map((n) => n.y)) + 320, kitNow = { ...emptyKit(), pads: emptyKit().pads.map((k, i) => (i ? k : pad)), hits: [hit(0, 0)] };
      desk.plug({ by: "play/" + id, node: { id, type: "pads", x: 0, y: low, name: g.name + "'s voice", values: { ...structuredClone(moduleOf({ type: "pads", values: {} } as any).defaults), kit: kitNow } }, cables: [{ from: id, to: MIXER, port: "in" }], cut: [] });
    }
    // It is in the list as soon as the patch has been read again.
    for (let i = 0; i < 60 && !means.has("play/" + id); i++) await new Promise((ok) => setTimeout(ok, 50)), look();
    talking?.send({ to: g.id, tell: { go: "play/" + id } });
  }
  function heard(from: string, said: unknown) {
    const g = guests.find((k) => k.id === from),
      w = wished(said),
      s = w ? undefined : understood(said);
    if (!g) return;
    if (w?.is === "hi") {
      desk.heard(g, w);
      // Somebody who was here a moment ago does not have to ask again.
      if (g.waits && known.has(w.me)) g.waits = false;
      if (!g.waits) known.add(w.me);
      return void talking?.send({ to: g.id, tell: { wait: !!g.waits } });
    }
    if (g.waits) return;
    if (world.heard(g, said)) { if (g.role && g.part) empty(g.id), desk.leave(g), (g.part = ""); if (g.role !== worn.get(g.id)) worn.set(g.id, g.role), tellWho(); return; }
    if (w?.is === "note") return (g.busy++, note(g, w.part, w.id, w.note, w.force));
    if (w?.is === "hold") return holds(g, w);
    if (w?.is === "pad") return void padded(g, w.kit, w.from, w.to);
    if (w) return desk.heard(g, w);
    if (!s) return;
    if (s.is === "take") {
      empty(g.id);
      if (g.role) world.stand(g), worn.delete(g.id);
      if (g.part !== s.part) desk.leave(g);
      g.part = means.has(s.part) ? s.part : "";
      desk.take(g);
      stood.delete(s.part);
      tellWho(), look();
    } else if (s.is === "down") press(g, s);
    else if (s.is === "up") lift(`${g.id}/${s.part}/${s.pad}`);
    else if (s.is === "voice") void voice(g, s);
    else {
      const t = means.get(s.part)?.to?.[s.knob];
      if (!t || s.part !== g.part) return;
      if (s.name && s.name !== t.name.slice(0, 32)) return void stood.delete(s.part);
      const may = desk.turns(g, t, s.to);
      if (!may) return void (stood.delete(s.part), look());
      g.busy++;
      const m = going.get(t.to);
      if (may === "put") going.delete(t.to);
      else if (m) m.goal = s.to;
      else going.set(t.to, { t, goal: s.to, now: t.get() ?? s.to });
      stood.set(s.part, JSON.stringify(stands(s.part)));
      // Whoever else has this part sees it move.
      talking?.send({ tell: { stands: [s.part, stands(s.part)], by: g.id } });
    }
  }
  function people(list: unknown) {
    if (!Array.isArray(list)) return;
    for (const g of guests) if (!list.some((k) => k?.id === g.id)) empty(g.id), voices.delete(g.id), world.gone(g), desk.leave(g, true);
    const fresh = list.some((k) => !guests.some((g) => g.id === k?.id));
    guests = list.map((k) => guests.find((g) => g.id === k.id) ?? { id: String(k.id), name: String(k.name), part: "", busy: 0, ...(doors !== "open" ? { waits: true } : {}) });
    // A door that is shut is only open to those who were in here before.
    if (doors === "shut") for (const g of guests) if (g.waits) setTimeout(() => { if (guests.find((k) => k.id === g.id)?.waits && doors === "shut") talking?.send({ out: g.id }); }, 1500);
    tellWho();
    if (fresh) look(true);
  }

  // --- the room itself ------------------------------------------------------------------
  function open() {
    at = server();
    why = "";
    if (!at) return;
    // The same room again when this page has been loaded anew.
    const [was, had] = (kept() ?? "").split("/");
    code = was || newCode();
    key = had || newKey();
    on = true;
    enter();
    let then = performance.now();
    timer = setInterval(() => {
      const now = performance.now(), dt = Math.min(0.1, (now - then) / 1000);
      then = now;
      for (const [k, m] of going) {
        m.now = eased(m.now, m.goal, 0.08, dt);
        (targets().get(k) ?? m.t).set(m.now);
        if (m.now === m.goal) going.delete(k);
      }
      desk.tick();
      if (held.size) watch();
      world.look();
    }, 16);
    lately = setInterval(look, 250);
    // The sound may only be woken by a press here, and this is one.
    void ctx.resume();
  }
  let again = 0;
  /** Everybody who has been let in, by what their telephone calls itself. */
  const known = new Set<string>();
  const KEPT = "phase-together-room",
    kept = (v?: string) => { try { return v === undefined ? sessionStorage.getItem(KEPT) : v ? sessionStorage.setItem(KEPT, v) : sessionStorage.removeItem(KEPT); } catch {} };
  function enter() {
    talking = talk(at, code, () => ({ key }), {
      said: (m) => {
        if (m.in) kept(code + "/" + key), (shown = ""), (beat = undefined), look();
        if (m.people) people(m.people);
        if (m.from) heard(m.from, m.say);
      },
      state: (s) => (line = s),
      over: (c) => {
        // Somebody else had these six letters. There are 890 million others.
        if (c === 4409 && !guests.length && line === "opening" && again++ < 3) return (code = newCode()), enter();
        why = ended[c];
        kept("");
        quit();
      },
    });
  }
  function admit(g: Guest) {
    g.waits = false;
    if (g.me) known.add(g.me);
    talking?.send({ to: g.id, tell: { wait: false } });
  }
  function quit() {
    clearInterval(timer), clearInterval(lately);
    for (const k of [...held.keys()]) drop(k);
    for (const [k, m] of going) (targets().get(k) ?? m.t).set(m.goal);
    desk.rest();
    world.rest(), worn.clear();
    for (const k of [...down.keys()]) lift(k);
    talking?.close();
    talking = undefined;
    on = false;
    again = 0;
    guests = [];
    voices.clear(), going.clear(), stood.clear(), known.clear();
    doors = "open";
    for (const l of Object.values(desk.lots)) Object.assign(l, { owner: "", ownerName: "", rec: "", next: undefined });
  }
  return {
    desk,
    get doors() { return doors; },
    set doors(v) { doors = v; if (v === "open") for (const g of guests) if (g.waits) admit(g); },
    admit: (id: string) => { const g = guests.find((k) => k.id === id); if (g) admit(g); },
    /** Everything that somebody holds down is let go. */
    hush: (part: string) => { for (const k of [...down.keys()]) if (k.includes("/" + part + "/")) lift(k); for (const k of [...held.keys()]) if (k.includes("/" + part + "/")) drop(k); },
    turnsOf: (part: string) => means.get(part)?.to ?? [],
    get on() { return on; },
    /** How many roles the song has for those who come. */
    get worlds() { return project().patch?.nodes.filter((n) => n.type === "role" && !n.off).length ?? 0; },
    get link() { return `${location.origin}${base}/join/#${code}${at === BUILT ? "" : "&at=" + encodeURIComponent(at)}`; },
    get line() { return line; },
    get code() { return code; },
    get at() { return at; },
    get why() { return why; },
    get guests() { return guests; },
    get steps() { return steps; },
    set steps(v) { steps = v; },
    partName: named,
    /** The instruments there are to take, in order. */
    get playable() { return rows; },
    open,
    /** Shown out. Their telephone is a stranger from now on, and has to ask at a door that is not open. */
    out(id: string) {
      const g = guests.find((k) => k.id === id);
      if (g?.me) known.delete(g.me);
      if (g) empty(g.id), desk.leave(g), world.gone(g);
      talking?.send({ out: id });
    },
    close() {
      talking?.send({ over: true });
      kept("");
      // It has to be on its way before the line is closed.
      const t = talking;
      talking = undefined;
      setTimeout(() => t?.close(), 200);
      quit();
    },
    quit,
  };
}
