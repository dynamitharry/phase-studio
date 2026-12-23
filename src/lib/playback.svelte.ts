import { ctx, repl } from "./engine";
export const clock = $state({ status: "Stopped", seconds: 0, cycle: 0 });
let origin = 0;
/** Audible position right now, finer than the clock's own updates. */
export function cycleNow() {
  if (clock.status !== "Playing") return clock.cycle;
  const s = repl.scheduler;
  return Math.max(
    0,
    s.lastBegin + (ctx.currentTime - s.lastTick - s.latency) * s.cps,
  );
}
export function tick() {
  if (clock.status !== "Playing") return;
  clock.seconds = Math.max(0, ctx.currentTime - origin);
  clock.cycle = cycleNow();
}
export async function play() {
  await ctx.resume();
  if (clock.status === "Stopped") {
    await repl.start();
    origin = repl.scheduler.checkpoint.seconds + repl.scheduler.latency;
  }
  clock.status = "Playing";
}
export async function pause() {
  await ctx.suspend();
  tick();
  clock.status = "Paused";
}
export function stop() {
  repl.stop();
  Object.assign(clock, { status: "Stopped", seconds: 0, cycle: 0 });
}
