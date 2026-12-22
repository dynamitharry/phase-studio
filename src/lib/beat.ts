// Linear bass energy avoids clipping loud kicks at the display FFT's dB ceiling.
export function bassDetector() {
  let last = -1,
    lastHit = -Infinity,
    floor = 0,
    previous = 0;
  return (bins: Float32Array, hzPerBin: number, time: number) => {
    if (time <= last) return 0;
    let power = 0;
    for (let i = 1; i < bins.length && i * hzPerBin <= 155; i++) {
      if (i * hzPerBin >= 28) power += 10 ** (bins[i] / 10);
    }
    const bass = Math.sqrt(power);
    const elapsed = last < 0 ? 0.03 : time - last;
    last = time;
    const rise = bass - previous;
    previous = bass;
    const threshold = Math.max(0.0025, floor * 0.22);
    const onset =
      rise > threshold && bass > floor * 1.22 && time - lastHit > 0.16;
    floor += (bass - floor) * (1 - Math.exp(-elapsed / 0.28));
    if (!onset) return 0;
    lastHit = time;
    return Math.min(1, Math.sqrt(rise) * 3.5);
  };
}
