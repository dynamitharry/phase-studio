<script lang="ts">
  // The front of an instrument as somebody drew it. Here it is only looks and numbers; what a
  // knob or a key does is known where the song is.
  import type { Change } from "$lib/together/score";
  import type { Front, FrontPart, Yours } from "$lib/together/wire";
  let { front, yours, stands, set, note, write, data, now, beat, rec }: { front: Front; yours: Yours; stands: number[]; set: (i: number, v: number) => void; note: (id: string, note: number, force: number) => void; write: (source: string, c: Change[]) => void; data: (id: string) => Record<string, any> | undefined; now: (source: string, row: number) => number; beat: number; /** Begin to write down what is played, or stop. */ rec?: () => void } = $props();
  let page = $state(""), close = $state(false), wide = $state(390), tall = $state(600), hold = $state(false), octave = $state(0), latched = $state<Record<string, boolean>>({}), held = $state.raw<Record<number, string>>({});
  const at = $derived(front.pages.some((p) => p.id === page) ? page : front.pages[0].id),
    fit = $derived(Math.min(wide / front.w, tall / front.h)),
    /** Close enough for a thumb. What does not fit then is scrolled to. */
    scale = $derived(close ? Math.max(fit, Math.min(1.3, tall / front.h)) : fit),
    parts = $derived(front.parts.filter((k) => !k.page || k.page === at));
  const valueOf = (k: FrontPart, axis: "x" | "y" = "y") => { const d = k.dests?.find((d) => d.axis === axis) ?? k.dests?.[0]; if (!d) return k.home ?? 0.5; const v = stands[d.knob] ?? 0; return d.till === d.from ? 0 : Math.max(0, Math.min(1, (v - d.from) / (d.till - d.from))); };
  const turn = (k: FrontPart, u: number) => { if (yours.may.sound) for (const d of k.dests ?? []) set(d.knob, d.from + (d.till - d.from) * u); };
  let grip: { id: number; k: FrontPart; u: number; y: number } | undefined;
  function down(e: PointerEvent, k: FrontPart) {
    if (e.button) return;
    e.preventDefault(), e.stopPropagation();
    const el = e.currentTarget as HTMLElement, b = el.getBoundingClientRect();
    if (k.type === "pads" || k.type === "keys") return void press(e, k);
    try { el.setPointerCapture(e.pointerId); } catch {}
    if (k.type === "knob" || k.type === "fader") {
      grip = { id: e.pointerId, k, u: valueOf(k), y: k.type === "fader" && k.w > k.h ? -e.clientX : e.clientY };
      if (k.type === "fader") grip.u = Math.max(0, Math.min(1, k.w > k.h ? (e.clientX - b.left) / b.width : 1 - (e.clientY - b.top) / b.height)), turn(k, grip.u);
    } else if (k.type === "switch") { const n = (k.stops ?? 2) - 1, v = Math.round(valueOf(k) * n); turn(k, ((v + 1) % (n + 1)) / n); }
    else if (k.type === "button") {
      if (k.act?.startsWith("page/")) page = k.act.slice(5);
      else if (k.act === "hold") { hold = !hold; if (!hold) silence(); }
      else if (k.act === "up" || k.act === "down") octave = Math.max(-3, Math.min(3, octave + (k.act === "up" ? 1 : -1)));
      else if (k.act === "write") rec?.();
      else if (k.act === "silence") silence();
      else if (k.stays) (latched[k.id] = valueOf(k) < 0.5), turn(k, +latched[k.id]);
      else (latched[k.id] = true), turn(k, 1);
    }
  }
  function move(e: PointerEvent, k: FrontPart) {
    if (e.pointerId in held) return press(e, k);
    if (grip?.id !== e.pointerId) return;
    const along = k.type === "fader" ? (k.w > k.h ? k.w : k.h) * scale : 170, y = k.type === "fader" && k.w > k.h ? -e.clientX : e.clientY;
    turn(k, Math.max(0, Math.min(1, grip.u + (grip.y - y) / along)));
  }
  function up(e: PointerEvent, k: FrontPart) {
    if (e.pointerId in held) { if (!hold) let_(e.pointerId); return; }
    if (grip?.id === e.pointerId) { grip = undefined; if (k.home !== undefined && k.type === "fader") turn(k, k.home); }
    if (k.type === "button" && !k.stays && !k.act) (latched[k.id] = false), turn(k, 0);
  }
  const black = [1, 3, 6, 8, 10];
  const keysOf = (k: FrontPart) => { const all = k.notes ?? [], white = all.filter((n) => !black.includes(n % 12)); return all.map((n) => ({ n, dark: black.includes(n % 12), x: white.filter((w) => w < n).length / white.length, w: 1 / white.length })); };
  function press(e: PointerEvent, k: FrontPart) {
    if (!yours.may.play) return;
    const el = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest<HTMLElement>("[data-note]"), was = held[e.pointerId], id = el && `${k.id}/${el.dataset.note}`;
    if (!el || was === id) return;
    if (e.type !== "pointerdown" && was === undefined) return;
    (e.target as Element).releasePointerCapture?.(e.pointerId);
    if (was && !hold) let_(e.pointerId);
    const b = el.getBoundingClientRect(), [n, i] = el.dataset.note!.split("-").map(Number);
    held = { ...held, [e.pointerId]: id! };
    note(String(i) + k.id.slice(0, 8), n + 12 * octave, +(0.5 + 0.5 * Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))).toFixed(2));
    navigator.vibrate?.(6);
  }
  function let_(finger: number) { const id = held[finger]; if (!id) return; const [part, rest] = id.split("/"); note(rest.split("-")[1] + part.slice(0, 8), 0, 0); const { [finger]: _, ...others } = held; held = others; }
  export function silence() { for (const f of Object.keys(held)) let_(+f); }
  const isDown = (k: FrontPart, n: number, i: number) => Object.values(held).includes(`${k.id}/${n}-${i}`);
  function lane(l: { source: string; row: number }) {
    const s = yours.sources.find((v) => v.id === l.source), d = data(l.source);
    if (!s || !d) return;
    const drums = s.type === "drums", many = drums ? 16 : s.type === "steps" ? d.length : 0;
    return { s, d, drums, steps: Array.from({ length: Math.min(64, many) }, (_, i) => (drums ? d.rows[l.row * 16 + i] : d.notes[i] === null ? 0 : d.force[i])) };
  }
  function step(l: { source: string; row: number }, i: number) {
    const k = lane(l);
    if (!k || !yours.may.write || k.s.also.length) return;
    write(l.source, k.drums ? [["rows", l.row * 16 + i, k.steps[i] ? 0 : 1]] : k.d.notes[i] === null ? [["notes", i, k.d.notes.slice(0, i).findLast((v: any) => v !== null) ?? 0], ["force", i, 0.9]] : [["notes", i, null]]);
  }
