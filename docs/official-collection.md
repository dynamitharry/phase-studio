# The official collection

51 works by Phase, to begin with and to take apart. Every one is a `.phase` package like any other: it opens in the library, can be tried behind glass, and has its maker, terms and instructions in it. [phase-package.md](phase-package.md) says what a package is.

`content/official/catalog.json` is the list that programs read. This page is for people.

## What is in it

| Group | Kind | Works |
|---|---|---|
| D1, 12 Portables | portable | Peat, Matchbox, Lantern Fish, Milk Tooth, Ribcage Organ, Ferro, Night Bus, Wasp Hotel, Salt Line, Rubber Choir, Slow Tape, Two Moths |
| D2, 6 grooveboxes | portable | Brick Kiln, Paper Round, Gutter Orchestra, Disco Dentist, Fever Dub, Low Orbit |
| D3, 10 Sound Lab instruments | instrument | Lumen, Undertow, Kettle, Reed Bed, Static Garden, Hinge, Confetti Cannon, Sleepwalker, Nail Violin, Wire Zither |
| D4, 10 shaders | shader | Ink Weather, Loom, Eyelid, Misprint, Bruise, Needles, Marrow, Switchboard, Tide Table, Gossip |
| D5, 5 worlds | world | Bell Buoy, Root Cellar, Soft Riot, Lamp Room, Rib Walk |
| D6, 5 audiovisual compositions | project | Last Ferry, Concrete Choir, You Left the Light On, Moulting, Power Cut |
| D7, 3 studios | project | Blast Furnace, Slack Water, Back Kitchen |

The studios are made of machines from D1 and D2, and a few pedals that are only there. Each work is counted once.

Tide Table and Gossip have GLSL that was written for them. As with all code from a file, Phase keeps the picture dark, also behind glass, until somebody has opened Shader Lab and pressed **Run it**. Everything else is settings and nothing more.

The worlds have a lower-cost mode: open World Lab and set quality to low.

## Where things are

| | |
|---|---|
| `content/official/works/` | The works, one file for each group. This is what is edited |
| `content/official/kit.mjs` | What they are made with: rows of steps, voices, cases, shaders, worlds and panels, all through the app's own code. It stops when something would be lost or moved, or when a control turns nothing |
| `content/official/previews/` | The pictures, taken of the works while they play |
| `content/official/catalog.json` | The list: id, version, file, SHA-256, size, terms, sources, controls, tags, picture and what each work depends on |
| `content/official/dist/` | The packages. Not in the repository, not in the editor and not in `source.zip` |

## Build

```sh
npm ci
npx svelte-kit sync
node content/official/build.mjs
```

The same sources always make the same bytes. Chance and the clock stand still while a work is made, so a changed hash is a changed work. `--check` builds and says whether `catalog.json` is still right.

The first time, 40 recordings are fetched from the free library. They are kept in `dist/.recordings`. A change in the app's own code can change what is written into a package. Then the list has to be built again.

## Pictures

```sh
npm run build && npx vite preview --port 5330
node content/official/shoot.mjs D3
```

Takes only those that are named, by group or by a part of the id. `LISTEN=1` measures how loud they are and takes no picture. `ARC=1` goes through every part of a composition. Look at a picture before it is kept, then build again.

## Check

```sh
node official-test.mjs list exchange
node checks.mjs official-test
node checks.mjs official-test --group=machine
```

`list` goes through every field and opens every package. `exchange` gives all of them out on an Exchange on this computer. The other parts bring each work into a browser that has never seen it. What paints a lot needs a graphics card and is in the group `machine`.

`exchange` uses the service in the folder `phase-exchange` beside this one, or in `EXCHANGE_HOME`.

## Publish

```sh
EXCHANGE=<address> node content/official/publish.mjs <key file> --look
EXCHANGE=<address> node content/official/publish.mjs <key file>
```

The key file is the one that is saved under **Library → Exchange**. Whoever has it can publish as Phase, so it is never kept in the repository. `--look` tells what would happen and sends nothing.

What is there and the same is left alone. An Exchange takes 30 publishings a day from each maker, so the first time takes two days: the script stops, says how many are left, and goes on from there when it is run again.

## Update a work

1. Change it in `works/`, and give it a new `version`. The id stays.
2. Take a new picture if it looks different.
3. Build, check, and commit the sources, the picture and `catalog.json` together.
4. Publish. A changed work without a new version is refused by the script.

## Rights

Everything is original work by Phase, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). No samples, pictures, fonts, models or presets come from anybody else, with one exception:

| Source | Terms | Used by |
|---|---|---|
| [Versilian Community Sample Library](https://github.com/sgossner/VCSL), Versilian Studios LLC and contributors | CC0 1.0, see `VCSL-LICENSE.txt` | Slow Tape (balafon_soft); Low Orbit (bd, sd, cp, hh, oh); Last Ferry (bd, sd, cp, hh, oh); You Left the Light On (bd, sd, cp, hh, oh); Slack Water (balafon_soft) |

These recordings lie in the packages, so that they play without a net. Each package names them under credits, and `catalog.json` has them under `rights.sources`.
