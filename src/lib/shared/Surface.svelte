<script lang="ts">
  // The telephone of a role: on a telephone, and as a pretended one beside the patch. It answers the
  // finger at once by itself, then says when it was heard, and lights up when the world answers.
  import type { Act, Move } from "./crowd";
  import { WIDE, hues, shapes, type Card, type Control, type Scene, type Sky } from "./card";
  import type { Part } from "../portable/case";
  let { card, colour, seat = 1, paused = false, muted = false, move, act, ack, lit, scene, sky, shown, real = false, left = false, small = false }: {
    card: Card; colour: string; seat?: number; paused?: boolean; muted?: boolean; move: (m: Move[]) => void; act: (a: Act) => number; ack?: { n: number; ok: boolean; says: string }; lit?: { at: number; force: number; says: string };
    scene?: Scene; sky?: Sky; shown?: number; /** A telephone, with a telephone's senses. */ real?: boolean; left?: boolean; small?: boolean;
  } = $props();
  let wide = $state(390), tall = $state(690), page = $state("");
  const look = $derived(card.look), at = $derived(look.pages.some((p) => p.id === page) ? page : look.pages[0].id), parts = $derived(look.parts.filter((k) => !k.page || k.page === at)),
    // It keeps its shape a little: it may be stretched to fill the telephone, but a finger's place stays a finger's place.
    sx = $derived(wide / look.w), sy = $derived(tall / look.h), type = $derived(Math.min(sx, sy, 1.5));
  type Hand = { x: number; y: number; wide: number; turn: number; held: boolean; force: number; used: boolean };
  let hands = $state<Record<string, Hand>>({});
  const of = (id: string) => card.controls.find((c) => c.id === id);
  const hand = (c: Control): Hand => hands[c.id] ?? { x: c.mid[0], y: c.mid[1], wide: 0.5, turn: 0.5, held: false, force: 0, used: false };
  const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  // --- to the one with the song ----------------------------------------------------------------
  const waits = new Map<string, Move>();
  let sending: ReturnType<typeof setTimeout> | undefined, sent = 0;
  function flush() { clearTimeout(sending), (sending = undefined); if (waits.size) move([...waits.values()]), waits.clear(), (sent = performance.now()); }
  function tell(c: Control) {
    const h = hand(c);
    waits.set(c.id, { sense: c.id, x: h.x, y: h.y, held: h.held, force: h.force, ...(c.kind === "duo" ? { wide: h.wide, turn: h.turn } : {}) });
    // The last of several is enough, thirty times a second.
    sending ??= setTimeout(flush, Math.max(0, 33 - (performance.now() - sent)));
  }
  /** Words are made smaller when they do not have room, so that no line of them is cut off. */
  const fitting = (words: string, size: number, wide: number, high: number) => Math.max(11, Math.min(size, (wide * Math.max(1, Math.floor(high / (size * 1.2)))) / (Math.max(1, words.length) * 0.62)));
  let done = $state(0), state_ = $state<"" | "sent" | "heard" | "no">(""), word = $state(""), said = $state(0), since: ReturnType<typeof setTimeout> | undefined;
  function happens(a: Act) {
    flush();
    done = act(a);
    if (a.do === "up") return;
    (state_ = "sent"), (word = ""), clearTimeout(since);
    since = setTimeout(() => { if (state_ === "sent") (state_ = "no"), (word = "No answer. Is the net gone?"); }, 2000);
  }
  $effect(() => { const k = ack; if (!k || k.n !== done) return; clearTimeout(since); (state_ = k.ok ? "heard" : "no"), (word = k.says), (said = performance.now()); since = setTimeout(() => (state_ = ""), k.ok ? 900 : 2600); });
  let glow = $state(false), gone: ReturnType<typeof setTimeout> | undefined;
  $effect(() => { if (!lit) return; glow = true; clearTimeout(gone); gone = setTimeout(() => (glow = false), 180); });
  // What is held says so itself, or it is taken to be gone.
  $effect(() => { const t = setInterval(() => { for (const c of card.controls) if (hands[c.id]?.held || (c.kind === "tilt" && sensing)) tell(c); }, 700); return () => clearInterval(t); });
  /** Nothing is left hanging: the telephone was turned, put away, or given to somebody else. */
  export function letGo() {
    fingers.clear(), (stroke = []), (charging = 0);
    for (const c of card.controls) if (hands[c.id]?.held) { hands[c.id].held = false; if (c.home) Object.assign(hands[c.id], { x: c.mid[0], y: c.mid[1] }); tell(c); if (c.kind !== "map" && c.kind !== "tilt") happens({ sense: c.id, do: "up" }); }
    flush();
  }
  $effect(() => { if (paused) letGo(); });
  $effect(() => {
    const hide = () => { if (document.hidden) letGo(); }, turn = () => { letGo(); zero = undefined; };
    document.addEventListener("visibilitychange", hide), window.addEventListener("orientationchange", turn), window.addEventListener("blur", letGo);
    return () => { document.removeEventListener("visibilitychange", hide), window.removeEventListener("orientationchange", turn), window.removeEventListener("blur", letGo); clearTimeout(sending), clearTimeout(since), clearTimeout(gone); stop(); };
  });

  // --- fingers ------------------------------------------------------------------------------------
  const fingers = new Map<number, { c: Control; x: number; y: number; began: number; trail: [x: number, y: number, t: number][] }>();
  let stroke = $state<number[]>([]), charging = $state(0), charge = $state(0), aim = $state<[number, number, number, number] | undefined>();
  let picked = $state<Record<string, number>>({}), life = $state(1), tune = $state(0);
  const TUNES = [0, 2, 4, 5, 7];
  /** Where on the control, and on a map where on the stage, which may be letterboxed. */
  function place(e: PointerEvent, el: Element, c: Control): [number, number] {
    const b = el.getBoundingClientRect();
    return [clamp((e.clientX - b.left) / b.width), clamp(1 - (e.clientY - b.top) / b.height)];
  }
  /** When the second finger comes or goes the hand stays where it was, and goes on from there. */
  let off: [number, number] = [0, 0];
  function steady(c: Control) { const two = [...fingers.values()].filter((f) => f.c.id === c.id), h = hands[c.id], n = two.length || 1; off = [h.x - two.reduce((a, f) => a + f.x, 0) / n, h.y - two.reduce((a, f) => a + f.y, 0) / n]; }
  function both(c: Control) {
    const two = [...fingers.values()].filter((f) => f.c.id === c.id), h = (hands[c.id] ??= { ...hand(c) });
    if (two.length < 2) { if (two[0]) (h.x = clamp(two[0].x + off[0])), (h.y = clamp(two[0].y + off[1])); return; }
    const [a, b] = two, dx = b.x - a.x, dy = b.y - a.y;
    (h.x = clamp((a.x + b.x) / 2 + off[0])), (h.y = clamp((a.y + b.y) / 2 + off[1])), (h.wide = clamp(Math.hypot(dx, dy) / 1.1)), (h.turn = clamp(0.5 + (Math.atan2(dy, dx) > Math.PI / 2 ? Math.atan2(dy, dx) - Math.PI : Math.atan2(dy, dx) < -Math.PI / 2 ? Math.atan2(dy, dx) + Math.PI : Math.atan2(dy, dx)) / Math.PI));
  }
  function down(e: PointerEvent, c: Control) {
    if (e.button || paused) return;
    e.preventDefault();
    const el = e.currentTarget as Element, [x, y] = place(e, el, c), h = (hands[c.id] ??= { ...hand(c) }), first = ![...fingers.values()].some((f) => f.c.id === c.id);
    try { el.setPointerCapture(e.pointerId); } catch {}
    if (!first && c.kind !== "duo") return;
    fingers.set(e.pointerId, { c, x, y, began: performance.now(), trail: [[x, y, performance.now()]] });
    (h.used = true), (h.held = true), (h.force = c.kind === "button" ? 0.4 + 0.6 * y : 0.5 + 0.5 * (e.pressure && e.pointerType !== "mouse" ? e.pressure : 0.6));
    if (c.kind === "duo") (first ? (off = [0, 0]) : steady(c)), both(c); else (h.x = x), (h.y = y);
    navigator.vibrate?.(8);
    if (c.kind === "map") {
      if (c.does === "draw") stroke = [x, y];
      else if (c.does === "push") (charging = performance.now()), (charge = 0.2), swell();
      else if (c.does === "launch") aim = [x, y, x, y];
      else if (c.does === "plant") happens({ sense: c.id, do: "plant", x, y, pick: picked[c.id] ?? 0 });
      else happens({ sense: c.id, do: "down", x, y, force: h.force });
      tell(c);
    } else if (first) { happens({ sense: c.id, do: "down", x: h.x, y: h.y, force: h.force }); tell(c); }
    else tell(c);
  }
  function swell() { if (!charging) return; charge = clamp(0.2 + (performance.now() - charging) / 1100, 0.2, 1); requestAnimationFrame(swell); }
  function slide(e: PointerEvent, c: Control) {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const [x, y] = place(e, e.currentTarget as Element, c), h = hands[c.id], t = performance.now();
    (f.x = x), (f.y = y), f.trail.push([x, y, t]);
    if (f.trail.length > 24) f.trail.shift();
    if (c.kind === "duo") both(c);
    else if (c.kind !== "button") (h.x = x), (h.y = y);
    if (c.kind === "map" && c.does === "draw" && stroke.length < 400 && Math.hypot(x - stroke.at(-2)!, y - stroke.at(-1)!) > 0.006) stroke.push(x, y);
    if (c.kind === "map" && c.does === "launch" && aim) aim = [aim[0], aim[1], x, y];
    if (c.kind !== "button") tell(c);
  }
  function up(e: PointerEvent, c: Control, cut = false) {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    const h = hands[c.id];
    if (c.kind === "duo" && [...fingers.values()].some((k) => k.c.id === c.id)) return void (steady(c), tell(c));
    const rect = (e.currentTarget as Element).getBoundingClientRect(), ratio = rect.width / rect.height, now = performance.now(), from = f.trail.find((k) => now - k[2] < 110) ?? f.trail.at(-1)!, dt = Math.max(0.016, (now - from[2]) / 1000);
    h.held = false;
    if (c.home) (h.x = c.mid[0]), (h.y = c.mid[1]);
    tell(c);
    if (c.kind === "map") {
      if (!cut) {
        if (c.does === "draw") happens({ sense: c.id, do: "draw", points: stroke.map((v) => Math.round(v * 1000) / 1000), pick: picked[c.id] ?? 0 });
        else if (c.does === "push") happens({ sense: c.id, do: "push", x: f.x, y: f.y, force: charge });
        else if (c.does === "launch") happens({ sense: c.id, do: "launch", x: f.trail[0]?.[0] ?? f.x, y: f.trail[0]?.[1] ?? f.y, vx: +clamp(((f.x - from[0]) / dt) * ratio * 0.55, -3, 3).toFixed(3), vy: +clamp(((f.y - from[1]) / dt) * 0.55, -3, 3).toFixed(3), life: [0.25, 0.6, 1][life], kept: TUNES[tune], pick: picked[c.id] ?? 0 });
        else if (c.does !== "plant") happens({ sense: c.id, do: "up" });
      }
      flush(), (stroke = []), (charging = 0), (charge = 0), (aim = undefined);
    } else happens({ sense: c.id, do: "up" });
  }
  function key(e: KeyboardEvent, c: Control) {
    if (paused) return;
    const h = (hands[c.id] ??= { ...hand(c) }), by: Record<string, [number, number]> = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }, k = by[e.key];
    if (k && c.kind !== "button") { e.preventDefault(); (h.x = clamp(h.x + k[0])), (h.y = clamp(h.y + k[1])), (h.used = true); if (c.kind !== "map") h.held = c.kind !== "slider" && !c.home ? true : h.held; tell(c); }
    if ((e.key === " " || e.key === "Enter") && !e.repeat) {
      e.preventDefault(); h.used = true; h.force = 0.8;
      if (c.kind === "map" && c.does !== "touch" && c.does !== undefined) happens({ sense: c.id, do: c.does, x: h.x, y: h.y, force: 0.7, ...(c.does === "draw" ? { points: [clamp(h.x - 0.1), h.y, clamp(h.x + 0.1), h.y] } : {}), vx: 0.6, vy: 0.2, life: 0.6, kept: TUNES[tune], pick: picked[c.id] ?? 0 });
      else (h.held = true), happens({ sense: c.id, do: "down", x: h.x, y: h.y, force: 0.8 });
    }
  }
  function keyUp(e: KeyboardEvent, c: Control) { if ((e.key === " " || e.key === "Enter") && hands[c.id]?.held && (c.kind !== "map" || c.does === "touch")) { hands[c.id].held = false; tell(c); happens({ sense: c.id, do: "up" }); } }

  // --- tilt ---------------------------------------------------------------------------------------
  let sensing = $state(false), refused = $state(""), zero: [number, number] | undefined, shaken = 0;
  const tilts = $derived(card.controls.filter((c) => c.kind === "tilt"));
  async function sense() {
    refused = "";
    try {
      const D = (window as any).DeviceOrientationEvent;
      if (!D) throw Error("none");
      // Only after a press, and only then is anybody asked.
      if (D.requestPermission && (await D.requestPermission()) !== "granted") throw Error("no");
      zero = undefined;
      window.addEventListener("deviceorientation", leaned), window.addEventListener("devicemotion", shook);
      sensing = true;
      setTimeout(() => { if (sensing && !zero) stop(), (refused = "This telephone does not tell how it is held. Use the pad."); }, 1500);
    } catch (e) { refused = (e as Error).message === "no" ? "The telephone said no. Use the pad, it does the same." : "Nothing here tells how it is held. Use the pad."; }
  }
  function stop() { window.removeEventListener("deviceorientation", leaned), window.removeEventListener("devicemotion", shook); if (sensing) { sensing = false; for (const c of tilts) if (hands[c.id]) { Object.assign(hands[c.id], { x: c.mid[0], y: c.mid[1], held: false }); tell(c); } } }
  function leaned(e: DeviceOrientationEvent) {
    if (e.beta === null || e.gamma === null || paused) return;
    const turn = ((screen.orientation?.angle ?? (window as any).orientation ?? 0) + 360) % 360, [a, b] = turn === 90 ? [e.beta, -e.gamma] : turn === 270 ? [-e.beta, e.gamma] : turn === 180 ? [-e.gamma, -e.beta] : [e.gamma, e.beta];
    zero ??= [a, b];
    for (const c of tilts) { const h = (hands[c.id] ??= { ...hand(c) }), round = (v: number) => ((v + 540) % 360) - 180; (h.x = clamp(0.5 + round(a - zero[0]) / 70)), (h.y = clamp(0.5 - round(b - zero[1]) / 70)), (h.held = true), (h.used = true); tell(c); }
  }
  function shook(e: DeviceMotionEvent) { const a = e.acceleration, hard = a ? Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0) : 0; if (hard > 16 && performance.now() - shaken > 400) { shaken = performance.now(); for (const c of tilts) happens({ sense: c.id, do: "shake", force: clamp(hard / 40, 0.3, 1) }); } }

  // --- what is drawn on the map ---------------------------------------------------------------------
  const view = (c: Control): [number, number, number, number] => (c.plane === "left" ? [0, 0, 500, 1000] : c.plane === "right" ? [500, 0, 500, 1000] : c.plane === "top" ? [0, 0, 1000, 500] : c.plane === "bottom" ? [0, 500, 1000, 500] : [0, 0, 1000, 1000]);
  const ratio = (c: Control) => (c.plane === "left" || c.plane === "right" ? WIDE / 2 : c.plane === "top" || c.plane === "bottom" ? WIDE * 2 : WIDE);
  const line = (p: number[], closed = false) => { let d = ""; for (let i = 0; i + 1 < p.length; i += 2) d += `${i ? "L" : "M"}${p[i]} ${1000 - p[i + 1]}`; return d + (closed ? "Z" : ""); };
  const stretch = (c: Control, x: number, y: number): [number, number] => { const [a, b, w, h] = view(c); return [a + x * w, b + (1 - y) * h]; };
  const says = (k: Part, c?: Control) => (paused ? (k.says?.paused ?? "Paused by the host") : c && hands[c.id]?.held ? (k.says?.held ?? k.says?.rest ?? c.says) : (k.says?.rest ?? c?.says ?? ""));
