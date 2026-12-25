<script lang="ts">
  // A number to drag, or to tap and type.
  let { label, value, min, max, step = 0.01, begin, change, end, show = (v) => String(+v.toFixed(3)) }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    begin: () => void;
    change: (v: number) => void;
    end: () => void;
    show?: (v: number) => string;
  } = $props();
  let typing = $state(false),
    held = false,
    moved = false,
    from = 0,
    x = 0;
  const put = (v: number) => change(+Math.max(min, Math.min(max, Math.round(v / step) * step)).toFixed(4));
  function done(text: string) {
    typing = false;
    const v = parseFloat(text.replace(",", "."));
    if (Number.isFinite(v)) (begin(), change(Math.max(min, Math.min(max, v))), end());
  }
</script>

{#if typing}
  <!-- svelte-ignore a11y_autofocus -->
  <input
    autofocus
    aria-label={label}
    inputmode="decimal"
    value={+value.toFixed(4)}
    onfocus={(e) => e.currentTarget.select()}
    onpointerdown={(e) => e.stopPropagation()}
    onblur={(e) => typing && done(e.currentTarget.value)}
    onkeydown={(e) => {
      e.stopPropagation();
      if (e.key === "Enter") done(e.currentTarget.value);
      else if (e.key === "Escape") typing = false;
    }}
  />
{:else}
  <div
    class="num"
    role="slider"
    tabindex="0"
    aria-label={label}
    aria-valuemin={min}
    aria-valuemax={max}
    aria-valuenow={value}
    title="Drag, or tap to type"
    style:--at={Math.max(0, Math.min(1, (value - min) / (max - min))) * 100 + "%"}
    onpointerdown={(e) => {
      if (e.button) return;
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      (held = true), (moved = false), (from = value), (x = e.clientX);
      begin();
    }}
    onpointermove={(e) => {
      if (!held) return;
      const d = e.clientX - x;
      if (Math.abs(d) > 3) moved = true;
      if (moved) put(from + (d / (e.shiftKey ? 1200 : 200)) * (max - min));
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
      put(value + by * step * (e.shiftKey ? 10 : 1));
      end();
    }}
  >{show(value)}</div>
{/if}

<style>
  .num, input {
    flex: 1;
    min-width: 0;
    height: 19px;
    padding: 0 6px;
    font: 11.5px/19px var(--mono);
    text-align: right;
    color: var(--ink);
    background: linear-gradient(90deg, color-mix(in srgb, var(--hue, var(--accent)) 34%, transparent) var(--at), #ffffff0d var(--at));
    cursor: ew-resize;
    touch-action: none;
    outline: none;
    white-space: nowrap;
    overflow: hidden;
  }
  input {
    width: 0;
    background: var(--bg);
    box-shadow: inset 0 0 0 1px var(--ink);
    cursor: text;
    user-select: text;
    -webkit-user-select: text;
  }
  .num:hover, .num:focus-visible {
    box-shadow: inset 0 0 0 1px var(--edge);
  }
  .num:focus-visible {
    box-shadow: inset 0 0 0 1px var(--ink);
  }
</style>
