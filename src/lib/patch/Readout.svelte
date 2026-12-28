<script lang="ts">
  import { shown, type Param } from "./modules";
  let {
    param,
    value,
    moved,
    turned = false,
    pinned = false,
    tight = false,
    bare = false,
    begin,
    change,
    end,
    reset,
    cancel = end,
    look,
    looking = false,
    looked = false,
  }: {
    param: Param;
    value: any;
    /** A cable has taken over this value. */
    moved: boolean;
    /** The sections move it, around the value shown. */
    turned?: boolean;
    /** Mutate leaves it alone. */
    pinned?: boolean;
    /** Little room, so long names stand closer. */
    tight?: boolean;
    /** The name is written somewhere else. */
    bare?: boolean;
    begin: () => void;
    change: (v: any) => void;
    end: () => void;
    reset: () => void;
    /** The gesture was broken off. Everything is as it was before it. */
    cancel?: () => void;
    /** Somebody wants to know about this value, and not to change it. */
    /** Asked for by name it opens the Inspector. A tap only says what is looked at. */
    look?: (open?: boolean) => void;
    /** The Inspector is open, so a tap asks and does not turn. */
    looking?: boolean;
    /** It is the one that the Inspector shows. */
    looked?: boolean;
  } = $props();
  const name = $derived(param.full ?? param.label);
  const list = $derived(param.options);
  const index = $derived(list ? list.indexOf(value) : 0);
  let from = 0,
    origin = 0,
    last = 0,
    dragged = false;
  let held = $state("");
  let long: ReturnType<typeof setTimeout>;
  /** A second finger, a call or a long press ends it. Nothing that was turned is left. */
  function drop() {
    clearTimeout(long);
    window.removeEventListener("phase-pinch", drop);
    if (!held) return;
    held = "";
    cancel();
  }
  // Work in 0 to 1, so a frequency feels as even as a percentage.
  const place = (v: number) =>
    param.log
      ? Math.log(v / param.min!) / Math.log(param.max! / param.min!)
      : (v - param.min!) / (param.max! - param.min!);
  function put(u: number) {
    if (list) return change(list[Math.max(0, Math.min(list.length - 1, Math.round(u)))]);
    const t = Math.max(0, Math.min(1, u)),
      raw = param.log ? param.min! * (param.max! / param.min!) ** t : param.min! + t * (param.max! - param.min!);
    change(+(param.min! + Math.round((raw - param.min!) / param.step!) * param.step!).toFixed(4));
  }
  function nudge(by: number, coarse: boolean) {
    begin();
    if (list) put(index + by);
    else if (param.log) put(place(value) + by * (coarse ? 0.1 : 0.02));
    else change(Math.max(param.min!, Math.min(param.max!, +(value + by * param.step! * (coarse ? 10 : 1)).toFixed(4))));
    end();
  }
</script>

<div
  class={["readout", { looked, moved, turned, pinned, bare, tight: tight && param.label.length > 7 }]}
  role="slider"
  tabindex="0"
  aria-label={name}
  aria-valuemin={list ? 0 : param.min}
  aria-valuemax={list ? list.length - 1 : param.max}
  aria-valuenow={list ? index : value}
  aria-valuetext={shown(param, value)}
  data-key={param.key}
  title={looking ? name + " · press to see what moves it, drag to turn" : moved ? name + " · moved by a cable" : turned ? name + " · changes with the sections" : name + (list ? " · press for the next, or drag" : " · drag, or double-click to reset")}
  onpointerdown={(e) => {
    if (e.button) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    held = e.pointerType;
    dragged = false;
    origin = e.clientX - e.clientY;
    from = list ? index : place(value);
    begin();
    window.addEventListener("phase-pinch", drop);
    if (look)
      long = setTimeout(() => {
        if (dragged || !held) return;
        drop();
        look(true);
      }, 520);
  }}
  oncontextmenu={(e) => {
    if (!look) return;
    e.preventDefault();
    e.stopPropagation();
    if (!held) look(true);
  }}
  onpointermove={(e) => {
    if (!held) return;
    const d = e.clientX - e.clientY - origin;
    if (Math.abs(d) > 4) (dragged = true), clearTimeout(long);
    if (dragged) put(from + d / (list ? 20 : e.shiftKey ? 900 : 180));
  }}
  onpointerup={() => {
    clearTimeout(long);
    window.removeEventListener("phase-pinch", drop);
    if (!held) return;
    const tapped = !dragged;
    if (held && !dragged && list && !looking) change(list[(index + 1) % list.length]);
    // A finger does not always give a double click.
    if (held === "touch" && !dragged && !list) {
      if (performance.now() - last < 350) reset();
      last = performance.now();
    }
    held = "";
    end();
    if (tapped && (looking || !list)) look?.();
  }}
  onpointercancel={drop}
  ondblclick={(e) => {
    e.stopPropagation();
    if (!list) reset();
  }}
  onkeydown={(e) => {
    if (look && e.key.toLowerCase() === "i" && !e.metaKey && !e.ctrlKey) return e.preventDefault(), e.stopPropagation(), look(true);
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    nudge(by, e.shiftKey);
  }}
>
  <small>{param.label}</small>
  <b>{moved ? "∿" : shown(param, value)}</b>
  {#if held && held !== "mouse"}<output>{shown(param, value)}</output>{/if}
  {#if !list && !moved}<i style:width={place(value) * 100 + "%"}></i>{/if}
</div>

<style>
  .readout {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    height: 100%;
    padding: 6px 1px 0;
    text-align: center;
    cursor: ew-resize;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    border-left: 1px solid var(--line);
    outline: none;
  }
  .readout:first-child {
    border-left: 0;
  }
  .readout:hover,
  .readout:focus-visible {
    background: color-mix(in srgb, var(--hue) 9%, transparent);
  }
  .looked {
    background: color-mix(in srgb, var(--hue) 18%, transparent);
    box-shadow: inset 0 0 0 2px var(--ink);
  }
  .readout:focus-visible {
    box-shadow: inset 0 0 0 2px var(--ink);
  }
  small {
    display: block;
    font: 10px/14px var(--ui);
    color: var(--sub);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  b {
    display: block;
    margin-top: 2px;
    font: 12px/1.3 var(--mono);
    color: var(--ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tight small {
    letter-spacing: -0.065em;
  }
  .bare {
    height: 30px;
    padding: 0 10px;
    border-left: 0;
    background: var(--lift);
    text-align: left;
  }
  .bare small {
    display: none;
  }
  .bare b {
    margin: 0;
    line-height: 28px;
  }
  /* Above the finger, where it can be read. */
  output {
    position: absolute;
    left: 50%;
    bottom: calc(100% + 18px);
    transform: translateX(-50%);
    z-index: 6;
    padding: 9px 14px;
    background: var(--ink);
    color: var(--bg);
    font: 500 20px/1 var(--mono);
    white-space: nowrap;
    pointer-events: none;
  }
  .turned i {
    background: repeating-linear-gradient(90deg, var(--hue) 0 4px, transparent 4px 7px);
  }
  .turned b {
    color: var(--hue);
  }
  .pinned small::before {
    content: "";
    display: inline-block;
    width: 5px;
    height: 5px;
    margin-right: 3px;
    vertical-align: 1px;
    background: var(--ink);
  }
  .moved b {
    color: #2fe0b5;
  }
  i {
    position: absolute;
    left: 0;
    bottom: 0;
    height: 3px;
    border-radius: 0;
    background: var(--hue);
  }
</style>
