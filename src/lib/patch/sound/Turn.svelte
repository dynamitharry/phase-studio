<script lang="ts">
  // One value of an instrument: where it stands, how far it can be moved by what
  // is connected, and where it is at this moment. Drag, use the arrows, or type.
  import { placeOf, valueAt, type Dest } from "./voice";

  let { d, value, range, now, many = 0, mark = "", hue = "var(--accent)", driven = "", begin, change, end, onpick }: {
    d: Dest;
    value: number;
    range?: [number, number];
    /** Where it is right now, between 0 and 1, if something moves it. */
    now?: number;
    many?: number;
    /** While a connection is made: whether it fits here. */
    mark?: "" | "fits" | "dull" | "over";
    hue?: string;
    driven?: string;
    begin: () => void;
    change: (v: number) => void;
    end: () => void;
    onpick?: () => void;
  } = $props();
  let typing = $state(false),
    held = false,
    moved = false,
    from = 0,
    x = 0;
  const at = $derived(placeOf(d, value)),
    show = $derived(d.show ?? String);
  const put = (u: number) => {
    const v = valueAt(d, u);
    change(+(d.log ? +v.toPrecision(3) : Math.round(v / d.step) * d.step).toFixed(4));
  };
  /** "1.2 k", "340 ms" and "50%" mean what they say. */
  function done(text: string) {
    typing = false;
    const t = text.trim().toLowerCase().replace(",", "."),
      n = parseFloat(t);
    if (!Number.isFinite(n)) return;
    const v = /\d\s*k/.test(t) ? n * 1000 : /ms/.test(t) ? n / 1000 : t.includes("%") ? n / 100 : n;
    begin();
    change(+Math.max(d.min, Math.min(d.max, v)).toFixed(4));
    end();
  }
</script>

<div class={["turn", mark]} data-dest={d.key} style:--hue={hue}>
  <span title={d.full ?? d.label}>{d.label}</span>
  {#if typing}
    <!-- svelte-ignore a11y_autofocus -->
    <input
      autofocus
      aria-label={d.full ?? d.label}
      value={show(value)}
      onfocus={(e) => e.currentTarget.select()}
      onblur={(e) => typing && done(e.currentTarget.value)}
      onkeydown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") done(e.currentTarget.value);
        else if (e.key === "Escape") typing = false;
      }}
    />
  {:else}
    <div
      class="track"
      role="slider"
      tabindex="0"
      aria-label={d.full ?? d.label}
      aria-valuemin={d.min}
      aria-valuemax={d.max}
      aria-valuenow={value}
      aria-valuetext={show(value)}
      title={driven ? `Moved by ${driven}. Drag to change where it starts` : "Drag, or tap to type"}
      onpointerdown={(e) => {
        if (e.button || mark) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        (held = true), (moved = false), (from = at), (x = e.clientX);
        begin();
      }}
      onpointermove={(e) => {
        if (!held) return;
        const by = e.clientX - x;
        if (Math.abs(by) > 3) moved = true;
        if (moved) put(from + by / (e.shiftKey ? 1200 : e.currentTarget.clientWidth || 160));
      }}
      onpointerup={() => {
        if (held) end();
        if (held && !moved) typing = true;
        held = false;
      }}
      onpointercancel={() => (held && end(), (held = false))}
      onkeydown={(e) => {
        const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
        if (e.key === "Enter") return void (e.preventDefault(), (typing = true));
        if (!by) return;
        e.preventDefault();
        e.stopPropagation();
        begin();
        put(at + by * (e.shiftKey ? 0.1 : 0.01));
        end();
      }}
    >
      {#if range}<i class="range" style:left={range[0] * 100 + "%"} style:width={(range[1] - range[0]) * 100 + "%"}></i>{/if}
      <i class="base" style:left={at * 100 + "%"}></i>
      {#if now !== undefined && range}<i class="now" style:left={now * 100 + "%"}></i>{/if}
      <b>{show(value)}</b>
    </div>
  {/if}
  {#if many}<button class="tie" aria-label={`What moves ${d.full ?? d.label}`} title="See what moves it" onclick={onpick}>{many}</button>{/if}
</div>

<style>
  .turn { position: relative; display: flex; align-items: center; gap: 8px; min-height: 28px; padding: 2px 0; }
  span { width: 68px; flex-shrink: 0; color: var(--sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .track, input { position: relative; flex: 1; min-width: 0; height: 23px; font: 11.5px/23px var(--mono); color: var(--ink); background: #ffffff0d; outline: none; }
  .track { cursor: ew-resize; touch-action: pan-y; }
  .track:hover { box-shadow: inset 0 0 0 1px var(--edge); }
  .track:focus-visible { box-shadow: inset 0 0 0 1px var(--ink); }
  input { width: 0; padding: 0 6px; text-align: right; background: var(--bg); border: 0; box-shadow: inset 0 0 0 1px var(--ink); user-select: text; -webkit-user-select: text; }
  /* The number lies over the marks, and can be read wherever they stand. */
  b { position: absolute; z-index: 1; top: 3px; bottom: 3px; right: 3px; display: flex; align-items: center; padding: 0 3px; font-weight: 400; pointer-events: none; background: color-mix(in srgb, var(--panel) 82%, transparent); }
  i { position: absolute; top: 0; width: auto; height: 100%; border-radius: 0; pointer-events: none; }
  .range { background: color-mix(in srgb, var(--hue) 26%, transparent); }
  .base { width: 2px; margin-left: -1px; background: var(--ink); }
  .now { width: 3px; margin-left: -1.5px; background: var(--hue); }
  .tie { min-width: 22px; height: 22px; padding: 0; justify-content: center; font: 11px var(--mono); color: var(--hue); border: 1px solid color-mix(in srgb, var(--hue) 50%, transparent); border-radius: 50%; }
  .tie:hover { color: var(--bg); background: var(--hue); }
  .fits .track, .over .track { cursor: copy; box-shadow: inset 0 0 0 1px var(--hue); }
  .over .track { background: color-mix(in srgb, var(--hue) 40%, transparent); }
  .dull { opacity: 0.3; }
  @media (pointer: coarse) {
    .turn { min-height: 36px; }
    .track, input { height: 31px; line-height: 31px; }
    .tie { min-width: 30px; height: 30px; }
  }
</style>
