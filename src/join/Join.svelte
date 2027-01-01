<script lang="ts">
  // Six letters, a name, something to play. Everything that is pressed here is heard where the song is.
  import { onMount } from "svelte";
  import { LONG, MOST, PIECE, VOICE, type Beat, type Part, type Stage } from "$lib/together/parts";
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
  let talking: Talk | undefined;
  const part = $derived(stage.parts.find((k) => k.id === chosen)),
    beside = $derived(who.filter((k) => k.id !== mine));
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
      over: (c) => { why = ended[c]; line = ""; chosen = ""; held.clear(); },
      said: (m) => {
        if (m.in) {
          mine = m.id;
          // After a while without a net the same instrument is still in the hands.
          if (chosen) say({ take: chosen });
        }
        if ("host" in m) here = m.host;
        if (m.stage) {
          stage = m.stage;
          if (chosen && !stage.parts.some((k) => k.id === chosen)) leave();
        }
        const t = m.tell;
        if (!t) return;
        if (t.who) who = t.who;
        if (t.beat) beat = { ...t.beat, said: performance.now() };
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
  const say = (m: unknown) => talking?.send({ say: m });
  function take(k: Part) {
    chosen = k.id;
    hint = "";
    say({ take: k.id });
    navigator.vibrate?.(12);
  }
  function leave() {
    for (const k of [...held.keys()]) up(k);
    chosen = "";
    say({ take: "" });
  }

  // --- pads -------------------------------------------------------------------------------
  /** Which pad each finger is on. */
  const held = new Map<number, number>();
  let pressed = $state<number[]>([]);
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
    say({ down: [chosen, to.i, to.force] });
    navigator.vibrate?.(8);
    show();
  }
  function up(finger: number) {
    const i = held.get(finger);
    if (i === undefined) return;
    held.delete(finger);
    // Another finger may be on the same one.
    if (![...held.values()].includes(i)) say({ up: [chosen, i] });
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
    if (e.repeat || e.metaKey || e.ctrlKey || (e.target as Element).matches("input") || !part?.pads && part?.kind !== "voice") return;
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
      for (const [k, to] of waits) { const cut = k.lastIndexOf("/"); say({ turn: [k.slice(0, cut), +k.slice(cut + 1), +to.toFixed(3)] }); }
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
  function enough() {
    wants = false;
    if (recorder?.state === "recording") recorder.stop();
  }

  onMount(() => {
    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      const now = beat?.on ? Math.floor((((beat.cycle + ((performance.now() - beat.said) / 1000) * beat.cps) % 1) + 1) % 1 * 4) : -1;
      if (now !== lit) lit = now;
    };
    frame = requestAnimationFrame(loop);
    const hide = () => { if (document.hidden) { for (const k of [...held.keys()]) up(k); enough(); } else if (line) void awake(); };
    document.addEventListener("visibilitychange", hide);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", hide); talking?.close(); };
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
    <p class="small">The music comes from the one who plays it. Here you have the instruments. Only what you press, your name and what you record with the button are sent to them, and none of it is kept.</p>
  </main>
{:else}
  <div class="play" style:--hue={part?.hue ?? 262}>
    <header>
      {#if part}<button class="back" onclick={leave} aria-label="Choose something else">←</button>{/if}
      <strong>{part ? part.name : stage.title || "Play along"}</strong>
      <span class="beats" aria-hidden="true">{#each [0, 1, 2, 3] as i (i)}<i class={{ on: lit === i }}></i>{/each}</span>
    </header>
    {#if line !== "open"}<p class="bar" role="status">{line === "lost" ? "The net went away. Trying again…" : "On the way in…"}</p>
    {:else if !here}<p class="bar" role="status">The one who has the song is away for a moment.</p>{/if}
    {#if !part}
      <div class="list">
        <h2>What do you want to play?</h2>
        {#each stage.parts as k (k.id)}
          {const others = $derived(beside.filter((w) => w.part === k.id))}
          <button class="part" style:--hue={k.hue} onclick={() => take(k)}><b>{k.name}</b><small>{others.length ? others.map((o) => o.name).join(" and ") + (others.length > 1 ? " have" : " has") + " this one. You can both play it" : says[k.kind] || turns[k.id]}</small></button>
        {/each}
      </div>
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
      {/if}
      <div class={["pads", { off: part.kind === "voice" && sent !== "ready" }]} style:--across={across} role="group" aria-label={part.name} onpointerdown={press} onpointermove={slide} onpointerup={(e) => up(e.pointerId)} onpointercancel={(e) => up(e.pointerId)} oncontextmenu={(e) => e.preventDefault()}>
        {#each Array.from({ length: many }, (_, i) => i) as i (i)}
          <button class={["pad", { down: pressed.includes(i), home: part.home?.includes(i) || (part.kind === "voice" && i === 0) }]} data-pad={i} data-empty={part.pads && !part.pads[i] ? "" : undefined} tabindex="-1" aria-label={part.pads?.[i] || "Pad " + (i + 1)}>{part.pads?.[i] ?? ""}</button>
        {/each}
      </div>
    {/if}
  </div>
{/if}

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
