import { cleanedMachine, type Machine } from "./machine";
const said = new WeakMap<Machine, string>();
/** A machine as the word that stands for it in code. Single quotes, since Strudel reads the others as patterns.
 * It is written the way a file is read, so that a machine that was kept and opened again is the same code. */
export function quoted(m: Machine): string {
  let s = said.get(m);
  if (!s) said.set(m, (s = "'" + JSON.stringify(cleanedMachine(m)).replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/[\u2028\u2029]/g, " ") + "'"));
  return s;
}
