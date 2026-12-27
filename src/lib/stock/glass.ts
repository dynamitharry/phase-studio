// A player in a frame that is shut in. A frame without a place of its own on the net
// is not helped by the service worker, so the studio hands it the whole player: then
// it also opens without a net, and asks nobody for anything of ours.
import { base } from "$app/paths";

type Kit = { main: string; css: string; files: Record<string, Uint8Array<ArrayBuffer>> };
let kit: Promise<Kit> | undefined;
const fetched = async (path: string) => {
  const r = await fetch(`${base}/player-kit/${path}`);
  if (!r.ok) throw Error();
  return new Uint8Array(await r.arrayBuffer());
};
export const player = (): Promise<Kit> =>
  (kit ??= (async () => {
    const text = (d: Uint8Array) => new TextDecoder().decode(d),
      page = text(await fetched("index.html")),
      names: string[] = JSON.parse(text(await fetched("files.json"))),
      files = Object.fromEntries(await Promise.all(names.filter((n) => n.startsWith("assets/")).map(async (n) => [n.slice(7), await fetched(n)] as const)));
    const named = (ending: string) => new RegExp(`assets/([\\w.-]+\\.${ending})"`).exec(page)![1];
    return { main: named("js"), css: named("css"), files };
  })().catch(() => {
    kit = undefined;
    throw Error("The player could not be fetched. Open Phase once with a net, and it is here the next time.");
  }));

/** What the frame does before there is a player in it. Runs in there, and only there. */
function boot() {
  const parent = window.parent;
  window.addEventListener("message", function take(e) {
    const kit = e.data?.phaseKit;
    if (e.source !== parent || !kit) return;
    window.removeEventListener("message", take);
    const url = (data: BlobPart, type: string) => URL.createObjectURL(new Blob([data], { type })),
      text = (name: string) => new TextDecoder().decode(kit.files[name]),
      at: Record<string, string> = {};
    for (const name in kit.files) if (name.endsWith(".woff2")) at[name] = url(kit.files[name], "font/woff2");
    const style = document.createElement("style");
    style.textContent = text(kit.css).replace(/url\(["']?(?:\.\/)?([\w.-]+\.woff2)["']?\)/g, (all: string, name: string) => (at[name] ? `url(${at[name]})` : all));
    document.head.append(style);
    // The parts of the program find each other by name, since they have no folder.
    const imports: Record<string, string> = {};
    for (const name in kit.files) if (name.endsWith(".js")) imports["kit/" + name] = url(text(name).replace(/(from|import\()(["'`])\.\/([\w.-]+\.js)\2/g, "$1$2kit/$3$2"), "text/javascript");
    const map = document.createElement("script");
    map.type = "importmap";
    map.textContent = JSON.stringify({ imports });
    document.head.append(map);
    const main = document.createElement("script");
    main.type = "module";
    main.textContent = `import ${JSON.stringify("kit/" + kit.main)}`;
    document.head.append(main);
  });
  parent.postMessage({ phaseGlass: "boot" }, "*");
}
export const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Phase Player</title><link rel="icon" href="data:,"></head><body><div id="player"></div><script>(${boot})()</script></body></html>`;
