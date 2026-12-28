// Something from the patch or the panel, on its way into the library. The name of one
// that is there means that one, and the button says so before it is pressed.
import { askName, askSure } from "../question.svelte";
import { uid } from "../patch/graph";
import { kindOf, nameIn, renamedItem, type Made } from "./kinds";
import { freeName, keep, restoreStock, say, stock } from "./stock.svelte";
import type { KeptSound } from "../takes/resample";

export async function keepFrom(kind: Made, data: any, name: string, shot = ""): Promise<string | undefined> {
  await restoreStock();
  const there = (n: string) => stock.items.find((i) => i.kind === kind && i.name === n.trim()),
    first = nameIn(kind, data) || name,
    to = await askName(`Keep ${kindOf(kind).title.toLowerCase()} in the library`, first.slice(0, 40), {
      yes: "Keep",
      says: (n) => (there(n) ? `Update ${n.trim()}` : undefined),
      other: (n) => (there(n) ? { label: "Save as copy", name: freeName(kind, n.trim()) } : undefined),
    });
  if (!to) return;
  try {
    let next = renamedItem(kind, data, to.slice(0, 40)) as any;
    if (kind === "portable") {
      const old = there(to);
      if (old) next.id = old.id;
      else if (stock.items.some((i) => i.key === "portable/" + next.id) || String(next.id).startsWith("phase-")) next.id = "p" + uid();
    }
    await keep(kind, next, shot ? { shot } : {});
    return next.name;
  } catch (e) {
    await askSure("It could not be kept", e instanceof Error ? e.message : String(e), "OK", false);
  }
}

/** A sound that was cut out of a take, as an instrument beside the others. What has the same name stays. */
export async function keepRecorded(k: KeptSound) {
  try {
    await restoreStock();
    const { take, tracks, bars } = k.from,
      about = `${tracks.join(", ")} in ${take}, bars ${bars.join(" to ")}`.slice(0, 1000);
    await say("sound/" + k.name, { about });
    await keep("instrument", renamedItem("instrument", k.voice, freeName("instrument", k.title)), { about });
  } catch {
    // It is still among the recordings, and in the patch.
  }
}
