// How a piece is shown to somebody who has never seen Phase. Plain data that is
// saved with the project.
export type Right = "mine" | "allowed" | "unclear";
export type Show = {
  title: string;
  by: string;
  /** One line that says what to do. */
  line: string;
  credits: string;
  /** What may be done with the music, in the words of whoever made it. */
  terms: string;
  /** A small picture, as a data address. */
  cover: string;
  /** The scene it opens in. Empty is as it stands. */
  scene: string;
  /** 0 to 100. */
  volume: number;
  /** The panel, or only a few buttons and the picture. */
  with: "panel" | "picture";
  /** Whether each file of one's own may be handed on, by "kind/name". */
  rights: Record<string, Right>;
  /** Files that stay at home. */
  left: string[];
  /** Recordings from the library go along, and are not fetched from anywhere. */
  pack: boolean;
  /** Written code has been read by whoever sends it. */
  read: string;
};
export const show = (title = ""): Show => ({ title, by: "", line: "", credits: "", terms: "", cover: "", scene: "", volume: 70, with: "panel", rights: {}, left: [], pack: false, read: "" });
const word = (v: any, most: number) => (typeof v === "string" ? v.slice(0, most) : "");
export function cleanedShow(raw: any): Show | undefined {
  if (!raw || typeof raw !== "object") return;
  return {
    title: word(raw.title, 80),
    by: word(raw.by, 80),
    line: word(raw.line, 140),
    credits: word(raw.credits, 2000),
    terms: word(raw.terms, 400),
    cover: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(raw.cover) && raw.cover.length < 1.5e6 ? raw.cover : "",
    scene: word(raw.scene, 80),
    volume: Number.isFinite(raw.volume) ? Math.max(0, Math.min(100, raw.volume)) : 70,
    with: raw.with === "picture" ? "picture" : "panel",
    rights: Object.fromEntries(Object.entries(raw.rights ?? {}).filter(([k, v]) => k.length < 120 && ["mine", "allowed", "unclear"].includes(v as string))) as Record<string, Right>,
    left: (Array.isArray(raw.left) ? raw.left : []).filter((k: any) => typeof k === "string").slice(0, 200),
    pack: !!raw.pack,
    read: word(raw.read, 80),
  };
}
