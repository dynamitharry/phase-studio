<script lang="ts">
  // Six letters, a name, something to play. Everything that is pressed here is heard where the song is.
  import { onMount } from "svelte";
  import { ALIVE, REPEATS } from "$lib/together/wire";
  import { LONG, MOST, PIECE, VOICE, type Beat, type Part, type Stage } from "$lib/together/parts";
  import { around, pace, stepAt } from "$lib/together/score";
  import { pen } from "./pen.svelte";
  import { listening } from "./ear.svelte";
  import Roll from "./Roll.svelte";
  import Rows from "./Rows.svelte";
  import Chords from "./Chords.svelte";
  import Sound from "./Sound.svelte";
  import Front from "./Front.svelte";
  import Strip from "./Strip.svelte";
  import Shape from "./Shape.svelte";
  import Surface from "$lib/shared/Surface.svelte";
  import { moved, shapes as marks, type Scene, type Sky, type Told } from "$lib/shared/card";
  import { heard as bentIn, type Change } from "$lib/together/score";
  import { longOf, type Area } from "$lib/together/shape";
  import { BUILT, codeIn, ended, server, serverIn, talk, type Talk } from "$lib/together/talk";

  const NAME = "phase-together-name";
  const asked = new URLSearchParams("code=" + location.hash.slice(1)),
    other = serverIn(asked.get("at") ?? "");
  const at = other ?? server();
  let code = $state(codeIn(asked.get("code") ?? "")),
    name = $state(read()),
    line = $state<"" | "opening" | "open" | "lost">(""),
    here = $state(true),
    why = $state(""),
    mine = $state(""),
    stage = $state.raw<Stage>({ title: "", parts: [] }),
    chosen = $state(""),
    who = $state.raw<{ id: string; name: string; part: string }[]>([]),
    stands = $state<Record<string, number[]>>({}),
    beat = $state.raw<(Beat & { said: number }) | undefined>(),
    lit = $state(-1);
  let talking: Talk | undefined,
    view = $state<"play" | "sequence" | "sound" | "front">("play"),
    which = $state(0),
    /** Said once, and gone after a while. */
    notice = $state(""),
    door = $state(false),
    /** The time in the song, in bars, for everything that moves with it. */
    time = $state(-1),
    shift = $state(0),
    landscape = $state(false),
    settled = "",
    anew = false,
    noticed: ReturnType<typeof setTimeout> | undefined;
  const part = $derived(stage.parts.find((k) => k.id === chosen)),
    beside = $derived(who.filter((k) => k.id !== mine));
  const say = (m: unknown) => talking?.send({ say: m });
  // --- a role in a world that several play ------------------------------------------------
  let role = $state(""), seat = $state.raw<NonNullable<Told["seat"]>>(), ack = $state.raw<{ n: number; ok: boolean; says: string }>(), litUp = $state.raw<{ at: number; force: number; says: string }>(), scene = $state.raw<Scene>(), sky = $state.raw<Sky>(), shown = $state<number>(),
    lefty = $state(hand()), surface = $state<{ letGo: () => void }>();
  const card = $derived(stage.roles?.find((r) => r.id === role)), others = $derived(stage.parts.filter((k) => k.kind !== "voice" || !stage.roles?.length));
  let count = 0;
  function hand() { try { return localStorage.getItem("phase-together-left") === "1"; } catch { return false; } }
  function swap() { lefty = !lefty; try { localStorage.setItem("phase-together-left", lefty ? "1" : "0"); } catch {} }
  const ours = (m: object) => say({ role: { ...m, t: Math.round(performance.now()) } });
  function be(id: string) { if (chosen) leave(); (role = id), (seat = undefined), (scene = undefined), (sky = undefined), (shown = undefined), (litUp = undefined); ours({ take: id }); navigator.vibrate?.(12); }
  function rise() { surface?.letGo(); ours({ take: "" }); (role = ""), (seat = undefined); }
  function told(t: Told) {
    if (t.seat) { if (!t.seat.role) { if (role && t.seat.full) tip("Every place in that role is taken."); else if (role) tip("You are not in that role any more."); role = "", seat = undefined; } else if (role) { if (t.seat.role !== role) surface?.letGo(), (scene = sky = undefined), tip("You have another role now."); role = t.seat.role, seat = t.seat; } }
    if (t.ack) ack = { n: t.ack[0], ok: !!t.ack[1], says: t.ack[2] };
    if (t.lit) litUp = { at: performance.now(), force: t.lit[0], says: t.lit[1] };
    if (t.scene) scene = t.scene;
    if (t.sky) sky = t.sky;
    if (t.shown !== undefined) shown = t.shown;
  }
  function tip(text: string) { notice = text; clearTimeout(noticed); noticed = setTimeout(() => (notice = ""), 6000); }
  const mine_ = pen(say, tip, () => chosen),
    yours = $derived(mine_.yours?.part === chosen ? mine_.yours : undefined),
    source = $derived(yours?.sources[Math.min(which, yours.sources.length - 1)]),
    data = $derived(source && mine_.data(source.id)),
    off = $derived(!yours?.may.write || !source || source.made || source.locked || source.also.length > 0 || line !== "open" || !here),
    views = $derived([...(yours?.front ? (["front"] as const) : []), ...(part?.kind !== "turn" ? (["play"] as const) : []), ...(yours?.sources.length ? (["sequence"] as const) : []), ...(yours?.knobs.length && part?.kind !== "voice" ? (["sound"] as const) : [])]),
    recs = $derived(yours?.sources.find((k) => ["steps", "kept", "drums", "pads"].includes(k.type) && !k.also.length && !k.locked)),
    left = (at: number) => (time >= 0 ? Math.max(0, at - (time + shift)) : undefined);
  const nowIn = (id: string, row = 0) => { const s = yours?.sources.find((k) => k.id === id), d = s && mine_.data(s.id); return !d || time < 0 || s.made || !mine_.heard_ ? -1 : s.type === "chords" ? (time * pace("chords", d)) % around("chords", d) : stepAt(s.type, d, time, row); };
  /** Something in the picture that is struck on every beat, for as long as a finger is on it. */
  let struck = $state(-1), since = -1;
  $effect(() => { const now = lit; if (struck < 0 || now < 0 || now === since) return; since = now; say({ hit: [chosen, struck] }); });
  // --- bending a phrase, before anybody else hears of it ----------------------------------
  let shaping = $state(false), marking = $state<"" | "area" | "pin">(""), draft = $state.raw<Change[]>(), marked = $state.raw<[number, number]>(), pins = $state.raw<ReadonlySet<string>>(new Set());
  const long = $derived(source && data ? longOf(source.type, data) : 16), area = $derived<Area>({ from: marked && marked[0] < long ? marked[0] : 0, to: marked && marked[0] < long ? Math.min(long, marked[1]) : Math.ceil(long), pins }),
    seen = $derived(shaping && draft && data ? bentIn(data, draft) : data), shapes = $derived(!!source && !source.made && source.type !== "arp");
  /** What is marked and pinned stays, for the next time in the same phrase. */
  const unshape = () => ((shaping = false), (marking = ""), (draft = undefined));
  // What was marked was marked in one phrase, and means nothing in another.
  let phrase = "";
  $effect(() => { const now = chosen + source?.id; if (now !== phrase) (phrase = now), unshape(), (marked = undefined), (pins = new Set()); });
  function mark(from: number, to: number, row?: number, whole?: boolean) {
    if (marking === "area") return void ((marked = [from, to]), (marking = ""));
    const k = whole ? row + "/" : row === undefined ? String(from) : row + "/" + from, next = new Set(pins);
    next.delete(k) || next.add(k), (pins = next);
  }
  /** What is held down, and is said again for as long as it is. */
  const holds = new Map<string, ReturnType<typeof setInterval>>();
  let looping = $state(0);
  function holding(what: "throw" | "repeat", at: number, on: boolean) {
    const k = what + at, m = (v: 0 | 1) => say({ hold: [chosen, what, at, v, ...(what === "throw" && yours?.knobs[at] ? [yours.knobs[at].name] : [])] });
    if (on === holds.has(k)) return;
    if (on) m(1), holds.set(k, setInterval(() => m(1), ALIVE)), navigator.vibrate?.(8);
    else clearInterval(holds.get(k)), holds.delete(k), m(0);
    looping = +([...holds.keys()].findLast((v) => v.startsWith("repeat"))?.slice(6) ?? 0);
  }
  const letGo = () => { for (const k of [...holds.keys()]) { const cut = k.search(/\d/); holding(k.slice(0, cut) as "throw", +k.slice(cut), false); } };
  /** Heard here and by nobody else. The time is taken from the clock itself, and not from what is drawn. */
  const ear = listening({ ear: () => yours?.ear, sources: () => yours?.sources ?? [], data: (id) => (id === source?.id ? seen : mine_.data(id)), place: () => (beat?.on ? beat.cycle + ((performance.now() - beat.said) / 1000) * beat.cps - shift : undefined), cps: () => beat?.cps ?? 0.5 });
  let swapping = $state(false);
  const canHear = $derived(!!yours?.ear && !!yours.sources.some((s) => !s.made));
  function hear() { if (ear.on) return ear.stop(); if (yours?.ear?.swap && !swapping) return void (swapping = true); void ear.start(); }
  function read() { try { return localStorage.getItem(NAME) ?? ""; } catch { return ""; } }

  function enter(e?: Event) {
    e?.preventDefault();
    if (codeIn(code).length < 6) return void (why = "The code has six letters and figures.");
    if (!at) return void (why = "This page does not know where the rooms are. Use the link or the square code that they show.");
    code = codeIn(code);
    why = "";
    try { localStorage.setItem(NAME, name.trim()); } catch {}
    talking?.close();
    talking = talk(at, code, () => ({ name: name.trim() }), {
      state: (s) => (line = s),
      over: (c) => { why = ended[c]; line = ""; chosen = ""; role = ""; door = false; ear.stop(); held.clear(); mine_.forget(); },
      said: (m) => {
        if (m.in) {
          mine = m.id;
          // After a while without a net the same instrument is still in the hands.
          mine_.hello(chosen);
          if (role) ours({ take: role });
        }
        // One who loads their page anew knows nobody. They are told again, when there is something to take.
        if ("host" in m) { if (m.host && !here && !m.in) anew = true; here = m.host; }
        if (m.stage) {
          stage = m.stage;
          if (anew) { anew = false, mine_.hello(chosen); if (role) ours({ take: role }); }
          if (role && !stage.roles?.some((r) => r.id === role)) (role = ""), (seat = undefined), tip("What you were is not in the song any more.");
          if (chosen && !stage.parts.some((k) => k.id === chosen)) leave(), tip("What you had is not in the song any more.");
        }
        const t = m.tell;
        if (!t) return;
        told(t);
        if ("wait" in t) { if (door && !t.wait) role ? ours({ take: role }) : say({ take: chosen }); door = t.wait; }
        if (t.go) { const k = stage.parts.find((v) => v.id === t.go); if (k && k.id !== chosen) take(k), tip(`${k.name} is yours now.`); }
        mine_.heard(t);
        if (t.yours && settled !== chosen && t.yours.part === chosen) {
          // Where something is playing already, that is what there is to see first.
          settled = chosen;
          view = t.yours.front ? "front" : t.yours.sources.some((k: any) => !k.made) ? "sequence" : part?.kind === "turn" ? "sound" : "play";
        }
        if (t.who) who = t.who;
        if (t.beat) beat = { ...t.beat, said: performance.now() }, (shift = t.beat.shift ?? 0);
        if (t.stands && !(t.by === mine)) stands[t.stands[0]] = (t.stands[1] as number[]).map((v, i) => (turning.has(t.stands[0] + "/" + i) ? (stands[t.stands[0]]?.[i] ?? v) : v));
        if ("voice" in t) (sent = t.voice ? "ready" : "", hint = t.voice ? "" : "Nothing was heard. Hold the button, and sing a little louder.");
      },
    });
    // The screen of a telephone goes dark in the middle of a song otherwise.
    void awake();
  }
  async function awake() {
    try { await (navigator as any).wakeLock?.request("screen"); } catch {}
  }
  function take(k: Part) {
    for (const f of [...held.keys()]) up(f);
    letGo();
    if (chosen !== k.id) mine_.forget(), (settled = ""), (which = 0), (view = k.kind === "turn" ? "sound" : "play"), (octave = 0);
    if (chosen !== k.id) ear.stop(), (swapping = false);
    chosen = k.id;
    hint = "";
    say({ take: k.id });
    navigator.vibrate?.(12);
  }
  function leave() {
    for (const k of [...held.keys()]) up(k);
    letGo(), (struck = -1);
    chosen = "";
    ear.stop(), (swapping = false);
    mine_.forget();
    settled = "";
    say({ take: "" });
  }

  // --- pads -------------------------------------------------------------------------------
  /** Which pad each finger is on. */
  const held = new Map<number, number>();
  let pressed = $state<number[]>([]), octave = $state(0);
  /** Those that sound an octave away. */
  const high = new Set<number>();
  const show = () => (pressed = [...held.values()]);
  function padAt(e: PointerEvent): { i: number; force: number } | undefined {
    const el = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest<HTMLElement>("[data-pad]");
    if (!el || el.hasAttribute("data-empty")) return;
    const b = el.getBoundingClientRect();
    // Harder the higher up it is touched.
    return { i: +el.dataset.pad!, force: +(1 - 0.55 * Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))).toFixed(2) };
  }
  function strike(finger: number, to: { i: number; force: number }) {
    held.set(finger, to.i);
    const t = octave ? yours?.sources[0]?.tune : undefined, n = t?.scale.length ?? 7;
    if (t) say({ note: [chosen, "o" + to.i, t.base + 12 * (Math.floor(to.i / n) + octave) + t.scale[to.i % n], to.force] }), high.add(to.i);
    else say({ down: [chosen, to.i, to.force] });
    navigator.vibrate?.(8);
    show();
  }
  function up(finger: number) {
    const i = held.get(finger);
    if (i === undefined) return;
    held.delete(finger);
    // Another finger may be on the same one.
    if (![...held.values()].includes(i)) high.delete(i) ? say({ note: [chosen, "o" + i, 0, 0] }) : say({ up: [chosen, i] });
    show();
  }
  function press(e: PointerEvent) {
    if (e.button) return;
    const to = padAt(e);
    (e.target as Element).releasePointerCapture?.(e.pointerId);
    if (to) e.preventDefault(), strike(e.pointerId, to);
  }
  /** A finger that slides plays what it comes to. */
  function slide(e: PointerEvent) {
    if (!held.has(e.pointerId)) return;
    const to = padAt(e);
    if (!to || to.i === held.get(e.pointerId)) return;
    up(e.pointerId), strike(e.pointerId, to);
  }
  const keys = "zxcvasdfqwer1234",
    typed = new Map<string, number>();
  function key(e: KeyboardEvent, on: boolean) {
    if (e.repeat || e.metaKey || e.ctrlKey || (e.target as Element).matches("input, select") || view !== "play" || !part?.pads && part?.kind !== "voice") return;
    const i = keys.indexOf(e.key.toLowerCase());
    if (i < 0 || i >= many || (part.pads && !part.pads[i])) return;
    on ? strike(1000 + i, { i, force: 0.8 }) : up(1000 + i);
  }
  const many = $derived(part?.kind === "voice" ? 15 : (part?.pads?.length ?? 0)),
    across = $derived(many < 9 ? Math.min(2, many) : many < 13 || many === 15 ? 3 : 4);

  // --- knobs ------------------------------------------------------------------------------
  const turning = new Set<string>(),
    waits = new Map<string, number>();
  let sending: ReturnType<typeof setTimeout> | undefined;
  function turn(e: PointerEvent, i: number) {
    const el = e.currentTarget as HTMLElement,
      id = chosen + "/" + i;
    if (e.type === "pointerdown") el.setPointerCapture(e.pointerId), turning.add(id);
    else if (!turning.has(id)) return;
    const b = el.getBoundingClientRect(),
      v = Math.max(0, Math.min(1, 1 - (e.clientY - b.top - 14) / (b.height - 28)));
    set(i, v);
  }
  function set(i: number, v: number) {
    (stands[chosen] ??= [])[i] = v;
    waits.set(chosen + "/" + i, v);
    // Twenty-five times a second is as smooth as anybody hears.
    sending ??= setTimeout(() => {
      sending = undefined;
      for (const [k, to] of waits) { const cut = k.lastIndexOf("/"); const i = +k.slice(cut + 1), called = k.slice(0, cut) === chosen ? yours?.knobs[i]?.name : undefined; say({ turn: [k.slice(0, cut), i, +to.toFixed(3), ...(called ? [called] : [])] }); }
      waits.clear();
    }, 40);
  }

  // --- a voice ----------------------------------------------------------------------------
  let sent = $state<"" | "asking" | "listening" | "sending" | "ready">(""),
    hint = $state(""),
    recorder: MediaRecorder | undefined,
    wants = false;
  async function listen() {
    if (sent === "asking" || sent === "listening" || sent === "sending") return;
    wants = true;
    hint = "";
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return void (hint = "This browser gives no access to a microphone here.");
    const was = sent;
    sent = "asking";
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
    } catch {
      sent = was;
      return void (hint = "The browser was not allowed to use the microphone.");
    }
    // The first time somebody has to answer a question, and has let go of the button to do it.
    if (!wants) {
      stream.getTracks().forEach((t) => t.stop());
      sent = was;
      return void (hint = "Now hold the button, and sing.");
    }
    const parts: Blob[] = [],
      r = (recorder = new MediaRecorder(stream, { audioBitsPerSecond: 96000 }));
    r.ondataavailable = (e) => parts.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      sent = "sending";
      const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
      void drawn(bytes.slice().buffer);
      let text = "";
      for (let i = 0; i < bytes.length; i += 8190) text += btoa(String.fromCharCode(...bytes.subarray(i, i + 8190)));
      if (text.length > MOST) return void ((sent = was), (hint = "That was too long. Try something shorter."));
      const of = Math.max(1, Math.ceil(text.length / PIECE));
      for (let i = 0; i < of; i++) say({ voice: [i, of, text.slice(i * PIECE, (i + 1) * PIECE)] });
      setTimeout(() => { if (sent === "sending") (sent = was), (hint = "It did not arrive. Try once more."); }, 12000);
    };
    r.start();
    sent = "listening";
    setTimeout(() => r.state === "recording" && r.stop(), LONG * 1000);
  }
  /** What it looks like, so that somebody can see where it begins. */
  let shape = $state.raw<number[]>([]), cut = $state<[number, number]>([0, 1]);
  async function drawn(raw: ArrayBuffer) {
    shape = [], (cut = [0, 1]);
    try {
      const b = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(raw), x = b.getChannelData(0), n = 80, w = Math.floor(x.length / n), all = Array.from({ length: n }, (_, i) => { let top = 0; for (let k = i * w; k < (i + 1) * w; k += 8) top = Math.max(top, Math.abs(x[k])); return top; }), most = Math.max(...all, 0.01);
      // The song leaves out the silence at both ends as well.
      const loud = all.map((v) => v > most * 0.03);
      shape = all.slice(Math.max(0, loud.indexOf(true)), loud.lastIndexOf(true) + 1).map((v) => v / most);
    } catch {}
  }
  function enough() {
    wants = false;
    if (recorder?.state === "recording") recorder.stop();
  }

  onMount(() => {
    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      const cycle = beat?.on ? beat.cycle + ((performance.now() - beat.said) / 1000) * beat.cps : -1,
        now = beat?.on ? Math.floor((((cycle % 1) + 1) % 1) * 4) : -1,
        // A thirty-second is enough for everything that is drawn.
        fine = beat?.on ? Math.floor(Math.max(0, cycle - (beat.shift ?? 0)) * 96) / 96 : -1;
      if (fine !== time) time = fine;
      if (now !== lit) lit = now;
    };
    frame = requestAnimationFrame(loop);
    const lying = matchMedia("(orientation: landscape) and (max-height: 520px)"), turned = () => (landscape = lying.matches);
    turned(), lying.addEventListener("change", turned);
    const hide = () => { if (document.hidden) { for (const k of [...held.keys()]) up(k); enough(); ear.stop(); letGo(); struck = -1; } else if (line) void awake(); };
    document.addEventListener("visibilitychange", hide);
    return () => { lying.removeEventListener("change", turned); cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", hide); ear.stop(); talking?.close(); };
  });
  const says: Record<Part["kind"], string> = { drums: "Hit them as hard as you like", pads: "Sixteen sounds", notes: "Notes in the key of the song, so none of them is wrong", turn: "", voice: "Sing or say something, and play it" },
    turns: Record<string, string> = { sound: "Turn the sound while it plays", mixer: "Who is loud, and who is soft", picture: "Move what everybody looks at" };
