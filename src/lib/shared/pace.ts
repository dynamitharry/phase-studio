// The tempo that the one who leads has made of the song's own. It is only in the clock: the song
// is saved as it was written, also when its code is read again in the middle of it.
import { paceOf } from "./conduct";
import { people } from "./crowd";

let reading = 0, bent = false;
/** While the code is read the clock says what the song says, and nobody else may move it. */
export async function unpaced<T>(f: () => Promise<T>): Promise<T> { reading++; try { return await f(); } finally { reading--; } }
export const pace = () => { let v = 1; for (const l of people.led.values()) if (l.steer.reach === "tempo") v *= paceOf(l.v) / paceOf(l.steer.home); return Math.max(0.4, Math.min(2, v)); };
/** Called often. It leaves the clock alone for as long as nobody leads. */
export function keepPace(bpm: number, scheduler: { cps: number }, set: (cps: number) => void) {
  if (reading) return;
  const by = pace(), led = Math.abs(by - 1) > 1e-3;
  if (!led && !bent) return;
  bent = led;
  const cps = (bpm / 240) * (led ? by : 1);
  if (Math.abs(scheduler.cps - cps) > 1e-5) set(cps);
}
