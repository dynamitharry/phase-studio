<script lang="ts">
  let {
    label,
    value,
    min = 0,
    max = 1,
    step = 0.01,
    change,
    display,
    reset,
  }: {
    label: string;
    value: number;
    min?: number;
    max?: number;
    step?: number;
    change: (n: number) => void;
    display?: string;
    reset?: () => void;
  } = $props();
  let origin = 0,
    start = 0;
  let pct = $derived(Math.max(0, Math.min(1, (value - min) / (max - min))));
  function drag(e: PointerEvent) {
    if (!(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId))
      return;
    const n =
      start + ((origin - e.clientY) * (max - min)) / (e.shiftKey ? 600 : 125);
    change(
      Math.min(max, Math.max(min, min + Math.round((n - min) / step) * step)),
    );
  }
</script>

<div class="dial">
  <span>{label}</span>
  <div class="ring" style:--rot={pct * 270 + "deg"}>
    <input
      type="range"
      aria-label={label}
      {min}
      {max}
      {step}
      {value}
      oninput={(e) => change(+e.currentTarget.value)}
      onpointerdown={(e) => {
        e.preventDefault();
        origin = e.clientY;
        start = value;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.focus();
      }}
      onpointermove={drag}
      ondblclick={() => reset?.()}
    />
  </div>
  <button title="Reset" disabled={!reset} onclick={() => reset?.()}>
    {display ?? Number(value.toFixed(3))}
  </button>
</div>

<style>
  .dial {
    display: grid;
    justify-items: center;
    gap: 7px;
    min-width: 0;
    font: 13px var(--ui);
    color: var(--soft);
  }
  span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .ring {
    /* Tailwind has a class of the same name. */
    box-shadow: none;
    position: relative;
    width: clamp(46px, 5.2vw, 82px);
    aspect-ratio: 1;
    border-radius: 50%;
    background: conic-gradient(
      from 225deg,
      var(--accent) var(--rot),
      var(--rail) var(--rot) 270deg,
      transparent 270deg
    );
  }
  .ring:before {
    content: "";
    position: absolute;
    inset: 7px;
    border-radius: 50%;
    background: linear-gradient(var(--lift), var(--panel));
    box-shadow:
      0 0 0 3px var(--surface),
      inset 0 1px 0 color-mix(in srgb, var(--ink) 12%, transparent),
      0 5px 12px #0008;
  }
  .ring:after {
    content: "";
    position: absolute;
    inset: 17% 48.5% 58%;
    background: var(--accent);
    border-radius: 4px;
    transform-origin: 50% 132%;
    transform: rotate(calc(var(--rot) - 135deg));
    pointer-events: none;
  }
  .ring:focus-within {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .ring input[type="range"] {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: ns-resize;
    touch-action: none;
  }
  button {
    color: var(--accent);
    font: 12px var(--mono);
    padding: 3px 6px;
  }
  button:disabled {
    opacity: 1;
  }
</style>