</script>

<svelte:window onkeydown={(e) => key(e, true)} onkeyup={(e) => key(e, false)} />
{#if !line}
  <main class="door">
    <h1>Play along</h1>
    <form onsubmit={enter}>
      <label>The code<input class="code" bind:value={code} oninput={() => (code = codeIn(code))} autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234" inputmode="text" /></label>
      <label>What are you called?<input bind:value={name} maxlength="24" autocomplete="nickname" placeholder="Your name" /></label>
      {#if other && other !== BUILT}<small>The room is at {new URL(other).host}.</small>{/if}
      <button class="go">Come in</button>
    </form>
    {#if why}<p class="why" role="alert">{why}</p>{/if}
    <p class="small">The music comes from the one who plays it. Here you have the instruments. What you press and write, your name and what you record with the button are sent to them. The server on the way keeps none of it. What you write or record is in their song if they choose to keep it.</p>
  </main>
{:else}
  <div class="play" style:--hue={part?.hue ?? 262}>
    <header>
      {#if part || card}<button class="back" onclick={card ? rise : leave} aria-label="Choose something else">←</button>{/if}
      <strong>{card ? card.name : part ? part.name : stage.title || "Play along"}</strong>
      <span class="beats" aria-hidden="true">{#each [0, 1, 2, 3] as i (i)}<i class={{ on: lit === i }}></i>{/each}</span>
    </header>
    {#if line !== "open"}<p class="bar" role="status">{line === "lost" ? "The net went away. Trying again…" : "On the way in…"}</p>
    {:else if !here}<p class="bar" role="status">The one who has the song is away for a moment.</p>{/if}
    {#if door}<p class="bar" role="status">You are at the door. The one who plays will let you in.</p>{/if}
    {#if notice}<p class="bar" role="alert">{notice}</p>{/if}
    {#if part && yours && views.length > 1}
      <div class="tabs" role="tablist">{#each views as v (v)}<button role="tab" aria-selected={view === v} class={{ on: view === v }} onclick={() => { for (const f of [...held.keys()]) up(f); view = v; }}>{{ play: "Play", sequence: "Sequence", sound: "Sound", front: "Panel" }[v]}</button>{/each}</div>
    {/if}
    {#if part && yours?.silent}<p class="word_">{yours.silent}</p>{/if}
    {#if part && yours?.where && !yours.silent && (view === "sequence" || view === "front")}<p class="where">{yours.where}</p>{/if}
    {#if part && yours?.writer}<p class="word_">{part.kind === "turn" ? `${yours.writer} has this one, and you see what they do.` : `${yours.writer} writes this part. You can play along.`}</p>{/if}
    {#if part && yours && view === "sequence" && source}
      {#if yours.sources.length > 1}<div class="tools wrap" role="group" aria-label="Where the notes come from">{#each yours.sources as s, i (s.id)}<button class={{ on: s === source }} onclick={() => (which = i)}>{s.name}</button>{/each}</div>{/if}
      {#if source.made}
        <div class="ask"><h2>{source.name} makes this up as it goes</h2><p>There are no notes to write in. You can play along, or ask for four bars of it to work with. What makes it up stays in the song.</p>{#if yours.may.write}<button class="go" disabled={source.asked} onclick={() => say({ ask: [chosen, source!.id, "catch"] })}>{source.asked ? "You have asked" : "Ask for four bars"}</button>{/if}</div>
      {:else if data}
        {#if source.also.length}<div class="ask"><p>{source.also.join(", ")} {source.also.length > 1 ? "play" : "plays"} the same notes. What is written here changes that as well.</p>{#if yours.may.write}<div class="tools"><button disabled={source.asked} onclick={() => say({ ask: [chosen, source!.id, "own"] })}>{source.asked ? "You have asked" : "Ask for a copy of your own"}</button><button disabled={source.asked} onclick={() => say({ ask: [chosen, source!.id, "share"] })}>Ask to write for both</button></div>{/if}</div>{/if}
        {#if source.locked}<p class="word_">It is locked in the song.</p>{/if}
        {#key source.id}
          {#if source.type === "steps" || source.type === "kept"}<Roll {source} d={seen!} {off} {marking} {mark} area={shaping ? area : undefined} write={(c) => mine_.write(source!.id, c)} now={nowIn(source.id)} seen={landscape ? 32 : 16} />
          {:else if source.type === "drums" || source.type === "pads"}<Rows {source} d={seen!} {off} {marking} {mark} area={shaping ? area : undefined} write={(c) => mine_.write(source!.id, c)} now={(r) => nowIn(source!.id, r)} seen={landscape || source.type === "drums" ? 16 : 8} />
          {:else}<Chords {source} d={seen!} {off} {marking} {mark} area={shaping ? area : undefined} write={(c) => mine_.write(source!.id, c)} now={nowIn(source.id)} />{/if}
        {/key}
        {#if !shaping && (source.type === "steps" || source.type === "drums" || source.type === "pads")}
          {const swing = $derived(source.type === "pads" ? "kit.swing" : "swing")}
          <details class="more"><summary>Length and swing</summary>
            {#if source.type === "steps"}<div class="tools"><span>Steps</span><button aria-label="Fewer steps" disabled={off || data.length <= 2} onclick={() => mine_.write(source!.id, [["length", -1, data!.length - 1]])}>−</button><b>{data.length}</b><button aria-label="More steps" disabled={off || data.length >= 64} onclick={() => mine_.write(source!.id, [["length", -1, data!.length + 1]])}>+</button><span>Octave</span><button aria-label="An octave down" disabled={off || data.register <= -3} onclick={() => mine_.write(source!.id, [["register", -1, data!.register - 1]])}>−</button><b>{data.register}</b><button aria-label="An octave up" disabled={off || data.register >= 3} onclick={() => mine_.write(source!.id, [["register", -1, data!.register + 1]])}>+</button></div>{/if}
            {#if source.type === "pads"}<div class="tools"><span>Bars</span>{#each [1, 2, 4, 8] as b (b)}<button class={{ on: data["kit.bars"] === b }} disabled={off} onclick={() => mine_.write(source!.id, [["kit.bars", -1, b]])}>{b}</button>{/each}</div>{/if}
            <label class="set"><span>Swing<b>{Math.round(data[swing] * 100)}%</b></span><input type="range" min="0" max="0.6" step="0.01" value={data[swing]} disabled={off} onchange={(e) => mine_.write(source!.id, [[swing, -1, +e.currentTarget.value]])} /></label>
          </details>
        {/if}
      {/if}
    {/if}
    {#if part && yours && (view === "sequence" || view === "front") && yours.may.write && source && !source.made}
      <footer>
        {#if shaping && shapes && data}<Shape {source} d={data} {area} {off} bind:marking bind:draft clear={() => ((marked = undefined), (pins = new Set()))} write={(c) => mine_.write(source!.id, c)} shut={unshape} />
        {:else}<Strip pen={mine_} {left} playing={time >= 0} />{/if}
        {#if canHear}
          <div class="tools hear"><button class={{ on: ear.on }} aria-pressed={ear.on} onclick={hear}>{ear.on ? "Stop listening here" : swapping ? "Listen with a plain sound" : `Listen to ${mine_.letter} here`}</button>
            <p class={{ idle: !ear.on && !ear.why && !swapping }} role="status">{ear.why || (ear.on ? `Only you hear this. ${yours.ear!.swap ? "A plain sound stands in for its own." : yours.ear!.plain.length ? `Without ${yours.ear!.plain.join(", ")}.` : ""}` : swapping ? `${yours.ear!.swap} The notes and the time are right, and the sound is not.` : "In this telephone, and nowhere else.")}</p></div>
        {/if}
        {#if !shaping}<div class="tools acts">
          <button aria-label="Undo" disabled={!mine_.undo} onclick={() => mine_.act("undo")}>↶</button><button aria-label="Redo" disabled={!mine_.redo} onclick={() => mine_.act("redo")}>↷</button>
          <button disabled={off} onclick={() => mine_.act("vary")}>Vary</button>{#if shapes}<button disabled={off} onclick={() => (shaping = true)}>Shape</button>{/if}{#if !mine_.asleep || mine_.heard_}<button disabled={off || time < 0 || !!yours.fill} onclick={() => mine_.act("fill")}>{yours.fill ? "Filling" : "Fill"}</button>{/if}<button disabled={off} onclick={() => mine_.act("clear")}>Clear</button><button disabled={off || (!yours.tried && !mine_.asleep)} title="As it was before anybody wrote in it" onclick={() => mine_.act("back")}>Original</button>
          <i class={{ dot: true, on: mine_.waits > 0 }} role="status" aria-label={mine_.waits ? "On its way" : "Everything has arrived"}></i>
        </div>{/if}
      </footer>
    {/if}
    {#if card}
      {#if card.controls.some((c) => c.kind === "map" || c.kind === "tilt")}<div class="tabs side"><button aria-pressed={lefty} onclick={swap}>{lefty ? "Left hand" : "Right hand"}</button></div>{/if}
      <div class="holds">{#if seat}<Surface bind:this={surface} {card} colour={seat.colour} seat={seat.seat} paused={seat.paused || line !== "open" || !here} muted={seat.muted} {ack} lit={litUp} {scene} {sky} {shown} real left={lefty}
        move={(list) => ours({ move: list.map(moved) })} act={(a) => { ours({ act: [++count, a] }); return count; }} />{:else}<p class="tip">{door ? "" : "Finding your place…"}</p>{/if}</div>
    {:else if !part}
      <div class="list">
        {#if stage.roles?.length}
          <h2>Who do you want to be?</h2>
          {#each stage.roles as r (r.id)}
            {const there = $derived(beside.filter((w) => w.part === r.id))}
            <button class="part role" style:--c={r.colour} disabled={there.length >= r.seats} onclick={() => be(r.id)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={marks[r.mark]} /></svg><b>{r.name}</b><small>{r.says}{there.length ? `. ${there.map((o) => o.name).join(" and ")} ${there.length > 1 ? "are" : "is"} here` : ""}{there.length >= r.seats ? ". No place left" : ""}</small></button>
          {/each}
          <h2>Or play an instrument</h2>
        {:else}<h2>What do you want to play?</h2>{/if}
        {#each others as k (k.id)}
          {const others = $derived(beside.filter((w) => w.part === k.id))}
          <button class="part" style:--hue={k.hue} onclick={() => take(k)}><b>{k.name}</b><small>{others.length ? others.map((o) => o.name).join(" and ") + (others.length > 1 ? " have" : " has") + " this one. " + (k.kind === "turn" ? "You can look on" : "You can both play it") : says[k.kind] || turns[k.id]}</small></button>
        {/each}
      </div>
    {:else if yours && view === "sequence"}<!-- It is above. -->
    {:else if yours?.front && view === "front"}
      <Front front={yours.front} {yours} stands={stands[part.id] ?? []} {set} beat={lit} note={(id, n, force) => say({ note: [chosen, id, n, force] })} write={mine_.write} data={mine_.data} now={nowIn} rec={recs && yours.may.record ? () => mine_.rec(yours!.rec ? "" : "over", recs!.id) : undefined} />
      {#if yours.rec}<p class="tip hot" role="status">{time < 0 ? "It records as soon as the song plays." : "What you press goes into the song, on top of what is there."}</p>{/if}
    {:else if yours && view === "sound"}
      {#if yours.scenes}<div class="tools"><select aria-label="What is shown" value={yours.scenes.on} disabled={!yours.may.sound} onchange={(e) => say({ scene: [chosen, e.currentTarget.value] })}>{#each yours.scenes.all as s (s)}<option>{s}</option>{/each}</select></div>{/if}
      {#if yours.strikes?.length}<div class="throws" role="group" aria-label="Strikes">{#each yours.strikes as s, i (i)}<button title="Hold it, and it is struck on every beat" oncontextmenu={(e) => e.preventDefault()} onpointerdown={(e) => { try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch {} say({ hit: [chosen, i] }), (struck = i), (since = lit); }} onpointerup={() => (struck = -1)} onpointercancel={() => (struck = -1)}>{s}</button>{/each}</div>{/if}
      {#if yours.repeats && part.id === "effects"}{@render repeats()}{/if}
      <Sound {yours} stands={stands[part.id] ?? []} set={(i, v) => { turning.add(part.id + "/" + i); set(i, v); }} done={(i) => turning.delete(part.id + "/" + i)} curve={mine_.curve} cycle={() => Math.max(0, time)} throws={part.id === "effects"} hold={holding} />
    {:else if part.kind === "turn"}
      <div class="knobs">
        {#each part.knobs ?? [] as k, i (i)}
          {const v = $derived(stands[part.id]?.[i] ?? 0)}
          <div class="knob">
            <div class="track" role="slider" tabindex="0" aria-label={k} aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(v * 100)} onpointerdown={(e) => turn(e, i)} onpointermove={(e) => turn(e, i)} onpointerup={() => turning.delete(part.id + "/" + i)} onpointercancel={() => turning.delete(part.id + "/" + i)} onkeydown={(e) => { const by = { ArrowUp: 0.05, ArrowDown: -0.05 }[e.key]; if (by) e.preventDefault(), set(i, Math.max(0, Math.min(1, v + by))); }}><i style:height={`calc(28px + (100% - 28px) * ${v})`}></i></div>
            <span>{k}</span>
          </div>
        {/each}
      </div>
    {:else}
      {#if part.kind === "voice"}
        <button class={["mic", sent]} onpointerdown={(e) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); void listen(); }} onpointerup={enough} onpointercancel={enough} oncontextmenu={(e) => e.preventDefault()}>{sent === "listening" ? "I am listening…" : sent === "sending" ? "On its way…" : sent === "ready" ? "Hold to sing something else" : "Hold, and sing or say something"}</button>
        {#if hint}<p class="bar" role="status">{hint}</p>{/if}
        {#if sent === "ready" && yours?.may.record}
          <div class="voice">
            {#if shape.length}<div class="wave" aria-hidden="true">{#each shape as v, i (i)}<i class={{ on: i / shape.length >= cut[0] && i / shape.length < cut[1] }} style:height={`${Math.max(4, v * 100)}%`}></i>{/each}</div>{/if}
            <div class="tools"><label>From<input type="range" min="0" max="0.95" step="0.01" bind:value={() => cut[0], (v) => (cut = [Math.min(v, cut[1] - 0.05), cut[1]])} /></label><label>To<input type="range" min="0.05" max="1" step="0.01" bind:value={() => cut[1], (v) => (cut = [cut[0], Math.max(v, cut[0] + 0.05)])} /></label></div>
            <div class="tools wrap"><button onclick={() => say({ pad: ["", cut[0], cut[1]] })}>Make a rhythm of it</button>{#each yours.kits?.filter((k) => k.free) ?? [] as k (k.id)}<button onclick={() => say({ pad: [k.id, cut[0], cut[1]] })}>Put it on a pad in {k.name}</button>{/each}</div>
          </div>
        {/if}
      {:else if yours}
        <div class="tools recs">
          {#if recs && yours.may.record}<button class={{ rec: yours.rec === "over" }} aria-pressed={yours.rec === "over"} onclick={() => mine_.rec(yours!.rec === "over" ? "" : "over", recs!.id)}>{yours.rec === "over" ? "Stop" : "Record on top"}</button><button class={{ rec: yours.rec === "instead" }} aria-pressed={yours.rec === "instead"} onclick={() => mine_.rec(yours!.rec === "instead" ? "" : "instead", recs!.id)}>{yours.rec === "instead" ? "Stop" : "Record instead"}</button><button aria-label="Undo" disabled={!yours.undo} onclick={() => mine_.act("undo")}>↶</button>{/if}
          {#if part.kind === "notes" && yours.sources[0]}<button aria-label="An octave down" disabled={octave <= -2} onclick={() => octave--}>8↓</button><button aria-label="An octave up" disabled={octave >= 2} onclick={() => octave++}>8↑</button>{/if}
        </div>
        <p class={["tip", { hot: yours.rec }]} role="status">{yours.rec ? (time < 0 ? "It records as soon as the song plays." : yours.rec === "over" ? "What you press goes into the song, on top of what is there." : "What you press goes into the song, and what was there is taken away as it comes by.") : "You are only playing. Nothing is written down."}</p>
      {/if}
      {#if yours?.repeats}{@render repeats()}{/if}
      <div class={["pads", { off: part.kind === "voice" && sent !== "ready" }]} style:--across={across} role="group" aria-label={part.name} onpointerdown={press} onpointermove={slide} onpointerup={(e) => up(e.pointerId)} onpointercancel={(e) => up(e.pointerId)} oncontextmenu={(e) => e.preventDefault()}>
        {#each Array.from({ length: many }, (_, i) => i) as i (i)}
          <button class={["pad", { down: pressed.includes(i), home: part.home?.includes(i) || (part.kind === "voice" && i === 0) }]} data-pad={i} data-empty={part.pads && !part.pads[i] ? "" : undefined} tabindex="-1" aria-label={part.pads?.[i] || "Pad " + (i + 1)}>{part.pads?.[i] ?? ""}</button>
        {/each}
      </div>
    {/if}
  </div>
{/if}

{#snippet repeats()}
  <div class="tools repeats" role="group" aria-label="Goes round while you hold it">
    <span>{looping ? "Round" : "Hold"}</span>{#each REPEATS as n (n)}<button class={{ on: looping === n }} disabled={time < 0 || !yours?.may.play} aria-label={`Repeat ${n === 1 ? "a bar" : `1/${n}`} while held`} oncontextmenu={(e) => e.preventDefault()} onpointerdown={(e) => { try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch {} letGo(), holding("repeat", n, true); }} onpointerup={() => holding("repeat", n, false)} onpointercancel={() => holding("repeat", n, false)} onlostpointercapture={() => holding("repeat", n, false)} onkeydown={(e) => { if (!e.repeat && (e.key === " " || e.key === "Enter")) letGo(), holding("repeat", n, true); }} onkeyup={() => holding("repeat", n, false)} onblur={() => holding("repeat", n, false)}>1/{n}</button>{/each}
  </div>
{/snippet}

<style>
  :global(:root) { color-scheme: dark; --ink: #f3f0e9; --soft: #a5a2ae; --bg: #0b0b0e; --panel: #15151a; --line: #2b2a33; --mono: "Spline Sans Mono Variable", ui-monospace, monospace; --display: "Anybody Variable", system-ui, sans-serif; }
  :global(*) { box-sizing: border-box; margin: 0; }
  :global(html), :global(body) { height: 100%; overflow: hidden; overscroll-behavior: none; background: var(--bg); color: var(--ink); font: 15px/1.45 var(--mono); -webkit-text-size-adjust: 100%; -webkit-tap-highlight-color: transparent; }
  :global(#join) { height: 100%; }
  button, input { font: inherit; color: inherit; border: 0; border-radius: 0; }
  button { cursor: pointer; }
  :is(button, input, .track):focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
  h1 { font: 850 44px/1 var(--display); }
  h2 { font: 750 18px/1.2 var(--display); margin: 6px 0 4px; }
  .door { height: 100%; overflow-y: auto; max-width: 440px; margin: auto; padding: max(40px, env(safe-area-inset-top)) 24px 24px; display: flex; flex-direction: column; gap: 22px; }
  form { display: flex; flex-direction: column; gap: 16px; }
  label { display: flex; flex-direction: column; gap: 6px; color: var(--soft); }
  input { width: 100%; height: 52px; padding: 0 14px; font-size: 18px; color: var(--ink); background: var(--panel); border: 1px solid var(--line); }
  .code { height: 68px; font: 750 34px var(--mono); letter-spacing: 0.16em; text-transform: uppercase; }
  .go { height: 60px; font: 750 20px var(--display); background: #a88cff; color: #140d2b; }
  .why { padding: 12px 14px; background: #c81e2c; color: #fff; }
  .small, small { font-size: 13px; color: var(--soft); }
  .play { height: 100%; display: flex; flex-direction: column; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  header { height: 56px; flex-shrink: 0; display: flex; align-items: center; gap: 12px; padding: 0 16px; border-bottom: 1px solid var(--line); }
  header strong { flex: 1; min-width: 0; font: 750 19px var(--display); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .back { width: 52px; height: 56px; margin-left: -16px; font-size: 22px; background: none; border-right: 1px solid var(--line); }
  .beats { display: flex; gap: 4px; }
  .beats i { width: 10px; height: 24px; background: var(--line); }
  .beats i.on { background: hsl(var(--hue) 90% 72%); }
  .bar { flex-shrink: 0; padding: 9px 16px; background: var(--ink); color: var(--bg); }
  .list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding: 12px 16px 24px; }
  .part { flex-shrink: 0; min-height: 72px; padding: 12px 16px; display: flex; flex-direction: column; justify-content: center; gap: 2px; text-align: left; background: hsl(var(--hue) 45% 15%); border-left: 8px solid hsl(var(--hue) 85% 68%); }
  .holds { flex: 1; min-height: 0; }
  .part.role { position: relative; padding-left: 64px; background: #171925; border-left-color: var(--c); }
  .part.role svg { position: absolute; left: 16px; top: 50%; width: 32px; translate: 0 -50%; fill: var(--c); }
  .part:disabled { opacity: 0.5; }
  .side { justify-content: flex-end; }
  .part b { font: 750 18px var(--display); }
  .part:active { background: hsl(var(--hue) 50% 26%); }
  .pads { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(var(--across), 1fr); grid-auto-rows: 1fr; gap: 6px; padding: 10px; touch-action: none; }
  .pads.off { opacity: 0.25; pointer-events: none; }
  /* The lowest is at the bottom, as on every instrument with pads. */
  .pads { transform: scaleY(-1); }
  .pad { transform: scaleY(-1); min-width: 0; padding: 4px; font: 700 15px var(--mono); overflow: hidden; text-overflow: ellipsis; color: hsl(var(--hue) 60% 88%); background: hsl(var(--hue) 40% 19%); touch-action: none; }
  .pad.home { background: hsl(var(--hue) 50% 31%); }
  .pad[data-empty] { opacity: 0.25; }
  .pad.down { color: #0b0b0e; background: hsl(var(--hue) 95% 74%); }
  .mic { flex-shrink: 0; min-height: 84px; margin: 10px 10px 0; font: 750 18px var(--display); color: #fff; background: #b3202d; touch-action: none; }
  .mic.listening { background: #ff4b4b; color: #190306; }
  .mic.ready { min-height: 56px; }
  .knobs { flex: 1; min-height: 0; display: flex; gap: 10px; padding: 14px; }
  .knob { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; text-align: center; font-size: 12px; line-height: 1.3; }
  .knob span { height: 48px; overflow: hidden; overflow-wrap: anywhere; }
  .track { flex: 1; position: relative; background: var(--panel); touch-action: none; cursor: ns-resize; }
  .track i { position: absolute; left: 0; right: 0; bottom: 0; background: hsl(var(--hue) 60% 42%); border-top: 6px solid hsl(var(--hue) 95% 78%); }
  @media (orientation: landscape) and (max-height: 520px) {
    header { height: 42px; }
    .back { height: 42px; }
    .list { display: grid; grid-template-columns: 1fr 1fr; align-content: start; }
    .list h2 { grid-column: 1 / -1; }
    .mic { min-height: 52px; }
    .pads { grid-template-columns: repeat(calc(var(--across) + 2), 1fr); }
  }
</style>
