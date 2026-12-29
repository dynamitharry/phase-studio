<script lang="ts">
  // The last bars and the next one. What has been played is filled in, what is foreseen is
  // only an outline, and what did not happen has a cross. Tap anything to ask why.
  import { onMount } from "svelte";
  import type { Machine } from "./machine";
  import type { Missed, Note } from "./engine";
  import type { Bench } from "./bench";

  let { m, bench, picked, why, hues }: { m: Machine; bench: Bench; picked?: { note?: Note; missed?: Missed }; why: (w: { note?: Note; missed?: Missed; t: number }) => void; hues: string[] } = $props();
  const BEFORE = 3, AFTER = 1;
  let canvas = $state<HTMLCanvasElement>(), w = $state(600), h = $state(70);
  const outs = $derived(m.outs.filter((o) => o.kind !== "level"));
  let list: { note?: Note; missed?: Missed; x: number; y: number; w: number; h: number }[] = [];
  function draw() {
    const c = canvas?.getContext("2d");
    if (!c || !canvas) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) ((canvas.width = Math.round(w * dpr)), (canvas.height = Math.round(h * dpr)));
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const css = getComputedStyle(canvas), line = css.getPropertyValue("--line"), dim = css.getPropertyValue("--sub"), ink = css.getPropertyValue("--ink"), warn = css.getPropertyValue("--warn"), accent = css.getPropertyValue("--accent"),
      t = bench.t, left = 74, wide = (w - left - 8) / (BEFORE + AFTER), x = (at: number) => left + (at - t + BEFORE) * wide, p = bench.shown;
    c.font = `10.5px ${css.fontFamily}`;
    for (let bar = Math.ceil(t - BEFORE); bar <= t + AFTER; bar++) if (bar >= 0) {
      c.fillStyle = line; c.fillRect(Math.round(x(bar)), 0, 1, h);
      c.fillStyle = dim; c.fillText(String(bar + 1), x(bar) + 4, 11);
    }
    const from = Math.max(0, t - BEFORE), to = t + AFTER, row = (h - 26) / Math.max(1, outs.length), next: typeof list = [];
    c.save(); c.beginPath(); c.rect(left, 0, w - left, h); c.clip();
    for (const [i, o] of outs.entries()) {
      const notes = p.notes(o.id, from, to), all = notes.map((n) => n.pitch ?? 60), low = Math.min(...all), span = Math.max(5, Math.max(...all) - low), top = 15 + i * row, tall = Math.max(3, Math.min(6, row / 3));
      for (const n of notes) {
        const y = o.kind === "hits" ? top + row / 2 - tall : top + (row - tall - 2) * (1 - ((n.pitch ?? 60) - low) / span), long = o.kind === "hits" ? Math.max(3, tall) : Math.max(4, n.long * wide - 1), nx = x(n.q), on = !!picked?.note && picked.note.q === n.q && picked.note.out === n.out && picked.note.pitch === n.pitch;
        c.globalAlpha = o.off || bench.quiet.has(o.id) ? 0.25 : 0.4 + 0.6 * n.force;
        if (n.q > t) { c.strokeStyle = hues[m.outs.indexOf(o) % hues.length]; c.globalAlpha *= 0.8; c.strokeRect(nx + 0.5, y + 0.5, long - 1, (o.kind === "hits" ? tall * 2 : tall) - 1); }
        else { c.fillStyle = hues[m.outs.indexOf(o) % hues.length]; c.fillRect(nx, y, long, o.kind === "hits" ? tall * 2 : tall); }
        c.globalAlpha = 1;
        if (on) { c.strokeStyle = ink; c.strokeRect(nx - 2, y - 2, long + 4, (o.kind === "hits" ? tall * 2 : tall) + 4); }
        next.push({ note: n, x: nx, y, w: long, h: tall });
      }
    }
    // What was about to happen, and did not.
    const run = p.run(t);
    for (let i = run.missed.length - 1; i >= 0 && run.missed[i].t > from; i--) {
      const k = run.missed[i], kx = x(k.t), y = h - 6;
      if (k.t > t) continue;
      c.strokeStyle = picked?.missed === k ? ink : warn; c.globalAlpha = 0.8; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(kx - 2.5, y - 2.5); c.lineTo(kx + 2.5, y + 2.5); c.moveTo(kx + 2.5, y - 2.5); c.lineTo(kx - 2.5, y + 2.5); c.stroke();
      c.globalAlpha = 1; c.lineWidth = 1;
      next.push({ missed: k, x: kx - 3, y: y - 3, w: 6, h: 6 });
    }
    c.fillStyle = accent; c.fillRect(Math.round(x(t)), 0, 1.5, h);
    c.restore();
    for (const [i, o] of outs.entries()) { c.fillStyle = hues[m.outs.indexOf(o) % hues.length]; c.globalAlpha = o.off ? 0.4 : 1; const text = o.name.length > 9 ? o.name.slice(0, 8) + "…" : o.name; if (row >= 11) c.fillText(text, 6, 15 + i * row + row / 2 + 4); c.globalAlpha = 1; }
    list = next;
  }
  function tap(e: MouseEvent) {
    const b = canvas!.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    let best: (typeof list)[number] | undefined, far = 26;
    for (const k of list) { const d = Math.hypot(Math.max(k.x - x, 0, x - k.x - k.w), Math.max(k.y - y, 0, y - k.y - k.h) * 0.8); if (d < far) ((far = d), (best = k)); }
    if (best) why({ note: best.note, missed: best.missed, t: best.note?.r ?? best.missed!.t });
  }
  onMount(() => {
    let frame = 0, n = 0;
    const loop = () => { frame = requestAnimationFrame(loop); if (n++ % 2 === 0) draw(); };
    loop();
    return () => cancelAnimationFrame(frame);
  });
</script>

<div class="strip" bind:clientWidth={w} bind:clientHeight={h}>
  <canvas bind:this={canvas} style:width={w + "px"} style:height={h + "px"} onclick={tap} aria-label="What was played, and what is coming. The same is listed under Why."></canvas>
</div>

<style>
  .strip { position: relative; flex: 1; min-width: 0; height: 100%; overflow: hidden; }
  canvas { display: block; font-family: var(--ui); cursor: pointer; touch-action: none; }
</style>
