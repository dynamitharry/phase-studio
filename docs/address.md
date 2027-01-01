# Hosting Phase Studio

[Phase Studio](https://studio.openphase.app/) runs on Cloudflare Workers Static Assets. Workers Builds publishes the main branch of dynamitharry/phase-studio. GitHub Actions runs the checks independently and retains the build artifact for the browser tests.

## Build and verify

Use Node 22.12+ or 24. Install with `npm ci`, run `npm run check`, then build from the repository root with `npm run build`. Leave `BASE_PATH` unset. Set `VITE_EXCHANGE` to `https://exchange.openphase.app` before building to connect to [Exchange](https://exchange.openphase.app/). Set `VITE_TOGETHER` in the same way to the address of the rooms, when they are up ([Play together](together.md)).

Run `node address-test.mjs` to check the static assets and headers. Preview with `npm run preview`. For a local Cloudflare test use `npx wrangler@4.172.1 dev` and set `URL=http://localhost:8787` for browser tests.

The Worker serves `build/`. Keep the custom domain on the phase-studio Worker. Exchange must allow the Studio origin and use `https://studio.openphase.app/` as its Studio address. Keep the cross-origin headers in `static/_headers` for sandboxed previews. Cloudflare consumes this file directly, so the service worker excludes it from offline caching.

## After a release

1. Open Studio, play a machine, reload twice and check offline playback.
2. Open a preview on Exchange and confirm that adding to Library opens Studio.
3. Download [the matching source archive](https://studio.openphase.app/source.zip) and check it corresponds to the deployed version.
4. If needed, use Cloudflare's deployment history to roll back the phase-studio Worker to its previous working version. Check the build configuration before the next push.

Local projects are tied to the browser origin. For transfers between reachable installations, use **Library → Save a copy of everything** and import the file on the destination.
