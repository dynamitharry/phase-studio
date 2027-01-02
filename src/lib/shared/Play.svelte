<script lang="ts">
  // The world as an instrument. Fingers land on it where they land on the picture, and what is
  // beside it is for the other hand. It is as large as the picture, and not a bit larger.
  import { Bookmark, BookmarkPlus, Pin, PinOff, X } from "lucide-svelte";
  import { onMount } from "svelte";
  import { people, type Act, type Move } from "./crowd";
  import { WIDE, shapes, type Card } from "./card";
  import { blankCase, part } from "../portable/case";
  import { inPlane } from "./role";
  import { LIVES, TUNES, charged, thrown, touches, type Grip, type Tool } from "./gesture";
  import type { Hands, Way } from "./hands.svelte";
  import Surface from "./Surface.svelte";
  let { hands, box, left, playing, ready, wake, tell, names, rail = $bindable(0) }: {
    hands: Hands; /** Where the picture is, in the place that this fills. */ box: [x: number, y: number, w: number, h: number]; /** The controls are to the left, and the right hand is on the world. */ left: boolean; playing: boolean;
    /** The world is moving, so that something can be sent into it. */ ready: () => boolean; /** The first touch also begins the song. It answers whether it did. */ wake: () => boolean; tell: (text: string) => void; names: boolean; /** How much of the height the tools take. */ rail?: number;
  } = $props();
  type Mark = { n: number; x: number; y: number; at: number; colour: string; mark: keyof typeof shapes; says: string; no?: boolean };
  /** A tablet lets a page sound when a finger is lifted, and not when it lands. */
  let waking = false;
  let pad: SVGSVGElement, grips = $state.raw<(Grip & { at: [number, number]; charge: number; aim?: [number, number]; colour: string })[]>([]), marks = $state.raw<Mark[]>([]), cursor = $state<[number, number]>([0.5, 0.5]), keyed = $state(false), n = 0;
  const knows = $derived(hands.knows), touched = $derived(knows.has(hands.tool)), begun = $derived(knows.size > 0);
  const now = $derived(hands.way(hands.now)), does = $derived(now ? hint(now) : "");
  /** A hand's tiny sentence, from what the control does and never from what it is called. */
  function hint(w: Way): string {
    const c = w.control;
    return c.does === "draw" ? "Drag to draw" : c.does === "plant" ? "Press, and hold to let it grow" : c.does === "launch" ? "Flick to send it off" : c.does === "push" ? "Hold, and let go for a wave" : c.kind === "duo" ? "Two fingers: move, spread, turn" : c.kind === "button" ? "Press" : c.kind === "slider" ? "Slide across" : c.kind === "tilt" ? "Drag the way it should lean" : "Touch and slide";
  }
  const colour = (role: string) => people.players.get("host-" + role)?.colour ?? people.roles.get(role)?.role.colour ?? "#ffffff";
  function leave(x: number, y: number, says: string, role: string, no = false, by?: string) {
    const r = people.roles.get(role)?.role;
    // One word in one place: the newest is the one to read.
    marks = [...marks.slice(-11).filter((m) => Math.abs(m.x - x) > 0.11 || Math.abs(m.y - y) > 0.05), { n: ++n, x, y, at: performance.now(), colour: (by && people.players.get(by)?.colour) || colour(role), mark: r?.mark ?? "circle", says, no }];
  }
  /** Why nothing would come of it, in words, and what to do instead. */
  function shut(w: Way): string {
    const other = hands.ways.find((k) => k.role !== w.role && k.free > 0 && k.leads && !k.paused)?.card.name;
    return w.paused ? `${w.card.name} is paused. Let it go on under Room.` : w.muted ? `${w.card.name} is muted. Let it be heard under Room.` : !w.leads ? `${w.name} leads nowhere yet. Connect it in Patch.` : !w.mine && w.free < 1 ? `${w.card.name} is full.${other ? ` Try ${other}.` : ""}` : "";
  }
  function does_(tool: Tool, a: Act, at: [number, number], again = 0) {
    const p = hands.seat(tool.role);
    if (!p) return;
    const r = people.act(p.id, a);
    // The song was begun by this very touch, and the world is there in a moment.
    if (!r.ok && !ready() && again < 30 && (a.do === "push" || a.do === "launch")) return void setTimeout(() => does_(tool, a, at, again + 1), 80);
    if (a.do === "up" || (r.ok && !r.says)) return;
    leave(...at, r.says, tool.role, !r.ok);
  }
  const fingers = touches({
    move: (tool: Tool, m: Move) => { const p = hands.seat(tool.role); if (p) people.move(p.id, m); },
    act: (tool, a, at) => does_(tool, a, at),
    choice: (tool) => hands.choice(tool.key),
  });
  /** Let go of everything: another view, another window, or the device was turned. */
  export function letGo() { fingers.letGo(performance.now()); hands.hold(""); }
  const place = (e: PointerEvent): [number, number] => { const b = pad.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, 1 - (e.clientY - b.top) / b.height]; };
  function down(e: PointerEvent) {
    const w = now;
    if (e.button || !w) return;
    e.preventDefault(), pad.focus({ preventScroll: true }), (keyed = false);
    const [x, y] = place(e), no = shut(w);
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    if (no) return leave(x, y, no, w.role, true), tell(no);
    if (!playing && (e.pointerType === "touch" ? (waking = true, false) : !wake())) { leave(x, y, "The song stands still. Press Start", w.role, true); }
    if (!hands.seat(w.role)) return leave(x, y, shut(w) || `${w.card.name} is full.`, w.role, true);
    try { pad.setPointerCapture(e.pointerId); } catch {}
    // The tool that is held has been used now. What the other hand was doing before is not that.
    if (hands.held) used = true;
    knows.add(w.key), fingers.down(e.pointerId, w, x, y, performance.now(), e.pressure && e.pointerType !== "mouse" ? e.pressure : 0.6);
  }
  const slide = (e: PointerEvent) => { for (const k of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) fingers.move(e.pointerId, ...place(k), performance.now()); };
  const up = (e: PointerEvent, cut = false) => { if (waking && !cut) { waking = false; if (!playing && !wake()) tell("The song stands still. Press Start to hear it."); } fingers.up(e.pointerId, performance.now(), cut); hands.spare(busy); };
  const busy = (role: string) => fingers.grips().some((g) => g.tool.role === role);
  /** Without a finger: the arrows move a mark over the world, and Space does what a finger would. */
  function key(e: KeyboardEvent) {
    const by = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, number[]>)[e.key], w = now, t = performance.now();
    if (by) { e.preventDefault(), e.stopPropagation(); const step = e.shiftKey ? 0.1 : 0.025; (keyed = true), (cursor = [Math.max(0, Math.min(1, cursor[0] + by[0] * step)), Math.max(0, Math.min(1, cursor[1] + by[1] * step))]); fingers.move(-1, ...cursor, t); }
    else if ((e.key === " " || e.key === "Enter") && w) {
      e.preventDefault(), e.stopPropagation();
      if (e.repeat) return;
      const no = shut(w);
      if (no) return tell(no);
      if (!playing) wake();
      if (hands.seat(w.role)) knows.add(w.key), (keyed = true), fingers.down(-1, w, ...cursor, t, 0.6);
    }
  }
  function keyUp(e: KeyboardEvent) { if (e.key === " " || e.key === "Enter") { e.preventDefault(), fingers.up(-1, performance.now()); hands.spare(busy); } }

  // --- which one -----------------------------------------------------------------------------------
  let pressed = 0, used = false;
  function grab(e: PointerEvent, w: Way) { if (e.button) return; (e.currentTarget as Element).setPointerCapture(e.pointerId); (pressed = performance.now()), (used = false), hands.hold(w.key); }
  /** A tap chooses it. Held, it is only for what the other hand does meanwhile. */
  function drop(w: Way, cut = false) { if (hands.held !== w.key) return; const long = performance.now() - pressed > 350; hands.hold(""); if (!cut && !(used || long)) hands.choose(w.key); hands.spare(busy); }
  /** One control on a little telephone of its own. */
  const alone = new Map<string, { of: Card; card: Card }>();
  function single(w: Way): Card {
    const had = alone.get(w.key);
    if (had && JSON.stringify(had.of.controls) === JSON.stringify(w.card.controls) && had.of.colour === w.card.colour) return had.card;
    const c = w.control.kind === "tilt" ? { ...w.control, says: hint(w) } : w.control, map = c.kind === "map", high = map ? 250 : c.kind === "slider" ? 110 : 220, card = { ...w.card, controls: [c], look: blankCase({ ...w.card.look, w: 300, h: high, pages: [{ id: "a", name: "1" }], parts: [part("sense", { id: "one", x: 0, y: 0, w: 300, h: high, label: w.name, sense: c.id, colour: w.card.colour })] }) };
    alone.set(w.key, { of: w.card, card });
    return card;
  }
  let acks = $state.raw<Record<string, { n: number; ok: boolean; says: string }>>({});

  onMount(() => {
    let going = true, seen = people.traces.at(-1)?.n ?? 0;
    const paint = () => {
      if (!going) return;
      requestAnimationFrame(paint);
      const t = performance.now(), list = fingers.grips();
      hands.look();
      if (list.length || grips.length) grips = list.map((g) => { const f = g.fingers[0], kind = g.tool.control; return { ...g, at: fingers.at(g), charge: kind.does === "push" ? charged(t - f.began) : 0, aim: kind.does === "launch" ? thrown(f, t) : undefined, colour: colour(g.tool.role) }; });
      // What others do leaves a mark as well, so that everybody sees whose it was.
      const fresh = people.traces.filter((k) => k.n > seen);
      if (fresh.length) { seen = fresh.at(-1)!.n; for (const k of fresh) { const p = people.players.get(k.by); if (!p || hands.isMine(k.by) || k.refused || !["drew", "planted", "sent something off", "sent a wave"].includes(k.what.split(": ").at(-1)!)) continue; const s = people.roles.get(p.role)?.role.senses.find((q) => q.kind === "map"); leave(...inPlane(s?.plane, ...k.where), names ? `${p.name || k.role}` : "", p.role, false, p.id); } }
      if (marks.length && t - marks[0].at > 1500) marks = marks.filter((m) => t - m.at < 1500);
    };
    requestAnimationFrame(paint);
    const lit = people.whenLit((who, what) => { if (!hands.isMine(who)) return; const role = who.slice(5), g = grips.find((k) => k.tool.role === role), last = marks.findLast((m) => m.colour === colour(role)); leave(...(g?.at ?? (last ? [last.x, last.y] : [0.5, 0.5]) as [number, number]), what.says, role); });
    const hide = () => letGo(), no = (e: Event) => e.preventDefault(), seenAgain = () => document.hidden && letGo();
    window.addEventListener("blur", hide), window.addEventListener("orientationchange", hide), document.addEventListener("fullscreenchange", hide), document.addEventListener("visibilitychange", seenAgain), document.addEventListener("gesturestart", no);
    return () => { going = false; letGo(), lit(); window.removeEventListener("blur", hide), window.removeEventListener("orientationchange", hide), document.removeEventListener("fullscreenchange", hide), document.removeEventListener("visibilitychange", seenAgain), document.removeEventListener("gesturestart", no); };
  });
  const line = (g: Grip) => { let d = ""; for (let i = 0; i < g.points.length; i += 2) { const [x, y] = inPlane(g.tool.control.plane, g.points[i], g.points[i + 1]); d += `${i ? "L" : "M"}${x * 1000} ${(1 - y) * 1000}`; } return d; };
  const region = $derived(now?.control.kind === "map" && now.control.plane && now.control.plane !== "all" ? now.control.plane : "");