</script>

<div class="tools"><button class={{ on: close }} onclick={() => (close = !close)}>{close ? "All of it" : "Closer"}</button>{#if front.pages.length > 1}{#each front.pages as p (p.id)}<button class={{ on: p.id === at }} onclick={() => (page = p.id)}>{p.name}</button>{/each}{/if}</div>
<div class="front" bind:clientWidth={wide} bind:clientHeight={tall}>
  <div style:width={`${front.w * scale}px`} style:height={`${front.h * scale}px`} style:margin="auto">
    <div class="case" role="group" aria-label="The front of the instrument" style:width={`${front.w}px`} style:height={`${front.h}px`} style:transform={`scale(${scale})`} style:background={front.shell} style:color={front.print} style:border-radius={`${Math.min(front.round, 60)}px`}>
      {#each parts as k (k.id)}
        {const u = $derived(valueOf(k))}
        <div class={["part", k.type]} style:left={`${k.x}px`} style:top={`${k.y}px`} style:width={`${k.w}px`} style:height={`${k.h}px`} style:font-size={`${k.size}px`} style:rotate={k.turned ? `${k.turned}deg` : undefined} style:--c={k.colour ?? (k.type === "plate" ? "#0002" : k.type === "label" ? front.print : front.key)} style:--light={front.light}>
          {#if k.type === "knob"}<button class="dial" aria-label={k.label || "Knob"} disabled={!k.dests} onpointerdown={(e) => down(e, k)} onpointermove={(e) => move(e, k)} onpointerup={(e) => up(e, k)} onpointercancel={(e) => up(e, k)} style:width={`${Math.min(k.w, k.h - (k.at === "below" ? k.size * 1.5 : 0))}px`} style:rotate={`${-135 + 270 * u}deg`}></button>
          {:else if k.type === "fader"}<button class="slot" aria-label={k.label || "Fader"} disabled={!k.dests} onpointerdown={(e) => down(e, k)} onpointermove={(e) => move(e, k)} onpointerup={(e) => up(e, k)} onpointercancel={(e) => up(e, k)}><i style={k.w > k.h ? `left:${u * 88}%;width:12%;height:100%` : `bottom:${u * 88}%;height:12%;width:100%`}></i></button>
          {:else if k.type === "switch"}<button class="slot" aria-label={k.label || "Switch"} disabled={!k.dests} onpointerdown={(e) => down(e, k)} onpointerup={(e) => up(e, k)}><i style={`bottom:${u * 50}%;height:50%;width:100%`}></i></button>
          {:else if k.type === "button"}<button class={["push", { on: latched[k.id] || (k.stays && u > 0.5) || (k.act === "hold" && hold) || (k.act === "write" && !!yours.rec) || k.act === "page/" + at }]} disabled={!k.dests && !k.act} onpointerdown={(e) => down(e, k)} onpointerup={(e) => up(e, k)} onpointercancel={(e) => up(e, k)}>{k.at === "in" ? k.label : ""}</button>
          {:else if k.type === "pads"}<div class="set" role="group" aria-label={k.label || "Pads"} style:grid-template-columns={`repeat(${k.cols ?? 4}, 1fr)`} onpointerdown={(e) => down(e, k)} onpointermove={(e) => move(e, k)} onpointerup={(e) => up(e, k)} onpointercancel={(e) => up(e, k)}>{#each k.notes ?? [] as n, i (i)}<button class={{ on: isDown(k, n, i) }} data-note={`${n}-${i}`} aria-label={"Pad " + (i + 1)}></button>{/each}</div>
          {:else if k.type === "keys"}<div class="piano" role="group" aria-label={k.label || "Keys"} onpointerdown={(e) => down(e, k)} onpointermove={(e) => move(e, k)} onpointerup={(e) => up(e, k)} onpointercancel={(e) => up(e, k)}>{#each keysOf(k) as q, i (q.n)}<button class={{ dark: q.dark, on: isDown(k, q.n, i) }} data-note={`${q.n}-${i}`} aria-label={"Key " + q.n} style:left={`${(q.x - (q.dark ? q.w * 0.3 : 0)) * 100}%`} style:width={`${q.w * (q.dark ? 0.6 : 1) * 100}%`}></button>{/each}</div>
          {:else if k.type === "sequencer"}<div class="seq">{#each k.lanes ?? [] as l, r (r)}{const it = $derived(lane(l))}{#if it}<div style:grid-template-columns={`repeat(${Math.min(k.cols ?? 16, it.steps.length)}, 1fr)`}>{#each it.steps as v, i (i)}<button class={{ on: v > 0, now: Math.floor(now(l.source, l.row)) === i }} aria-label={`Step ${i + 1}`} aria-pressed={v > 0} style:opacity={v > 0 ? 0.5 + v / 2 : 1} onclick={() => step(l, i)}></button>{/each}</div>{/if}{/each}</div>
          {:else if k.type === "display"}<div class="glass" style:background={k.colour ?? front.glass} style:color={front.ink}>{yours.where.split(" plays")[0] || yours.on}<span>{#each [0, 1, 2, 3] as b (b)}<i class={{ on: b === beat }}></i>{/each}</span></div>
          {:else if k.type === "label"}<span class="word" style:color="var(--c)">{k.label}</span>{/if}
          {#if k.label && ["above", "below"].includes(k.at)}<small style={k.at === "above" ? "bottom:100%" : "top:auto;bottom:0"}>{k.label}</small>{/if}
        </div>
      {/each}
    </div>
  </div>
</div>
