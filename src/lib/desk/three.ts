import { blank, tidy, type Patch } from "../patch/graph";
import { plugged, portsOf } from "../portable/ports";
import { unpacked } from "../portable/portable";
import { factory } from "../portable/shelf";

/** A drum machine, and a synth that goes through a pedal. */
export function three(): Patch {
  let next = blank();
  const ids = ["Tin Shed", "Glass Eel", "Rust"].map((name) => {
    const made = unpacked(next, factory.map((f) => f.make()).find((it) => it.name === name)!);
    next = made.patch;
    return made.id;
  });
  const [, eel, rust] = ids.map((id) => next.groups!.find((g) => g.id === id)!),
    a = portsOf(next, eel).find((q) => q.io === "out" && q.kind === "sound"),
    b = portsOf(next, rust).find((q) => q.io === "in" && q.kind === "sound");
  return tidy((a && b && plugged(next, a, b)) || next);
}
