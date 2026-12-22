export function createSolver(canvas: HTMLCanvasElement): {
  splat(
    x: number,
    y: number,
    dx: number,
    dy: number,
    color: { r: number; g: number; b: number },
  ): void;
  resize(): void;
  advance(dt: number, beat: number): void;
  dispose(): void;
};
