import { registerSliders, effects } from "./performance";
import { repl } from "./engine";
import { tracks, settings } from "./tracks";
import { events } from "./events";
import type { Project } from "./projects";
import { unpaced } from "./shared/pace";
export const evaluate = (p: Project, offset = 0) => unpaced(() => read(p, offset));
async function read(p: Project, offset: number) {
  const old = repl.scheduler.pattern,
    cps = repl.scheduler.cps;
  try {
    const dials = await registerSliders(p);
    repl.setCps(p.bpm / 240);
    const base = await repl.evaluate(p.code, false);
    if (!base) throw repl.state.evalError || Error("No pattern");
    for (const t of tracks) t.orbit += offset;
    const pattern = base.withHap((h: any) =>
      h.withValue((v: any) => ({ ...v, ...effects(p, h.context.phaseId, +(h.whole ?? h.part).begin) })),
    );
    events(pattern, 0, 1, repl.scheduler.cps);
    p.bpm = +(240 * repl.scheduler.cps).toFixed(2);
    tracks.forEach((t) => settings(p, t));
    repl.scheduler.pattern = pattern;
    return { pattern, tracks, dials };
  } catch (e) {
    repl.scheduler.pattern = old;
    repl.setCps(cps);
    throw e;
  }
}
