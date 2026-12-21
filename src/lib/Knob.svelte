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
    font: 12px var(--mono);
    color: #c6c5d0;
  }
  span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .ring {
    position: relative;
    width: clamp(46px, 5.2vw, 82px);
    aspect-ratio: 1;
    border-radius: 50%;
    background: conic-gradient(
      from 225deg,
      var(--accent) var(--rot),
      #373842 var(--rot) 270deg,
      transparent 270deg
    );
  }
  .ring:before {
    content: "";
    position: absolute;
    inset: 4px;
    border-radius: 50%;
    background: linear-gradient(#30313a, #191a22);
    box-shadow: 0 2px 6px #0007;
    border: 2px solid #101116;
  }
  .ring:after {
    content: "";
    position: absolute;
    inset: 14% 48% 50%;
    background: var(--accent);
    border-radius: 4px;
    transform-origin: 50% 100%;
    transform: rotate(calc(var(--rot) - 135deg));
    pointer-events: none;
  }
  .ring:focus-within {
    outline: 1px solid #777;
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
    font: 11px var(--mono);
    padding: 3px 6px;
  }
  button:disabled {
    opacity: 1;
  }
</style>
