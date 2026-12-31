<script lang="ts">
  // A machine in small, a moment after it began. It is drawn once, by what draws the surface.
  import { Eye, roomOf } from "./eye";
  import { resting } from "./face";
  import type { Machine } from "./machine";
  import { fitted, paint, type Ink } from "./paint";

  let { m, ink, w = 200, h = 104 }: { m: Machine; ink: Ink; w?: number; h?: number } = $props();
  function draw(canvas: HTMLCanvasElement) {
    const c = canvas.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
    if (!c) return;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    c.scale(dpr, dpr);
    if (!m.parts.length) return;
    // The next picture, so that a shelf full of them opens at once.
    const frame = requestAnimationFrame(() => {
      const p = resting(m), t = p.ready(1.3) ? 1.3 : 0;
      paint(c, fitted(roomOf(m), w, h, 10, 60), m, new Eye().look(p, t), ink, { small: true, quiet: true });
    });
    return () => cancelAnimationFrame(frame);
  }
</script>

<canvas {@attach draw} style:aspect-ratio={w / h} aria-hidden="true"></canvas>

<style>
  canvas { position: static; display: block; width: 100%; height: auto; background: var(--bg); pointer-events: none; }
</style>
