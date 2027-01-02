# Shared World

Several people with telephones play one world, and the world makes the music. Whoever makes the song decides what there is in it, and also who can do what: who tilts it, who draws in it, what two of them can only do together.

Open **Gravity Garden** in Patch, press **Play together**, and under **Shared World** open the stage. Others point their camera at the square and choose who to be.

There is a [film of it](shared-world.mp4), with the stage, three telephones and the sound of the song.

## What there is to build with

Everything is in Patch, as modules and cables. Gravity Garden is an ordinary song that can be opened and taken apart.

| | |
|---|---|
| **Player** | One role: what it is called, its colour and shape, how many can have it, what is on the telephone, and what comes out of it. **Open Role** is where it is made |
| **Gathering** | What several have in common: how far apart they are, how much they agree, how many are there. It opens when they all hold still, all touch, come close, are far apart, agree, or are enough |
| **People**, a socket on Motion Lab | What they draw, plant, launch and push ends up in that machine, and its rules say what it does |

A role has up to eight controls: a touch pad, tilt, two fingers, a button, a slider, or a map of the stage. Each one has a range, a bend, a still middle, a smoothness and a grid, and says in numbers what it gives right now and what it leads to. When several have the same role it is the average of them, all of them added, whoever goes furthest or whoever moved last. When somebody leaves it settles to those who are left, over the time that you choose, and when nobody is left it goes to where you said that it should rest.

**Arrange** in Role Lab is the telephone itself. Move and resize, put words where you like, add pages, and say what a control is called at rest, while it is held and while it is paused. **One more telephone** puts up to six of them on your screen, so that what two people do together can be tried by one. **Follow an event** shows one touch all the way: which telephone, where, what it became, where it went, and why if it was stopped.

## The six in Gravity Garden

| | |
|---|---|
| **Gravity** | Tilts what everything falls towards. A pad does the same |
| **Architect** | Draws walls, strings that ring, and tunnels |
| **Gardener** | Plants. Hold, and it grows, and its leaves ring when something brushes them |
| **Pulse** | Sends a wave. It moves what it reaches, later the further off it is |
| **Atmosphere** | Two fingers: tone, room, light and fog |
| **Life** | Launches a comet, a moth or a whale |

Whoever has nobody to play with can press **By itself** on any role, and it plays by itself until somebody takes it, or **Play it here** to take it in their own hand on the stage.

## The one who leads

They play too, with their fingers on the world. [Play from the stage](play-from-the-stage.md) is about that, and about the three views: Stage, Play and Conduct. What follows is under **Room**.

The stage is always as wide as sixteen to nine, with black beside it where the screen is another shape, and a finger on a telephone that stands up is at the same place as on one that lies down. **Stage** leaves the world alone on the wall. Q is the square to point a camera at, F is Freeze and H is Stage.

- **Freeze** stops everything and lists the last notes with what was crossed and who was behind it.
- **Undo**, **Put back** and **Begin again** are for what people have made, and never touch your own machine.
- **Keep four bars** writes the last four bars as notes in a module of their own, and the movements of the roles as curves. What made them is still there.
- **Keep what they made** makes their lines and plants a part of the machine. Undo in Patch takes it back.
- Each role and each person can be paused, muted, given another role, or have what they made taken away.
- **Room for** is how much there can be at once, and **How strong** is how loud people are. **Begin again when nobody plays** is for a stage that stands by itself in a room with visitors.

## Three to take apart

- **Two Tilts.** Everybody who leans their telephone has a say in which way the balls of a World fall.
- **Fingertips.** How far apart two fingers are opens a filter. When both hold still a chord opens, glass melts in the picture, and both telephones light up, all from the same event.
- **Drawn Gates.** Silence, until somebody draws a line. How fast it is crossed is how strong, and how high up is how high. Open the machine and change that while it plays.

**Constellations** is the second whole world, made of the same parts: stars that people put out, a hand that passes over them, lines between them, and two who have to find each other.

### One from nothing, in two minutes

1. Patch, **Start with one synth**. Add **Player**, **Gathering** and **Filter**. *(0:00)*
2. Cable from **everything** on the player to the people of the gathering, and from its **distance** to the cutoff of the filter. Put the filter after the synth. *(0:20)*
3. **Open Role** on the player. Call it something, and write the sentence that somebody reads when they come. *(0:40)*
4. **One more telephone**. Pull both of them, and hear the filter. *(0:55)*
5. **Arrange**. Make the pad smaller and put a sentence above it. *(1:10)*
6. **Play together**, **Open a room**, and come in with a real telephone. What you change in Role Lab is on it at once. *(1:25)*
7. Take **when it begins** from the gathering to a bell, and hold still, both of you. *(1:45)*

## Time

What leads straight from a control into an instrument sounds at once. Everything else goes by the clock of the song, which asks for what comes next a little ahead: a collision, a chord or a drum is heard about a quarter of a second after the finger that caused it. The telephone answers before that, in two steps. Its own control moves and lights up under the finger without asking anybody. The line at the bottom then says what became of it when the computer with the song has answered: *Drawn*, *Planted*, *Wave sent*, *Wait 0.4 s*, or why not. When the note is heard it lights up once more.

What is sent from a telephone is at most some twenty messages a second, and only the last place of each finger. What has been more than 1.2 seconds on its way is thrown away. What is held is said again all the time, and it is let go when that stops.

## What it costs

`node together/measure-world.mjs`, in headless Chrome on one computer, with every telephone moving all the time for ten seconds in Gravity Garden. Median, 95 % and longest.

