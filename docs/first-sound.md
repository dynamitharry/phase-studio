# The first sound

A key on a portable was sometimes silent the first time it was pressed, in a browser that had just been started. It was seen now and then in the `play` part of `portable-test.mjs`, with Fog Horn. This tells what it was, how it was measured, and what watches over it now.

## What it was

Three different faults, and none of them was a test that listened too early.

1. **Strudel threw the note away.** In the version before the keys were made quick (commit 6c80254) a note was given 8 ms to be built. The first note of an instrument takes longest to build. When the time had gone by before it was ready, Strudel dropped it with the words "skip hap: still loading", and nothing was heard for as long as the key was held. On a quick computer it got there in time. On a busy one it sometimes did not, which is why a second try so often passed. Since commit b57089d the clock stands still while a note is built (`atOnce()` in `src/lib/engine.ts`), and this cannot happen any more.
2. **The key went to the instrument before.** `src/lib/panel/hands.ts` reads the patch again five times a second at the most. A key that was pressed within 200 ms after another portable was chosen was looked for in the old one, not found there, and forgotten. This was still so after b57089d. A patch that has been exchanged is now noticed at once.
3. **A tap could be too short, and then stay on.** While the browser wakes its sound, the note was not yet written down as held. A finger that went up in that time had nothing to let go. The key stayed lit and the note stayed on for up to a minute. This was still so after b57089d. It is now held from the moment it is pressed. A tap shorter than a quarter of a second is heard when the sound is awake, and does not stay on. The keys in Sound Lab had the same fault, and the same cure.

## How it was measured

Each start is a new browser with an empty profile (Chromium 158 without a window, on an Apple M1 Max that was busy with other work). The page was touched with real clicks, sent in a way that Chrome does not count as anything else, so the sound really was held back until the first click. A small audio worklet at the end of the way to the speakers wrote down the strength of the sound 23 times a second. The keys D and G of Fog Horn were pressed and held for one and a half seconds, or D was tapped for 30 ms. "Slower" is Chrome's own brake on the processor.

| Version | Keys pressed | Slower | Starts | Never heard | Slowest first sound |
| --- | --- | --- | --- | --- | --- |
| 6c80254 | 300 ms after choosing | 1 | 20 | 0 | 68 ms |
| 6c80254 | 300 ms after choosing | 2 | 10 | 0 | 80 ms |
| 6c80254 | 300 ms after choosing | 3 | 10 | 0 | 104 ms |
| 6c80254 | 300 ms after choosing | 4 | 10 | **2** | 112 ms |
| 6c80254 | 300 ms after choosing | 8 | 10 | **10** | |
| b57089d | 300 ms after choosing | 4 | 10 | 0 | 90 ms |
| b57089d | 300 ms after choosing | 8 | 5 | 0 | 123 ms |
| b57089d | at once | 1 | 10 | **10** | |
| now | at once | 1 | 20 | 0 | 76 ms |
| now | at once | 4 | 10 | 0 | 91 ms |
| now | at once | 8 | 10 | 0 | 197 ms |
| now | 300 ms after choosing | 4 | 10 | 0 | 77 ms |
| now | 300 ms after choosing | 8 | 10 | 0 | 154 ms |
| now | tapped, 300 ms after | 1 | 10 | 0 | 66 ms |
| now | tapped, at once | 4 | 10 | 0 | 99 ms |

In the old version Strudel said "still loading" in none of 20 starts at full speed, in 3 of 10 at half speed, and in every one of 30 below that. With two keys down one of them was often saved, and then the chord was thin instead of silent. In the later versions it was never said.

**Too early, or never?** Fog Horn swells for 0.9 seconds, so the question was a good one. The test listens from 0.7 to 1.2 seconds and wants 0.002. Whenever there was any sound at all, it was at least 0.012 by then, six times as much. And in the starts that failed the output was exactly nothing for the whole time the key was down and for four seconds after. So the note was lost, and not late.

**Letting go.** Fog Horn rings for 2.4 seconds. In every held start with sound it had gone below 0.001 between 2.2 and 2.4 seconds after the last key went up, and ended at nothing.

## What watches over it

`node portable-test.mjs cold`, which `checks.mjs` runs for every pull request and before every release. It starts five browsers from nothing, without the switch that lets a page make sound by itself, and looks that the sound is held back at first. In four of them it chooses an instrument and presses two keys in the same moment, once with the processor braked to a quarter. In the fifth the sound is put to sleep, as a tablet does it, and a tap is over before it has woken. Each time it waits up to three seconds for the first sound and says how long that took, so "late" and "never" are told apart, and then wants the keys up and the output silent.

With the code of b57089d both halves of it fail: the first with "it never came, and not only late", the second with a key that stays down.

`quick` in the same file measures how long a key takes when all is ready.

## What this does not show

The output was measured where it leaves the browser for the sound card, not in the air. Safari on a real iPad was not measured.
