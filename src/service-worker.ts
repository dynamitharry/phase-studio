/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
// Phase without a net. Everything it is made of is kept when it has been opened once,
// one set for each version, and a set goes when nobody has that version open.
import { base, build, files, version } from "$service-worker";
const sw = self as unknown as ServiceWorkerGlobalScope,
  NAME = "phase-" + version,
  HOME = base + "/",
  /** Has its name after what is in it, so it never changes. */
  fixed = new Set(build),
  mine = [...build, ...files.filter((f) => !f.endsWith("/source.zip") && !f.startsWith(base + "/try/") && !f.startsWith(base + "/join/")), HOME];

sw.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(NAME);
      // A few at a time, and past the browser's own cache, which may hold an older one.
      const left = [...mine];
      await Promise.all(Array.from({ length: 6 }, async () => { for (let f = left.shift(); f; f = left.shift()) await cache.add(new Request(f, { cache: fixed.has(f) ? "default" : "reload" })); }));
    })(),
  ),
);
sw.addEventListener("activate", (e) =>
  e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => /^phase-\d/.test(k) && k !== NAME).map((k) => caches.delete(k))))),
);
sw.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== sw.location.origin || !url.pathname.startsWith(HOME) || e.request.headers.has("range")) return;
  const path = url.pathname;
  if (e.request.mode === "navigate" ? path !== HOME && path !== HOME + "index.html" : !mine.includes(path)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(NAME),
        kept = () => cache.match(e.request.mode === "navigate" ? HOME : path);
      if (fixed.has(path)) return (await kept()) ?? fetch(e.request);
      // What can change is asked for first, and the kept one steps in.
      try {
        const got = await fetch(e.request);
        if (got.ok) return got;
        return (await kept()) ?? got;
      } catch {
        return (await kept()) ?? Response.error();
      }
    })(),
  );
});
