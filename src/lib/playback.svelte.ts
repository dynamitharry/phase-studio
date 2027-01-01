import { ctx, repl, tuned } from "./engine";
import { restart } from "./motionlab/runtime";
export const clock = $state({ status: "Stopped", seconds: 0, cycle: 0 });
let origin = 0;
/** Audible position right now, finer than the clock's own updates. */
export function cycleNow() {
  return clock.status === "Playing" ? Math.max(0, cycleDue()) : clock.cycle;
}
/** The same while it plays, but below zero in the short time between Play and the first sound. */
export function cycleDue() {
  const s = repl.scheduler;
  return s.lastBegin + (ctx.currentTime - s.lastTick - s.latency) * s.cps;
}
export function tick() {
  if (clock.status !== "Playing") return;
  clock.seconds = Math.max(0, ctx.currentTime - origin);
  clock.cycle = cycleNow();
}
export async function play() {
  await ctx.resume();
  await tuned();
  if (clock.status === "Stopped") {
    await repl.start();
    origin = repl.scheduler.checkpoint.seconds + repl.scheduler.latency;
  }
  clock.status = "Playing";
}
let pausing = false;
export async function pause() {
  pausing = true;
  try {
    await ctx.suspend();
    tick();
    clock.status = "Paused";
  } finally {
    pausing = false;
  }
}
/** Safari puts the sound to sleep behind a dialog or another app. */
export function wake() {
  if (!document.hidden && !pausing && clock.status === "Playing" && ctx.state !== "running")
    ctx.resume().catch(() => {});
}
export function stop() {
  repl.stop();
  restart();
  Object.assign(clock, { status: "Stopped", seconds: 0, cycle: 0 });
}
