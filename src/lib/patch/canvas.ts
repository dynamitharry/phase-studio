/** A canvas made ready to draw on, as sharp as `scale` says. */
export function surface(el: HTMLCanvasElement, w: number, h: number, scale: number) {
  const a = Math.round(w * scale),
    b = Math.round(h * scale);
  if (el.width !== a || el.height !== b) [el.width, el.height] = [a, b];
  const c = el.getContext("2d")!;
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.clearRect(0, 0, w, h);
  return c;
}
