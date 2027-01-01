# Play together

One computer has the song and makes all the sound. Everybody else opens a small page on a telephone, takes an instrument, some knobs or the picture, and what they press is heard from that computer. Nobody needs an account, and nothing is installed.

Press **Play together** in the header of Studio, then **Open a room**. Others point their camera at the square, or write the six letters at `/join/`.

## What is where

| | |
|---|---|
| `together/room.ts` | The room: who is let in, and who hears what. Knows nothing of music |
| `together/worker.ts` | The same room on Cloudflare, one Durable Object for each, asleep when nobody presses anything |
| `together/local.mjs` | The same room on a computer, in memory |
| `src/lib/together/host.svelte.ts` | The one who has the song: what there is to take, notes on the grid, knobs, voices |
| `src/join/` | The page for telephones. It is built into `static/join/` and has nothing of the studio in it |
| `together-test.mjs` | The rooms by themselves, and a computer with telephones in a browser |

## In time

What is pressed goes over the net, and that takes a moment that is never the same. While the song plays a note therefore waits for the next sixteenth. One that is only a little late sounds at once. Under **What they press lands on** it can be eighths, beats, or at once. When the song stands still everything sounds at once.

## On your own computer

```bash
node together/local.mjs
```

Write `http://localhost:8788` where Studio asks for a server. For telephones at home, start it with `PAGES=http://<address of this computer>:3000 node together/local.mjs 8788 0.0.0.0`, serve Studio with `npm run build && npm run preview`, and open both by that address. A telephone gives no microphone to a page without https, so **Your voice** needs the real thing.

## Putting it on Cloudflare

Nothing deploys by itself, and there are no keys in the repository. The free plan is enough to begin with: a Durable Object with SQLite, and no other storage.

These steps can be given to somebody else, or to an agent, as they are.

1. Use a checkout of `main` with this in it, Node 22.12 or later, and `npm ci`.
2. Make sure that it is the right account before anything is changed. It has to be the one that has the Workers `phase-studio` and `phase-exchange`. If it is another one, stop and ask.

   ```bash
   npx wrangler@4.172.1 whoami
   ```

3. Look at `together/wrangler.jsonc`. `PAGES` has to be the address where Studio is opened, without a path. The OpenPhase deployment uses `together.openphase.app`. For your own deployment, replace the custom domain with one in your account or remove the routes entry. Without that it gets one under `workers.dev`.
4. Try that it can be built, and then deploy. This makes one new Worker, `phase-together`, and touches no other.

   ```bash
   npx wrangler@4.172.1 deploy --dry-run --config together/wrangler.jsonc
   ```

   ```bash
   npx wrangler@4.172.1 deploy --config together/wrangler.jsonc
   ```

5. Ask the address that it printed. The answer is `{"phase":"together","version":1}`.

   ```bash
   curl https://ADDRESS/
   ```

6. Studio is told the address when it is built. Set `VITE_TOGETHER` to `https://ADDRESS` among the build variables of the Worker `phase-studio` (Settings → Build → Variables), beside `VITE_EXCHANGE`, and build it again. The variable `TOGETHER` in GitHub Actions only affects checks. The upstream workflow defaults to `https://together.openphase.app` when unset.
7. Open Studio, open a room, and come in with a telephone on the mobile net. Press a drum. Then try **Your voice**, close the room, and see that the telephone says so.

To take it away again: remove `VITE_TOGETHER`, build Studio, and then `npx wrangler@4.172.1 delete --config together/wrangler.jsonc`. No songs are lost by it, since none are there.

## What is said on the line

A WebSocket to `/room/<six letters>`, with JSON. The first thing anybody says is `hello`.

| From | Says | Means |
|---|---|---|
| The one who plays | `{hello:{key}}` | The room is mine. The first key that comes owns it, and only a hash of it is kept |
| | `{stage}` | What there is to take. It is kept for those who come later |
| | `{tell, to?}` | To everybody, or to one |
| | `{out: id}` · `{over: true}` | Show somebody out · close the room |
| A guest | `{hello:{name}}` | Let me in |
| | `{say}` | To the one who plays. The room writes who it is from |
| The room | `{in, id, host, stage}` · `{people}` · `{from, say}` · `{left}` · `{host}` | |

In `say`: `{take: part}`, `{down: [part, pad, force]}`, `{up: [part, pad]}`, `{turn: [part, knob, 0–1]}`, `{voice: [piece, pieces, base64]}`. Studio looks at every one of them before it does anything (`understood` in `parts.ts`), since anybody can write anything on a line. A guest can press and turn what is on the list, and nothing else.

## Limits, and what is kept

- 16 guests, 60 messages a second from each. What is more than that is left out.
- A room closes when the one who plays has been away for half an hour, and after twelve hours whatever happens.
- Six letters can be guessed in theory: there are about 890 million. Whoever plays sees everybody who is there and can show them out.
- While a room is open the server keeps the hash, the name of the song and the names of its parts. When it closes all of it is deleted. What is pressed, and voices, pass through and are not kept. The song, its sounds and its code are never sent.
- Cloudflare sees addresses, as every host does.

## Room dashboard

Protect only together.openphase.app/admin with a Cloudflare Access self-hosted application and an admin-only allow policy. Leave /room/ public for pairing. Set Worker variables ACCESS_ISSUER (https://TEAM.cloudflareaccess.com without a trailing slash) and ACCESS_AUD (this application's audience tag). Keep PAGES unchanged. Deploy together/wrangler.jsonc with migration v2. Without valid Access configuration and a signed application token the dashboard refuses access. Verify an anonymous browser gets the Access challenge and the owner can load /admin.

The view refreshes every 30 seconds. Open rooms have a host. Together is the subset with guests. Guests counts devices including those waiting for a disconnected host. Reconnecting counts rooms without a host. These are connection counts, not unique people or musical activity.

The monitor receives membership changes only. A random room-lifetime token links updates until closure or expiry. Delivery is best effort so counts can lag until another change or expiry. History begins at deployment and contains only hourly start totals for 168 UTC buckets including the current hour. An hourly alarm prunes old rows. No room codes, names, IPs, music or recordings are sent to the monitor. Cloudflare request logs and Access logs are separate.

Example with synthetic data

![Play Together admin dashboard](together-monitor.png)