</script>

<div class={["surface", { left, paused, small }]} bind:clientWidth={wide} bind:clientHeight={tall} style:background={look.shell} style:color={look.print} style:--c={colour} role="group" aria-label={`${card.name}, player ${seat}`}>
  {#each parts as k (k.id)}
    {const c = $derived(k.sense ? of(k.sense) : undefined)}
    <div class={["part", k.type, k.style]} style:left={`${(left ? look.w - k.x - k.w : k.x) * sx}px`} style:top={`${k.y * sy}px`} style:width={`${k.w * sx}px`} style:height={`${k.h * sy}px`} style:font-size={`${k.type === "label" ? fitting(k.label ?? "", k.size * type, k.w * sx, k.h * sy) : k.size * type}px`} style:color={k.colour && k.type === "label" ? k.colour : undefined}>
      {#if k.type === "label"}<span>{k.label}</span>
      {:else if k.type === "plate"}<i class="plate" style:background={k.colour ?? look.key}></i>
      {:else if k.type === "button" && k.act?.startsWith("page/")}<button class={["turn", { on: k.act === "page/" + at }]} onclick={() => (letGo(), (page = k.act!.slice(5)))}>{k.label || "Page"}</button>
      {:else if k.type === "answer"}
        <p class={["answer", state_, { glow }]} role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={shapes[card.mark]} /></svg><b>{seat}</b><span>{paused ? "Paused by the host" : muted ? "Muted by the host" : ((state_ || said > (lit?.at ?? 0)) && word) || (state_ === "sent" ? "Sent" : state_ === "heard" ? "Heard" : lit?.says || k.label || card.name)}</span>{#if shown !== undefined}<meter min="0" max="1" value={shown}>{Math.round(shown * 100)} %</meter>{/if}</p>
      {:else if c}
        {const h = $derived(hand(c))}
        {const two = $derived(c.kind === "duo")}
        {#if c.kind === "map"}
          {const box = $derived(view(c))}
          <div class="map">
            {#if (c.picks?.length ?? 0) > 1 || c.does === "launch"}<div class="tools" role="group" aria-label="What">{#each c.picks ?? [] as q, i (q.id)}<button aria-pressed={(picked[c.id] ?? 0) === i} onclick={() => (picked[c.id] = i)}>{#if c.does === "launch"}<i style:--d={`${8 + 5 * Math.sqrt(q.weight ?? 1)}px`}></i>{/if}{q.name}</button>{/each}</div>{/if}
            <div class="room"><svg class={["stage", { held: h.held }]} style:aspect-ratio={ratio(c)} style:--r={ratio(c)} viewBox={box.join(" ")} preserveAspectRatio="none" role="slider" tabindex="0" aria-label={c.name + ": " + (c.says || "the stage")} aria-valuetext={`${Math.round(h.x * 100)} across, ${Math.round(h.y * 100)} up`} aria-valuenow={Math.round(h.x * 100)}
              onpointerdown={(e) => down(e, c)} onpointermove={(e) => slide(e, c)} onpointerup={(e) => up(e, c)} onpointercancel={(e) => up(e, c, true)} onkeydown={(e) => key(e, c)} onkeyup={(e) => keyUp(e, c)} oncontextmenu={(e) => e.preventDefault()}>
              {#each scene?.parts ?? [] as q, i (i)}<path d={line(q.p)} class={q.k} class:mine={q.by} style:stroke={q.c} vector-effect="non-scaling-stroke" />{/each}
              {#if sky?.g}{#each { length: Math.floor(sky.g.length / 4) } as _, i (i)}<path d={`M${sky.g[4 * i]} ${1000 - sky.g[4 * i + 1]}L${sky.g[4 * i + 2]} ${1000 - sky.g[4 * i + 3]}`} class="plant" vector-effect="non-scaling-stroke" />{/each}{/if}
              {#if sky?.w}{#each { length: Math.floor(sky.w.length / 3) } as _, i (i)}<ellipse class="wave" cx={sky.w[3 * i]} cy={1000 - sky.w[3 * i + 1]} rx={sky.w[3 * i + 2]} ry={sky.w[3 * i + 2] * WIDE} vector-effect="non-scaling-stroke" />{/each}{/if}
              {#each { length: Math.floor((sky?.b.length ?? 0) / 4) } as _, i (i)}<ellipse class="dot" cx={sky!.b[4 * i]} cy={1000 - sky!.b[4 * i + 1]} rx={sky!.b[4 * i + 2]} ry={sky!.b[4 * i + 2] * WIDE} style:fill={hues[sky!.b[4 * i + 3]] ?? colour} />{/each}
              {#if stroke.length > 2}<path class="ink" d={stroke.reduce((d, _, i) => (i % 2 ? d : d + `${i ? "L" : "M"}${stretch(c, stroke[i], stroke[i + 1]).join(" ")}`), "")} vector-effect="non-scaling-stroke" />{/if}
              {#if aim}<path class="ink" d={`M${stretch(c, aim[0], aim[1]).join(" ")}L${stretch(c, aim[2], aim[3]).join(" ")}`} vector-effect="non-scaling-stroke" />{/if}
              {#if h.used}{const [px, py] = $derived(stretch(c, h.x, h.y))}<ellipse class={["tip", { held: h.held }]} cx={px} cy={py} rx={(charging ? 20 + 130 * charge : 22) * (box[2] / 1000)} ry={(charging ? 20 + 130 * charge : 22) * (box[3] / 1000) * ratio(c)} vector-effect="non-scaling-stroke" />{/if}
            </svg></div>
            <div class="tools low">
              {#if c.does === "launch"}<button aria-label={`Stays ${["a short while", "a while", "long"][life]}`} onclick={() => (life = (life + 1) % 3)}>{["Short", "Longer", "Long"][life]}</button><button aria-label={`Its tone: ${tune + 1} of 5`} onclick={() => (tune = (tune + 1) % TUNES.length)}>Tone {tune + 1}</button>{/if}
              <span>{says(k, c)}</span>
              {#if c.does !== "push" && c.does !== "touch"}<button onclick={() => happens({ sense: c.id, do: "undo" })}>Undo</button>{/if}
            </div>
          </div>
        {:else}
          <div class={["control", c.kind, { held: h.held, used: h.used }]} role={c.kind === "button" ? "button" : "slider"} tabindex="0" aria-label={c.name + (c.says ? ": " + c.says : "")} aria-pressed={c.kind === "button" ? h.held : undefined} aria-valuenow={c.kind === "button" ? undefined : Math.round(h.x * 100)} aria-valuetext={c.kind === "button" ? undefined : c.kind === "slider" ? `${Math.round(h.x * 100)} percent` : `${Math.round(h.x * 100)} across, ${Math.round(h.y * 100)} up${two ? `, ${Math.round(h.wide * 100)} apart` : ""}`}
            onpointerdown={(e) => down(e, c)} onpointermove={(e) => slide(e, c)} onpointerup={(e) => up(e, c)} onpointercancel={(e) => up(e, c, true)} onkeydown={(e) => key(e, c)} onkeyup={(e) => keyUp(e, c)} oncontextmenu={(e) => e.preventDefault()}>
            {#if c.kind === "pad" || c.kind === "tilt" || two}<i class="rest" style:left={`${c.mid[0] * 100}%`} style:top={`${(1 - c.mid[1]) * 100}%`}></i><i class="h" style:top={`${(1 - h.y) * 100}%`}></i><i class="v" style:left={`${h.x * 100}%`}></i>{/if}
            {#if c.kind === "slider"}<i class="full" style:width={`${h.x * 100}%`}></i>{:else if c.kind !== "button"}<i class="thumb" style:left={`${h.x * 100}%`} style:top={`${(1 - h.y) * 100}%`} style:--wide={two ? `${20 + 180 * h.wide}px` : "54px"} style:rotate={two ? `${(0.5 - h.turn) * 180}deg` : undefined}></i>{/if}
            <span class="name">{k.label || c.name}</span><small>{says(k, c)}</small>
          </div>
          {#if c.kind === "tilt" && !small}<div class="tools float">{#if sensing}<button onclick={() => (zero = undefined)}>This is flat</button><button onclick={stop}>Use the pad</button>{:else if real}<button class="main" onclick={sense}>Use tilt</button>{/if}{#if refused}<span role="status">{refused}</span>{/if}</div>{/if}
        {/if}
      {/if}
    </div>
  {/each}
</div>

<style>
  .surface { position: relative; width: 100%; height: 100%; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; font-family: var(--mono, monospace); }
  .part { position: absolute; display: flex; line-height: 1.2; }
  .label { align-items: center; font-family: var(--display, system-ui); font-weight: 750; overflow: hidden; }
  .plate { flex: 1; }
  button { justify-content: center; text-align: center; font: 600 14px var(--mono, monospace); min-height: 44px; padding: 0 14px; border: 0; border-radius: 0; color: #eef0fa; background: #262938; cursor: pointer; }
  button[aria-pressed="true"], .turn.on, button.main { color: #0b0c12; background: var(--c); }
  .turn { flex: 1; }
  :is(button, .control, .stage):focus-visible { outline: 3px solid #fff; outline-offset: -3px; }
  .answer { flex: 1; display: flex; align-items: center; gap: 10px; margin: 0; padding: 0 12px; font-size: 14px; background: #1a1c28; color: #eef0fa; min-width: 0; }
  .answer svg { width: 22px; flex-shrink: 0; fill: none; stroke: var(--c); stroke-width: 2.5; }
  .answer.glow svg { fill: var(--c); }
  .answer.glow { background: #34384e; }
  .answer.sent span { opacity: 0.7; }
  .answer.heard span::before { content: "✓ "; }
  .answer.no { background: #5a1320; }
  .answer.no span::before { content: "× "; }
  .answer span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  meter { width: 70px; }
  .control { flex: 1; position: relative; overflow: hidden; background: #171925; color: #eef0fa; touch-action: none; cursor: pointer; }
  .line .control, .bare .control { background: none; }
  .line .control { border: 2px solid var(--c); }
  .control.held { background: #232739; }
  .control i { position: absolute; width: auto; height: auto; background: none; border-radius: 0; pointer-events: none; }
  .control .h { left: 0; right: 0; height: 1px; background: color-mix(in srgb, var(--c) 45%, transparent); }
  .control .v { top: 0; bottom: 0; width: 1px; background: color-mix(in srgb, var(--c) 45%, transparent); }
  .control .rest { width: 14px; height: 14px; margin: -7px; border: 1px solid #7d819b; border-radius: 50%; }
  .control .thumb { width: var(--wide); height: 54px; translate: -50% -50%; border: 3px solid var(--c); border-radius: 27px; }
  .control.held .thumb { background: var(--c); }
  .control .full { left: 0; top: 0; bottom: 0; background: color-mix(in srgb, var(--c) 55%, #171925); border-right: 6px solid var(--c); }
  .button .name { position: absolute; inset: 0; display: grid; place-items: center; font-size: 28px; }
  .control.button { border: 3px solid var(--c); }
  .control.button.held { background: var(--c); color: #0b0c12; }
  .name { position: absolute; left: 14px; top: 12px; font: 750 20px var(--display, system-ui); pointer-events: none; }
  small { position: absolute; left: 14px; bottom: 12px; right: 14px; font-size: 14px; color: #c5c8da; pointer-events: none; }
  .button.held small { color: #0b0c12; }
  .map { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
  .room { flex: 1; min-height: 0; container-type: size; display: grid; place-items: center; }
  .stage { display: block; width: min(100cqw, 100cqh * var(--r, 99)); max-width: 100%; max-height: 100%; background: #0c0e17; outline: 1px solid #3a3e54; touch-action: none; cursor: crosshair; }
  .stage.held { outline: 2px solid var(--c); }
  .stage path, .stage ellipse { fill: none; stroke-width: 2; }
  .stage .wall { stroke-width: 4; }
  .stage .field { stroke-dasharray: 3 5; opacity: 0.5; }
  .stage .plant { stroke: #7bdc8f; }
  .stage .mine { stroke-width: 5; }
  .stage .dot { stroke: none; }
  .stage .wave { stroke: #fff; opacity: 0.6; }
  .stage .ink { stroke: var(--c); stroke-width: 5; stroke-linecap: round; }
  .stage .tip { stroke: var(--c); stroke-width: 3; }
  .stage .tip.held { fill: color-mix(in srgb, var(--c) 35%, transparent); }
  .tools { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 14px; }
  .tools button { display: flex; align-items: center; gap: 8px; }
  .tools button i { width: var(--d); height: var(--d); border-radius: 50%; background: currentColor; }
  .tools span { flex: 1 1 140px; color: #c5c8da; }
  .left .tools { flex-direction: row-reverse; }
  .float { position: absolute; right: 12px; top: 12px; max-width: 70%; }
  .left .float { right: auto; left: 12px; }
  .float span { flex: none; max-width: 100%; }
  .paused :is(.control, .map) { opacity: 0.4; }
  .small button { min-height: 30px; font-size: 12px; padding: 0 8px; }
  .small .tools, .small small { font-size: 12px; }
  .small .name { font-size: 15px; }
  @media (prefers-reduced-motion: no-preference) { .answer.glow svg { scale: 1.25; } .answer svg { transition: scale 0.15s; } }
</style>
