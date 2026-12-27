# How fast, how much, and does the sound break

`node budget-test.mjs` measures it and stops when something is over its budget. `checks.mjs` runs it with everything else. On GitHub's computers, which are slow and have no graphics card, the times and the loss of sound may be six times as large, since there it only looks for what has gone badly wrong.

| | At most | Chrome 160 | WebKit (Playwright) |
|---|---|---|---|
| Opened for the first time, until it can be pressed | 4 s | 0.6 s | 0.6 s |
| From the press to the first sound | 1.5 s | 0.2 s | 0.2 s |
| Opened again, until it can be used | 3 s | 0.4 s | 0.4 s |
| Fetched the first time, unpacked | 16 MB | 4.0 MB | 3.7 MB |
| Held in memory in all, after 15 previews | 250 MB | 15 MB | not told |
| More held after 12 previews opened and closed | 15 MB | 0.2 MB | not told |
| Pictures a second while playing and going between Code, Patch, Desk, Live and Panel | 30 or more | 60 | 60 |
| The longest wait for a picture then | | 33 ms | 65 ms |
| Sound lost while playing, of a thousand | 5 | 0 | not told |

Measured 2026-12-27 on an Apple M1 Max with Relay Club for 40 seconds, from a server on the same computer. So the net is not in the times. Memory is what JavaScript holds, and not what the graphics card or the decoded sounds take. Whether the sound broke is what Chrome itself counts, and not what is heard from the speakers.

**Ten minutes** (`SECONDS=600 node budget-test.mjs steady`), the same day in Chrome: the sound broke 0 times, 60 pictures a second, the longest wait 17 ms, and 2.1 MB more held at the end.

## Not measured

- **An iPad, and Safari on a Mac.** WebKit in Playwright is the same engine without Apple's sound and graphics. Nothing here says how an iPad does.
- What the graphics card holds.
- Bluetooth, and other sound cards than the one built in.

## By hand, on an iPad

Write down the model, the version of iPadOS, and what happened.

1. Open Phase from the home screen. Play Relay Club for ten minutes with the screen on. Count the times the sound breaks.
2. **Show me how → Play**, with three fingers on the keys at once, and turn a knob with another hand.
3. Open and close ten previews in the library. Does it get slower, or does Safari load the page again?
4. Lock the screen, wait a minute, unlock, and press a key.
5. Turn on the flight mode, and open Phase again.
6. VoiceOver: reach Play, a machine and the library.