| | 1 telephone | 3 telephones | 16 telephones |
|---|---|---|---|
| From a finger to its own light | 16 / 17 / 17 ms | 16 / 16 / 16 ms | 15 / 16 / 16 ms |
| From a finger to the answer | 33 / 34 / 34 ms | 33 / 33 / 33 ms | 32 / 33 / 33 ms |
| A frame on the computer with the song | 16.7 / 16.7 / 16.8 ms | 16.7 / 16.7 / 16.8 ms | 16.7 / 16.8 / 33.4 ms |
| Long tasks | none | none | none |
| The computer with the song sends, each second | 3 messages, 0.1 kB | 20 messages, 5.7 kB | 103 messages, 110 kB |
| It is sent, each second | 23 messages, 1.9 kB | 66 messages, 5.6 kB | 327 messages, 28 kB |
| One telephone sends, each second | 23 messages, 1.5 kB | 22 messages, 1.4 kB | 21 messages, 1.3 kB |

With 150 ms more on the line the answer takes 166 ms, and the telephone's own light still 16. With telephones that are six times slower (Chrome's own brake, and not a slow telephone) the answer takes 33 to 38 ms. From a finger to the sound of an instrument, when it leads straight there: 4 / 5 / 7 ms.

What was there before costs what it did. `together/measure.mjs`, the version before beside this one, with two who play and write in *Night Drive Home*:

| | Version 3 | This one |
|---|---|---|
| A frame: median, 95 %, longest | 16.7 / 16.8 / 33.4 ms | 16.7 / 16.8 / 33.4 ms |
| From a finger to the sound: median, longest | 4 / 9 ms | 4 / 6 ms |
| The computer with the song sends | 13.3 messages, 5.1 kB a second | 13.3 messages, 5.1 kB a second |
| Each guest sends | 3.3 messages, 0.4 kB a second | 3.3 messages, 0.4 kB a second |

No net and no loudspeaker is in any of these.

## What is where

| | |
|---|---|
| `src/lib/shared/role.ts` · `gathering.ts` | What a role and a gathering are, and how they are read from a file that anybody may have written |
| `src/lib/shared/crowd.ts` | Who is there, what they do, what it becomes, and how much of it there may be. Knows nothing of rooms or screens |
| `src/lib/shared/room.ts` | The same over the line: what a telephone is sent, and what it may say |
| `src/lib/shared/Surface.svelte` · `show.ts` · `card.ts` | The telephone, real or pretended, and what is drawn on it |
| `src/lib/shared/RoleLab.svelte` · `Stage.svelte` | Where a role is made, and where the world is shown and led |
| `src/lib/shared/Play.svelte` · `hands.svelte.ts` · `gesture.ts` | The world as an instrument: what is seen, which roles are in whose hands, and what fingers mean |
| `src/lib/shared/Conduct.svelte` · `ConductLab.svelte` · `conduct.ts` · `pace.ts` | The controls for the whole performance, where they are made, and the tempo that is not saved |
| `src/lib/shared/worlds.ts` | The five worlds |
| `shared-world-test.mjs` · `shared-room-test.mjs` | Without a browser · with several pages in Chromium and WebKit |
| `shared-lead-test.mjs` · `shared-host-test.mjs` | The one who leads: without a browser · in Chromium and WebKit |
| `together/measure-world.mjs` · `capture.mjs --world` | What it costs · the film |

The song asks for what people do through `phaseWho`. What they put into a machine lies in a layer on top of it (`lay` in `motionlab/runtime.ts`) and is not in the song before it is kept.

## On the line

Nothing new has to be deployed. The room and its Worker are what they were, and pass on what they do not read. A telephone says `{say: {role: …}}` with `take`, `move`, `act` or `t`, and is told `{tell: {role: …}}`: its card, what the stage looks like, what moves, an answer, a light. An older telephone page sees the instruments and knobs as before, and no roles. This page in an older room sees no roles either.

If the Worker is to be put up for the first time, or again, the steps are in [together.md](together.md#putting-it-on-cloudflare). They have not been carried out for this.

## What is kept, and what is not

Saved with the song, and part of every export: the roles, their telephones, the gatherings, the cables, and what has been kept. Never saved and never exported: who was there, the code of the room, what anybody did with a finger or how they held their telephone. Names are only in the computer with the song while the room is open. How a telephone leans is sent as two numbers while somebody tilts, and is not written down. What a role did is remembered for the last bars, without names, so that it can be kept as a curve. An exported page plays by itself and asks nobody for anything. With nobody there, each role is where it rests.

### On the Exchange, later

A world is a patch, so it can be shared as one is today. What a package of its own would need, and does not have yet:

- The roles by name, with how many each is for and which sensors it asks for, so that it can be told before anybody opens it.
- A picture of the stage and of each telephone, made from the patch and not from a room.
- The lowest number of people it is any fun with, and whether it plays by itself.
- The same reading as now (`cleanedRole`, `cleanedGathering`, `cleanedMachine`) before anything is shown, since a stranger wrote it.

## What has not been tried

- **No real telephone.** Everything has been run in Chromium and WebKit on one computer, in the size of telephones. Tilt has been tried with made-up sensor events, with a yes and with a no. iPhone, iPad and Android are still to be tried, and so is how a real sensor trembles.
- **No real net.** The room has been the one in `together/local.mjs`. A slower line has been tried by holding messages back, not with packets that are lost.
- **No audience.** Nobody has yet stood in front of the stage with a projector, and no musician who did not make it has built a world with it.
- **Loudspeakers.** The times say when a sound begins in the browser, and not when it is heard in a room.
- Pictures of World Lab and shaders cannot be drawn on a telephone. It is shown what is in Motion Lab.
- Movements are kept as curves of sixteen values to a bar.
