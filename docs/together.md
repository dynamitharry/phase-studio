# Play together

One computer has the song and makes all the sound. Everybody else opens a small page on a telephone, takes an instrument, some knobs or the picture, and what they press is heard from that computer. Nobody needs an account, and nothing is installed.

Press **Play together** in the header of Studio, then **Open a room**. Others point their camera at the square, or write the six letters at `/join/`.

## What is where

| | |
|---|---|
| `together/room.ts` | The room: who is let in, and who hears what. Knows nothing of music |
| `together/worker.ts` | The same room on Cloudflare, one Durable Object for each, asleep when nobody presses anything |
| `together/local.mjs` | The same room on a computer, in memory |
| `together/people.mjs` | Somebody with a song and others with telephones, for the tests |
| `src/lib/together/host.svelte.ts` | The one who has the song: what there is to take, notes on the grid, knobs, voices |
| `src/lib/together/write.svelte.ts` | Who has which part, and everything that they write in it |
| `src/lib/together/wire.ts` · `score.ts` | What can be said about writing, and every place in a pattern that a telephone can reach |
| `src/lib/together/jam.ts` · `jams.svelte.ts` | What is on trial, and the song without it |
| `src/lib/together/review.ts` | What is on trial, one thing at a time, in words and as a small picture |
| `src/lib/together/shape.ts` | A phrase bent by hand, in what is marked and not in what is pinned |
| `src/lib/patch/phrases.ts` | Variations that sections have of their own, in the patch itself |
| `src/lib/curves.ts` | What a fader or an effect follows |
| `src/join/ear.svelte.ts` | The plain instrument in the telephone, for listening alone |
| `src/join/` | The page for telephones. It is built into `static/join/` and has nothing of the studio in it |
| `together-test.mjs` | The rooms by themselves, and a computer with telephones in a browser |
| `together-stage-test.mjs` | Listening alone, what is held, curves, shaping, the review, recordings, tempo and seeking, a full room |
| `together/measure.mjs` · `capture.mjs` | What a room costs, for two versions beside each other · a film of the computer and two telephones with their sound |
| `together-write-test.mjs` | Writing: the bass from the first note to Keep, variations, conflicts, locks, the door, voices and portables |

## A world together

Since the fourth version several people can also play one world, with roles that whoever makes the song has built in Patch. It is another way to use the same room, and everything about it is in [shared-world.md](shared-world.md). The rest of this page is about instruments, writing and the room itself.

## In time

What is pressed goes over the net, and that takes a moment that is never the same. While the song plays a note therefore waits for the next sixteenth. One that is only a little late sounds at once. Under **What they press lands on** it can be eighths, beats, or at once. When the song stands still everything sounds at once.

## Writing

What a telephone changes is changed in the module of the patch that plays. There is no second loop beside it. A change is a place and a value, such as `["notes", 4, 7]`, and only the places in `score.ts` can be reached. So nobody can send code, the name of a sound or a module.

- **On trial.** For every place that a guest changed, `jam.ts` keeps what was there and what they put there. Saving, exporting, versions and the library use the patch with those places put back (`accepted`). If the one who has the song changes the same place afterwards, it is theirs, and is saved. **Keep** forgets what was there before and makes one step in the history of Patch. A copy for the next time is kept in this browser, under `phase-together-jam`.
- **At the same time.** Each pattern has a number that goes up. A change says which number it was made from. Places that nobody else has touched since are changed, and for the others the telephone is told what stands there. What has already been done is not done again when it is sent twice.
- **When.** What is written goes into the pattern at once, and is heard when the song comes to it. Variations and fills are made 0.45 seconds before the boundary and are heard from exactly there.
- **Who.** A telephone makes up a name for itself and keeps it until the page is closed. It is only told to the one who has the song. By that it gets its part back after a while without a net, within a minute.

An older telephone page that says nothing of a version can play as before, and is sent nothing about patterns. The Worker did not have to change for any of this.

### What it costs

Measured on one computer with `together/local.mjs`, in Chrome, in *Night Drive Home*. A real net adds its own delay.

| | |
|---|---|
| To take the bass | 7 messages to the telephone, 4 kB |
| To listen for 10 seconds | nothing |
| One note written | one message of about 120 bytes, and two back |
| A knob turned for two seconds | about 30 messages a second of 40 bytes |
| From a finger to the answer | under 85 ms |
| The page for telephones | 64 kB with gzip, besides the letters. It was 44 kB |

The third version beside the second, on the same computer and in the same minute, with `together/measure.mjs`. Two guests do 80 things in 12 seconds while the song plays, in headless Chrome:

| | Version 2 | Version 3 |
|---|---|---|
| A frame on the computer with the song: median, 95 %, longest | 16.7 / 16.8 / 33.4 ms | 16.7 / 16.8 / 33.4 ms |
| Long tasks | none | none |
| From a finger to the start of the sound: median, longest | 4 / 7 ms | 4 / 10 ms |
| The computer with the song sends | 13.3 messages and 4.6 kB a second | 13.3 messages and 5.1 kB a second |
| Each guest sends | 3.3 messages and 0.4 kB a second | 3.3 messages and 0.4 kB a second |

No net and no loudspeaker is in these, and both add to what a finger feels.

### Sections, curves and what is held

- **A section's own phrase** is a part of the patch (`phrases` on a module) and is saved with it. Phase before this version plays such a song with the phrase of the module everywhere.
- **Curves in the mixer** are in `controls.curves` of the project. Phase before this version leaves them out, and the fader stands where it stood.
- **What is held** is said again every second. It ends when it has not been said for 2.5 seconds, and when the song is paused, has another tempo or goes somewhere else. So a telephone that falls asleep never leaves anything going round.
- **Old pages.** A telephone with the page of version 2 can play and write in this one, and this page in a room of version 2. What the other one does not know of is left out. The room itself and its Worker are the same, and nothing has to be deployed for it.
- **Recordings on trial** are kept in this browser under `phase-sounds-lent` until they are kept, taken back or forgotten.

### What is not there

- Listening alone is a plain instrument and not the sound of the song. Recordings and effects are never sent to a telephone.
- A throw moves an effect in the mixer. Knobs inside a patch have no throw.
- Arpeggios cannot be shaped, only varied. In a circle there is nothing to mark or pin.
- A song without sections has variations for the room only, as before.
- Cameras in the World Lab can only be moved when they are on a knob.
- It has been tried in Chrome and WebKit on a computer, in the size of a telephone, standing and lying down. It has **not** been tried on a real iPhone, iPad or Android, nor over the mobile net.

## Two minutes with *Pass It On*

There is a [film of it](play-together-3.mp4), with both screens and the sound. Open **Patch**, choose **Pass It On**, press **Play together** and open a room. Two come in: one takes **Bass** and the other **Drums**, and both go to **Sequence**.

1. Press Play. Everybody sees which section is heard. *(0:00)*
2. Bass: **+B**, then **Shape**. Pull **Notes** to the left until it is sparse, and **Use it**. Nobody hears B. *(0:10)*
3. Bass: **+C** while B is what you look at, so C is a copy of B. **Shape**, **Pickup**, **Use it**. *(0:30)*
4. Bass: **Listen to C here**. It is heard in the telephone and nowhere else. *(0:45)*
5. Bass: press the chorus, look at C, and **Next Chorus only**. It says how long it is until then. *(0:55)*
6. When the chorus comes, drums: **Fill**. It is one bar, and goes by itself. *(1:10)*
7. Bass: **Give it to Chorus**, since it was good. *(1:20)*
8. The one with the song: under **On trial**, **One by one**. **As it was** to hear the difference, and then **Keep** beside Variation C. *(1:30)*
9. Put a telephone to sleep and wake it. It says what plays, what waits and what has been kept, and the song has gone on all the time. *(1:50)*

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

In `say`: `{role}`, which is described in [shared-world.md](shared-world.md#on-the-line), `{take: part}`, `{down: [part, pad, force]}`, `{up: [part, pad]}`, `{turn: [part, knob, 0–1]}`, `{voice: [piece, pieces, base64]}`. From version 2 also `hi`, `do`, `slot`, `act`, `rec`, `ask`, `curve`, `scene`, `hit`, `note`, `pad` and `hold`, which are described in `wire.ts`. What is answered goes in `tell` to that guest alone: `yours` is the whole of their part, `more` what is new in it, and `did` what became of something they asked for. Studio looks at every one of them before it does anything (`understood` in `parts.ts`, `wished` in `wire.ts`), since anybody can write anything on a line. A guest can press, turn and write in what is on the list, as far as the one who plays allows, and nothing else.

## Limits, and what is kept

- 16 guests, 60 messages a second from each. What is more than that is left out.
- A room closes when the one who plays has been away for half an hour, and after twelve hours whatever happens.
- Six letters can be guessed in theory: there are about 890 million. Whoever plays sees everybody who is there and can show them out.
- While a room is open the server keeps the hash, the name of the song and the names of its parts. When it closes all of it is deleted. What is pressed and written, and voices, pass through and are not kept. Whoever takes a part is sent its notes, the names and places of its knobs, and its panel if it has one. The rest of the song, its sounds and its code are never sent.
- Cloudflare sees addresses, as every host does.

Deploy the receiving Worker with its RoomPresence named entrypoint first.
The MONITOR service binding sends only membership changes (random room-lifetime
token, expiry, host presence, guest count and opening flag). Delivery is best
effort. Omit the binding for a standalone deployment. There is no HTTP stats route.
