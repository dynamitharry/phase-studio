export function createSolver(canvas: HTMLCanvasElement | OffscreenCanvas): {
  splat(
    x: number,
    y: number,
    dx: number,
    dy: number,
    color: { r: number; g: number; b: number },
  ): void;
  resize(): void;
  advance(dt: number): void;
  dispose(): void;
};
