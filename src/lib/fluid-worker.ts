import { createSolver } from "./fluid-solver";

type Solver = ReturnType<typeof createSolver>;
export type Frame = {
  width: number;
  height: number;
  dt: number;
  jets: Parameters<Solver["splat"]>[];
};
let surface: OffscreenCanvas;
let solver: Solver;
self.onmessage = ({ data }: MessageEvent<Frame>) => {
  try {
    const { width, height, dt, jets } = data;
    if (!surface) {
      surface = new OffscreenCanvas(width, height);
      solver = createSolver(surface);
      surface.addEventListener("webglcontextlost", () =>
        self.postMessage(null),
      );
    } else if (surface.width !== width || surface.height !== height) {
      surface.width = width;
      surface.height = height;
      solver.resize();
    }
    for (const jet of jets) solver.splat(...jet);
    solver.advance(dt);
    const bitmap = surface.transferToImageBitmap();
    self.postMessage(bitmap, { transfer: [bitmap] });
  } catch {
    self.postMessage(null);
  }
};
