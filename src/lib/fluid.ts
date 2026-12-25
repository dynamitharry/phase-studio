import {art} from "./artPalette";
import type { Frame } from "./fluid-worker";
import { bassDetector } from "./beat";
import { lowSpectrum } from "./audio";
import { createSolver } from "./fluid-solver";

export function fluid(canvas: HTMLCanvasElement, failed: () => void) {
  const detect = bassDetector();
  let strike = 0;
  let solver: ReturnType<typeof createSolver> | undefined;
  let previous: Float32Array | undefined;
  let last = -1,
    phase = 0,
    broken = false;
  let point: { x: number; y: number; dx: number; dy: number } | undefined;
  let contact: { x: number; y: number } | undefined;
  const lost = () => {
    broken = true;
    failed();
  };
  // Keep at most one frame in flight. Drop stale requests rather than
  // queuing GPU work behind rapid edits or viewport changes.
  let worker: Worker | undefined;
  let waiting = false,
    painted = false;
  function fallback() {
    worker?.terminate();
    worker = undefined;
    waiting = false;
    if (painted) lost();
    last = -1;
  }
  if (typeof OffscreenCanvas !== "undefined" && typeof Worker !== "undefined") {
    try {
      worker = new Worker(new URL("./fluid-worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onerror = fallback;
      worker.onmessage = ({ data }: MessageEvent<ImageBitmap | null>) => {
        waiting = false;
        if (!data) {
          fallback();
          return;
        }
        if (
          worker &&
          data.width === canvas.width &&
          data.height === canvas.height
        ) {
          const bitmap = canvas.getContext("bitmaprenderer");
          if (bitmap) bitmap.transferFromImageBitmap(data);
          else canvas.getContext("2d")!.drawImage(data, 0, 0);
          painted = true;
        }
        data.close();
      };
    } catch {
      fallback();
    }
  }
  function drag(e: PointerEvent) {
    if (e.type === "pointerdown") canvas.setPointerCapture(e.pointerId);
    else if (!canvas.hasPointerCapture(e.pointerId)) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width,
      y = 1 - (e.clientY - rect.top) / rect.height;
    const cap = (n: number) => Math.max(-500, Math.min(500, n * 5400));
    point = {
      x,
      y,
      dx: contact ? cap(x - contact.x) : 110,
      dy: contact ? cap(y - contact.y) : 145,
    };
    contact = { x, y };
  }
  const end = () => {
    contact = undefined;
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("pointerdown", drag);
  canvas.addEventListener("pointermove", drag);
  canvas.addEventListener("lostpointercapture", end);
  return {
    draw(frame: Float32Array, time: number, accent: string, boost: boolean) {
      if (waiting || broken || !frame || !canvas.clientHeight) return;
      try {
        const scale = Math.min(
          devicePixelRatio,
          1400 / canvas.clientWidth,
          900 / canvas.clientHeight,
        );
        const width = Math.round(canvas.clientWidth * scale),
          height = Math.round(canvas.clientHeight * scale);
        const resized = canvas.width !== width || canvas.height !== height;
        if (resized) {
          canvas.width = width;
          canvas.height = height;
        }
        const jets: Frame["jets"] = [];
        const splat = (...jet: Frame["jets"][number]) => jets.push(jet);
        const dt = last < 0 ? 0 : Math.min(0.04, Math.max(0, time - last));
        if (!dt && !point && !resized && last >= 0) return;
        last = time;
        const { bins, hzPerBin } = lowSpectrum();
        const hit = detect(bins, hzPerBin, time);
        const rgb = [1, 3, 5].map(
          (i) => (parseInt(accent.slice(i, i + 2), 16) / 255) ** 3,
        );
        // A triad around the palette hue keeps quieter bands distinguishable.
        const [r, g, b] = rgb;
        const hue = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b);
        const colors = art.colors.length?[0,1,2].map(i=>art.colors[i%art.colors.length]).map(hex=>[1,3,5].map(i=>(parseInt(hex.slice(i,i+2),16)/255)**3)):[0, 1.34, -1.34].map((offset) =>
          [0, 1, 2].map(
            (channel) =>
              0.018 +
              0.97 *
                Math.pow(
                  0.5 +
                    0.5 * Math.cos(hue + offset - (channel * 2 * Math.PI) / 3),
                  3,
                ),
          ),
        );
        if (boost && hit > 0) {
          // Move the injection site, leaving the camera and exposure fixed.
          const angle = ++strike * 2.4;
          const cx = 0.5 + 0.28 * Math.cos(angle);
          const cy = 0.5 + 0.24 * Math.sin(angle);
          const strength = 160 + hit * 320;
          const amount = 0.6 + hit * 1.8;
          for (const sign of [-1, 1]) {
            const [red, green, blue] =
              colors[(strike + (sign > 0 ? 1 : 0)) % 3];
            const direction = angle + sign * 1.16;
            const x = Math.cos(direction),
              y = Math.sin(direction);
            splat(
              cx + (0.06 * x * height) / width,
              cy + 0.06 * y,
              x * strength,
              y * strength,
              { r: red * amount, g: green * amount, b: blue * amount },
            );
          }
        }
        if (point) {
          splat(point.x, point.y, point.dx, point.dy, { r, g, b });
          point = undefined;
        }
        if (frame !== previous) {
          const bands = [0, 58, 150, 224];
          for (let k = 0; k < 3; k++) {
            const lo = bands[k],
              hi = bands[k + 1];
            let energy = 0,
              flux = 0;
            for (let i = lo; i < hi; i++) {
              energy += frame[i] ** 2;
              flux += Math.max(0, frame[i] - (previous?.[i] ?? 0));
            }
            energy = Math.sqrt(energy / (hi - lo));
            flux /= hi - lo;
            if (energy < 0.015) continue;
            phase += 0.035 * energy;
            const a = phase * (k % 2 ? -1 : 1) + k * 2.094;
            const force = energy * 68 + flux * 470;
            const paint = energy * 0.12 + flux * 1.7;
            const [red, green, blue] = colors[k];
            splat(
              0.5 + 0.24 * Math.cos(a),
              0.5 + 0.25 * Math.sin(a * 1.37),
              force * Math.sin(a * 2.1),
              force * Math.cos(a * 1.6),
              { r: red * paint, g: green * paint, b: blue * paint },
            );
          }
          previous = frame;
        }
        if (worker) {
          waiting = true;
          worker.postMessage({ width, height, dt, jets } satisfies Frame);
        } else {
          if (!solver) solver = createSolver(canvas);
          else if (resized) solver.resize();
          for (const jet of jets) solver.splat(...jet);
          solver.advance(dt);
        }
      } catch (e) {
        console.warn("Fluid unavailable", e);
        lost();
      }
    },
    destroy() {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("pointerdown", drag);
      canvas.removeEventListener("pointermove", drag);
      canvas.removeEventListener("lostpointercapture", end);
      worker?.terminate();
      solver?.dispose();
    },
  };
}