</script>

<svg class="world" bind:this={pad} style:left={box[0] + "px"} style:top={box[1] + "px"} style:width={box[2] + "px"} style:height={box[3] + "px"} style:--c={now ? colour(now.role) : "#fff"} viewBox="0 0 1000 1000" preserveAspectRatio="none" role="application" tabindex="0" aria-label={now ? `The world. ${now.name}: ${does}. Arrows move, Space does it` : "The world"}
  onpointerdown={down} onpointermove={slide} onpointerup={(e) => up(e)} onpointercancel={(e) => up(e, true)} onlostpointercapture={(e) => up(e, true)} onkeydown={key} onkeyup={keyUp} onblur={() => fingers.up(-1, performance.now(), true)} oncontextmenu={(e) => e.preventDefault()}>
  {#if region}<rect class="reach" x={region === "right" ? 500 : 0} y={region === "bottom" ? 500 : 0} width={region === "left" || region === "right" ? 500 : 1000} height={region === "top" || region === "bottom" ? 500 : 1000} />{/if}
  {#each grips as g (g.tool.key)}
    {const [x, y] = $derived(g.at)}
    <g style:--c={g.colour}>
      {#if g.tool.control.does === "draw"}<path class="ink" d={line(g)} />{/if}
      {#if g.aim}<path class="ink" d={`M${x * 1000} ${(1 - y) * 1000}l${g.aim[0] * 90} ${-g.aim[1] * 90 * WIDE}`} />{/if}
      {#if g.tool.control.kind !== "map"}<path class="thin" d={`M${g.tool.control.mid[0] * 1000} ${(1 - g.tool.control.mid[1]) * 1000}L${x * 1000} ${(1 - y) * 1000}`} />{/if}
      {#if g.fingers.length > 1}<path class="thin" d={`M${g.fingers[0].x * 1000} ${(1 - g.fingers[0].y) * 1000}L${g.fingers[1].x * 1000} ${(1 - g.fingers[1].y) * 1000}`} />{/if}
      <ellipse class="tip" cx={x * 1000} cy={(1 - y) * 1000} rx={g.charge ? 14 + 110 * g.charge : 22} ry={(g.charge ? 14 + 110 * g.charge : 22) * WIDE} />
    </g>
  {/each}
  {#if keyed}<path class="thin" d={`M${cursor[0] * 1000 - 18} ${(1 - cursor[1]) * 1000}h36M${cursor[0] * 1000} ${(1 - cursor[1]) * 1000 - 18 * WIDE}v${36 * WIDE}`} />{/if}
</svg>
<div class="marks" style:left={box[0] + "px"} style:top={box[1] + "px"} style:width={box[2] + "px"} style:height={box[3] + "px"} aria-live="polite">
  {#each marks as m (m.n)}<p class={{ no: m.no, far: m.x > 0.75 }} style:--c={m.colour} style:left={m.x * 100 + "%"} style:top={(1 - m.y) * 100 + "%"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={shapes[m.mark]} /></svg>{#if m.says}<span>{m.says}</span>{/if}</p>{/each}
  {#if now && !touched && !grips.length}<div class={["first", { again: begun }]} style:--c={colour(now.role)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={shapes[now.card.mark]} /></svg><b>{now.name}</b><span>{does}</span>{#if !playing}<small>The first touch starts the music</small>{/if}<i class={now.control.does ?? now.control.kind}></i></div>{/if}
</div>

{#if hands.pins.length}
  <div class={["pins", { left }]} aria-label="For the other hand">
    {#each hands.pins as k (k)}{const w = $derived(hands.way(k))}
      {#if w}{const p = $derived(hands.had(w.role))}{#if p}
        <section style:--c={p.colour} aria-label={w.name + ", for the other hand"}><header><b>{w.name}</b><button aria-label={`Put ${w.name} away`} onclick={() => (hands.pin(k), hands.spare(busy))}><X /></button></header>
          <div class="one" style:height={w.control.kind === "map" ? "190px" : w.control.kind === "slider" ? "84px" : "150px"}><Surface card={single(w)} colour={p.colour} seat={p.seat} paused={w.paused} muted={w.muted} move={p.move} act={(a) => { if (!playing) wake(); const r = people.act(p.id, a); if (a.do !== "up" && a.do !== "down" && r.says) leave(a.x ?? 0.5, a.y ?? 0.5, r.says, w.role, !r.ok); acks = { ...acks, [k]: { n: ++n, ok: r.ok, says: r.says } }; return n; }} ack={acks[k]} lit={p.lit} scene={p.scene} sky={p.sky} real small /></div></section>
      {/if}{/if}
    {/each}
  </div>
{/if}

<div class={["rail", { left }]} bind:offsetHeight={rail} role="toolbar" aria-label="What your hand does">
  {#each hands.ways as w (w.key)}{const no = $derived(shut(w))}
    <div class={["tool", { on: hands.now === w.key, mine: w.mine, no: !!no }]} style:--c={colour(w.role)}>
      <button class="take" aria-pressed={hands.tool === w.key} aria-label={`${w.name}: ${no || hint(w)}`} title={no || w.card.says + ". Hold it to use it once with the other hand"} onpointerdown={(e) => grab(e, w)} onpointerup={() => drop(w)} onpointercancel={() => drop(w, true)} onclick={(e) => { if (!e.detail) hands.choose(w.key), hands.spare(busy); }} oncontextmenu={(e) => e.preventDefault()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={shapes[w.card.mark]} /></svg><b>{w.name}</b><small>{w.paused ? "paused" : w.muted ? "muted" : !w.leads ? "not connected" : !w.mine && w.free < 1 ? "full" : w.control.does ? { draw: "draw", plant: "plant", launch: "launch", push: "wave", touch: "touch" }[w.control.does] : w.control.kind === "duo" ? "two fingers" : w.control.kind}</small></button>
      <button class="pin" aria-pressed={hands.pins.includes(w.key)} aria-label={`${w.name} beside the world`} title="Beside the world, for the other hand" onclick={() => { const no = hands.pin(w.key); if (no) tell(no); hands.spare(busy); }}>{#if hands.pins.includes(w.key)}<PinOff />{:else}<Pin />{/if}</button>
    </div>
  {:else}<p>There is no Player in this patch yet. Add one in Patch, and connect “everything” to a Motion Lab.</p>{/each}
  {#if now}
    {const c = $derived(now.control)}{const k = $derived(hands.choice(now.key))}
    {#if (c.picks?.length ?? 0) > 1 || c.does === "launch"}<div class="picks what" role="group" aria-label={`What ${now.name} makes`} style:--c={colour(now.role)}>
      {#if (c.picks?.length ?? 0) > 1}{#each c.picks ?? [] as q, i (q.id)}<button aria-pressed={k.pick === i} onclick={() => (k.pick = i)}>{q.name}</button>{/each}{/if}
      {#if c.does === "launch"}<button onclick={() => (k.life = (k.life + 1) % LIVES.length)} aria-label={`Stays ${["a short while", "a while", "long"][k.life]}`}>{["Short", "Longer", "Long"][k.life]}</button><button onclick={() => (k.tune = (k.tune + 1) % TUNES.length)}>Tone {k.tune + 1}</button>{/if}
    </div>{/if}
  {/if}
  <div class="picks sets" role="group" aria-label="Your combinations">{#each hands.sets as s (s.name)}<button onclick={() => { const no = hands.recall(s); hands.spare(busy); if (no) tell(no); }}><Bookmark />{s.name}</button><button class="bare" aria-label={`Forget ${s.name}`} onclick={() => hands.forget(s)}><X /></button>{/each}{#if hands.pins.length}<button onclick={() => tell(`${hands.remember()} is kept on this device.`)} title="Keep this tool and what is beside the world, on this device"><BookmarkPlus />Keep hands</button>{/if}</div>
</div>

<style>
  .world { position: absolute; touch-action: none; cursor: crosshair; outline: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .world:focus-visible { outline: 2px solid var(--c); outline-offset: -2px; }
  .world * { vector-effect: non-scaling-stroke; pointer-events: none; }
  .ink { fill: none; stroke: var(--c); stroke-width: 6; stroke-linecap: round; stroke-linejoin: round; }
  .thin { fill: none; stroke: var(--c); stroke-width: 2; stroke-dasharray: 4 6; }
  .tip { fill: color-mix(in srgb, var(--c) 30%, transparent); stroke: var(--c); stroke-width: 3; }
  .reach { fill: color-mix(in srgb, var(--c) 7%, transparent); stroke: var(--c); stroke-width: 1; stroke-dasharray: 3 7; }
  .marks { position: absolute; pointer-events: none; overflow: hidden; }
  .marks p { position: absolute; margin: 0; display: flex; align-items: center; gap: 6px; translate: -13px -13px; color: var(--c); font: 700 15px var(--display); text-shadow: 0 0 6px #000, 0 0 2px #000; white-space: nowrap; animation: rise 1.5s ease-out both; }
  .marks p.far { flex-direction: row-reverse; translate: calc(-100% + 13px) -13px; }
  .marks p svg, .first svg { width: 26px; fill: none; stroke: var(--c); stroke-width: 2.5; }
  .marks p.no { color: #ffd0d6; white-space: normal; max-width: 300px; }
  .first { position: absolute; left: 50%; top: 50%; translate: -50% -50%; padding: 18px 28px 22px; background: #06070bd9; display: flex; flex-direction: column; align-items: center; gap: 4px; color: #eef0fa; text-align: center; text-shadow: 0 0 10px #000, 0 0 3px #000; }
  .first.again { top: 14px; translate: -50% 0; flex-direction: row; align-items: center; gap: 12px; padding: 8px 16px; }
  .first.again b { font-size: 18px; }
  .first.again span { font-size: 15px; }
  .first.again i { display: none; }
  .first b { font: 800 clamp(22px, 3.4vw, 44px)/1 var(--display); color: var(--c); }
  .first span { font-size: clamp(15px, 1.6vw, 21px); }
  .first small { color: #c5c8da; font-size: 14px; }
  .first i { display: block; width: 22px; height: 22px; background: none; margin-top: 14px; border: 3px solid var(--c); border-radius: 50%; animation: drag 2.2s ease-in-out infinite; }
  .first i:is(.push, .plant, .button) { animation-name: swell; }
  .tool:not(.on):not(.mine) .pin { display: none; }
  .rail { position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; min-height: calc(66px + env(safe-area-inset-bottom)); display: flex; align-items: center; gap: 6px; padding: 0 12px env(safe-area-inset-bottom); overflow-x: auto; background: #12141d; touch-action: pan-x; }
  .rail.left { flex-direction: row-reverse; }
  .tool { display: flex; flex-shrink: 0; background: #1d2030; border-bottom: 3px solid transparent; }
  .tool.mine { border-color: var(--c); }
  .tool.on { background: var(--c); color: #0b0c12; }
  .tool.no:not(.on) { opacity: 0.55; }
  button { min-height: 44px; display: inline-flex; align-items: center; gap: 7px; padding: 0 10px; border: 0; border-radius: 0; background: none; color: inherit; font: 600 13px var(--ui); cursor: pointer; white-space: nowrap; }
  button:focus-visible { outline: 3px solid #fff; outline-offset: -3px; }
  .take { display: grid; grid-template-columns: 22px auto; column-gap: 8px; row-gap: 0; align-content: center; text-align: left; touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .take svg { width: 22px; grid-row: 1 / 3; fill: var(--c); }
  .on .take svg { fill: #0b0c12; }
  .take small { font-weight: 500; color: #b9bccd; }
  .on .take small { color: inherit; }
  .pin { width: 44px; justify-content: center; padding: 0; }
  .picks { display: flex; flex-shrink: 0; gap: 2px; margin-left: 6px; background: #1d2030; }
  .picks button[aria-pressed="true"] { background: var(--c); color: #0b0c12; }
  .sets { margin-left: auto; }
  .sets:not(:has(button)) { display: none; }
  .bare { padding: 0; width: 34px; justify-content: center; }
  .rail :global(svg.lucide), .pins :global(svg.lucide) { width: 16px; height: 16px; flex-shrink: 0; }
  .pins { position: absolute; right: 12px; bottom: calc(var(--rail) + 12px); width: min(260px, 38vw); display: flex; flex-direction: column; gap: 8px; max-height: calc(100% - var(--rail) - 24px); overflow: hidden; }
  .pins.left { right: auto; left: 12px; }
  .pins section { background: #0b0c12e6; border-top: 3px solid var(--c); }
  .pins header { display: flex; align-items: center; justify-content: space-between; padding-left: 12px; color: var(--c); }
  .pins header button { width: 44px; padding: 0; justify-content: center; color: #eef0fa; }
  .one { position: relative; }
  /* Held upright there is room below the picture, so nothing lies outside where nobody looks for it. */
  @media (max-width: 900px) and (orientation: portrait) {
    .rail { flex-wrap: wrap; overflow: visible; padding-top: 8px; padding-bottom: calc(8px + env(safe-area-inset-bottom)); }
    .what { position: absolute; right: 12px; bottom: calc(100% + 8px); max-width: calc(100% - 24px); overflow-x: auto; }
    .left .what { right: auto; left: 12px; }
    .pins { bottom: calc(var(--rail) + 62px); max-height: calc(100% - var(--rail) - 74px); }
  }
  @media (max-width: 700px) and (orientation: portrait) {
    .tool { flex: 1 1 calc(33.3% - 4px); min-width: 0; }
    .take { flex: 1; min-width: 0; padding: 0 8px; column-gap: 7px; grid-template-columns: 20px minmax(0, 1fr); font-size: 12px; }
    .take :is(b, small) { overflow: hidden; text-overflow: ellipsis; }
    .take svg { width: 20px; }
    .pin:not([aria-pressed="true"]) { display: none !important; }
  }
  @keyframes rise { 0% { opacity: 0; scale: 1.5; } 12% { opacity: 1; scale: 1; } 70% { opacity: 1; } 100% { opacity: 0; } }
  @keyframes drag { 0% { transform: translateX(-60px); opacity: 0; } 20% { opacity: 1; } 80% { transform: translateX(60px); opacity: 1; } 100% { transform: translateX(60px); opacity: 0; } }
  @keyframes swell { 0% { transform: scale(0.5); opacity: 0; } 30% { opacity: 1; } 100% { transform: scale(2.2); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .marks p { animation: none; } .first i { animation: none; } }
</style>
