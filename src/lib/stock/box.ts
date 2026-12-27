// What a .phase file may look like from the outside. The studio and Exchange both hold a
// file against this before anything in it is unpacked, so it knows nothing of either.
import { strFromU8, unzipSync } from "fflate";

export const VERSION = 1,
  /** What one may weigh, so that a file cannot fill a device. */
  LIMITS = { file: 300e6, unpacked: 600e6, entries: 3000, text: 40e6, items: 500 };
const safe = /^(phase\.json|items\/\d{1,4}\.json|files\/\d{1,4}\.[a-z0-9]{2,5}|previews\/\d{1,4}\.(png|jpg|webp)|recordings\/\d{1,4}\.[a-z0-9]{2,5})$/;
/** What the first bytes say that a file is. The name of a file says nothing. */
export function looksLike(kind: string, b: Uint8Array): boolean {
  const text = (at: number, s: string) => [...s].every((c, i) => b[at + i] === c.charCodeAt(0));
  if (kind === "picture") return (b[0] === 0x89 && text(1, "PNG")) || (b[0] === 0xff && b[1] === 0xd8) || (text(0, "RIFF") && text(8, "WEBP"));
  if (kind === "model") return text(0, "glTF");
  const box = text(4, "ftyp"),
    webm = b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
  if (kind === "film") return box || webm;
  return box || webm || (text(0, "RIFF") && text(8, "WAVE")) || (text(0, "FORM") && text(8, "AIF")) || text(0, "OggS") || text(0, "fLaC") || text(0, "ID3") || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) || text(0, "caff");
}
/** The list of what is in it, or a word about why it is no package. Only what is asked for is unpacked. */
export function lidOff(bytes: Uint8Array, want: (name: string) => boolean = () => true): { list: any; got: Record<string, Uint8Array<ArrayBuffer>>; names: Set<string> } {
  const names = new Set<string>();
  let total = 0,
    wrong = "";
  const look = (f: { name: string; originalSize: number }) => {
    total += f.originalSize;
    if (!safe.test(f.name)) wrong ||= `It holds something that does not belong in one: ${f.name.slice(0, 60)}.`;
    else if (names.has(f.name)) wrong ||= "Something in it is there twice.";
    else if (f.originalSize < 0 || (/json$/.test(f.name) && f.originalSize > LIMITS.text)) wrong ||= "The text in it is too large.";
    names.add(f.name);
    if (names.size > LIMITS.entries) wrong ||= "There is too much in it.";
    if (total > LIMITS.unpacked) wrong ||= "It would take too much room when it is unpacked.";
    return false;
  };
  let got: Record<string, Uint8Array>;
  try {
    unzipSync(bytes, { filter: look });
    if (!wrong && !names.has("phase.json")) wrong = "It has no list of what is in it.";
    if (wrong) throw undefined;
    got = unzipSync(bytes, { filter: (f) => f.name === "phase.json" || want(f.name) });
  } catch {
    throw Error(wrong || "The file is damaged.");
  }
  let list: any;
  try {
    list = JSON.parse(strFromU8(got["phase.json"]));
  } catch {
    throw Error("The text in it is damaged.");
  }
  if (list?.format !== "phase-package") throw Error("It is not from Phase.");
  if (!Number.isInteger(list.formatVersion) || list.formatVersion < 1) throw Error("It does not say which version it is.");
  if (list.formatVersion > VERSION) throw Error(`It was made with a newer Phase (version ${list.formatVersion} of the format, and this one reads ${VERSION}). Load Phase again to get the newest one.`);
  return { list, got: got as Record<string, Uint8Array<ArrayBuffer>>, names };
}
