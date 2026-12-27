// Something in a package, tried before any of it is taken in.
import { atHand } from "../library";
import type { FileKind } from "./kinds";
import { known, needsOf } from "./needs";
import type { Coming, Opened } from "./package";
import { bytesOf } from "./stock.svelte";
import { parcelOf } from "./tryout";
export function tryPacked(inside: Opened, c: Coming) {
  const name = c.file ? c.file.slice(c.file.indexOf("/") + 1) : c.name,
    here = known(),
    there = (k: string) => inside.files.filter((f) => f.kind === k && f.data).map((f) => f.name),
    needs = needsOf(c.kind, c.data, name, { ...here, sounds: [...here.sounds, ...there("sound")], pictures: [...here.pictures, ...there("picture")], films: [...here.films, ...there("film")], models: [...here.models, ...there("model")] });
  const file = async (k: FileKind, n: string) => {
    const f = inside.files.find((f) => f.kind === k && f.name === n);
    return f ? (f.data ? { type: f.type ?? "", data: f.data } : undefined) : bytesOf(k, n);
  };
  return parcelOf(c.kind, c.data, name, needs, file, { by: c.by }, async (path) => inside.recordings[path] ?? (await atHand(path)));
}
