<div align="center">

# Phase Studio

**Write a pattern. See every note. Play the mix.**

A browser workstation for live coding with [Strudel](https://strudel.cc/).

**[▶ Open Phase Studio](https://dynamitharry.github.io/phase-studio/)**

[Quick start](#quick-start) · [Demo sessions](#demo-sessions) · [Studio guide](GUIDE.md) · [License](#license)

</div>

![Last Metro playing at 124 BPM in Phase Studio, with the Strudel editor, five mixer lanes and master spectrum](docs/metro.png)

Phase puts your code beside a scrolling score. Change a rhythm while it plays, follow the notes across the piano roll, then turn the filter by hand. Strudel runs the patterns and audio. Phase adds a mixer, scene changes and stereo recording.

## Quick start

With Node.js 22.12+ or 24 and npm, run the following in the project directory.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Choose **Last Metro** from the folder menu and press **Play**. In the **Neon** line, change `.every(4, x => x.rev())` to `.every(2, x => x.rev())`. Press **Ctrl / ⌘ + Enter** and watch the melody turn around every other cycle.

> [!IMPORTANT]
> Phase runs JavaScript and evaluates saved projects when they open. Only import code you trust. Projects autosave in this browser. Export JSON to keep a backup or move to another device.

## Demo sessions

Each of these three pieces has four playable scenes and uses built-in synths, so you can start without downloading samples. Open **Live** to see the scene pads. While playing, a queued scene enters on a cycle boundary. You can also [glide](GUIDE.md#glide) from one scene into the next.

| Session | BPM | Try this arrangement |
| :--- | ---: | :--- |
| **Last Metro** · House | 124 | Start on **Platform**. Open the bass filter, bring in **Transit**, then hit **Express** for the extra sixteenths. Finish on **Dawn**. |
| **Still Water** · Ambient | 72 | Give **Fog** eight cycles. Switch to **Lake**, let the glass melody reverse, then add **Rain**. Leave **Reflection** ringing out. |
| **Relay Club** · Broken beat | 136 | Start with **Count**. Hear five rim hits against three kicks. Alternate **Relay** and **Sprint**, then drop the bass with **Cut**. |

| Still Water · Live | Relay Club · Steps |
| :--- | :--- |
| [![Still Water with four scene pads, three live controls and track effects](docs/water.png)](docs/water.png) | [![Relay Club showing the interlocking kick and rim patterns in the step view](docs/relay.png)](docs/relay.png) |
| Drag a knob vertically. Hold Shift for finer moves. | Solo the rim and kick to hear how their accents line up. |

**Keep a take.** Press **REC**, play through the scenes, stop recording and download **WAV**. Save a scene snapshot before switching if you want to recall your edits later.

<details>
<summary>Explore Terminal · a stripped-down monospace theme</summary>

Choose **Themes → Terminal** from the palette in the header. Your choice stays in this browser.

![Terminal theme with live FFT waterfall and five tracks](docs/terminal.png)

</details>

## Patch

Choose **Patch** in the header to build music by connecting modules instead of writing it. Start from a ready-made patch or a single synth. Drag from a port to connect it, or let go over empty space to see what fits there. Everything you build is ordinary Strudel: open **Code** to read it, save it as `.strudel` or open it in strudel.cc. Join several modules into an instrument of your own with only the knobs you want to play. Connect picture modules the same way to make a visual of your own that follows your music. Open **Shader Lab** inside a Shader module to build a picture from nothing, with nodes or in GLSL. Step inside a **World** to build a scene in 3D, with dust, liquid metal, growing mycelium, falling bodies and your own words in solid letters, that single drums can strike and that sound when they land. Let what lands play your instruments, and record it as a pattern that goes on without the world. Put an instrument in a case of its own as a **portable**, with keys, knobs and a small screen, and keep it on a shelf for every patch. See [Patch in the studio guide](GUIDE.md#patch).

![A patch with chords, chimes and a bass running through effects into the mixer](docs/patch.png)

## Panel, Space and Player

Open **Night Garden** from the patch examples, hold a light and drag across the garden.

* **Panel** is an instrument that you lay out yourself: pads, keys, knobs, an XY pad, scenes and pictures, for several fingers at once.
* **Space** puts each track in a room, near or far, and lets you walk among them in headphones.
* **Export → Player** makes a small site with the piece in it, for others to play. It tells you what leaves your browser first.

See [the studio guide](GUIDE.md#panel-the-instrument-you-want-to-play).

## Desk

Several machines on one table, played together: cabled into each other, muted, soloed and moved about, and found again as you left them. It is the same patch as in Patch, seen from outside.

![Four machines on the desk while they play and are recorded: a drum machine, a synth through a pedal, and a groovebox](docs/desk.png)

## Takes

Record once and keep all of it: the master, every track as a stem, the notes as MIDI, every movement on a timeline that can be edited and played again, a film with its sound, and pieces cut out to be played on the keys.

![A take with its sound and the notes of every track on a timeline](docs/takes.png)

## Library and packages

**Library** has everything you have kept in this browser, from whole projects to a single sample. Try a thing on its own, then drag it into the patch. **Make a package** turns it into one `.phase` file with its sounds and pictures, for somebody else to open, play and change. What comes from others is shown to you, with its code, before anything of it runs. Once opened, Phase works without a net.

![The library beside the desk](docs/library.png)

See [the studio guide](GUIDE.md#library-everything-you-have-kept) and [the format](docs/phase-package.md).

**Exchange** is a public shelf for packages, with search, a try behind glass, versions, and terms that are followed. Only publishing asks who you are, and any name will do. The service and its pages are in a repository of their own. No public one has been opened yet: [docs/exchange.md](docs/exchange.md).

## At the keyboard

| Action | Shortcut |
| --- | --- |
| Play or pause | Ctrl / ⌘ + Space |
| Apply code | Ctrl / ⌘ + Enter |
| Stop | Ctrl / ⌘ + Shift + Space |
| Show completions | Ctrl / ⌘ + / |

Open **Reference** for Strudel examples or **Sounds** to audition instruments. The timeline reads Strudel events. The waveform and waterfall use live audio, so they respond to the mix you hear.

## Build and contribute

Phase uses SvelteKit, TypeScript, CodeMirror 6, Canvas and Web Audio. Run `npm run check`, `npm run test:live` and `npm run build` before submitting changes.

[Deployment](GUIDE.md#run-and-publish) · [Architecture](GUIDE.md#implementation-notes) · [Browser tests](GUIDE.md#validation) · [Contributing](GUIDE.md#contributing)

## License

© 2026 Phase contributors · [AGPL-3.0-or-later](LICENSE) · Distributed without warranty.

Phase uses [Strudel](https://codeberg.org/uzu/strudel) and SuperDough. The built app includes a downloadable source archive. Keep it accessible when hosting your version. See [source and distribution notes](GUIDE.md#license-and-corresponding-source).

The optional [Versilian Community Sample Library](https://github.com/sgossner/VCSL) streams on demand under [CC0 1.0](VCSL-LICENSE.txt). Imported banks have their own terms.

Fluid adapts [WebGL Fluid Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation) by Pavel Dobryakov under the [MIT license](src/lib/fluid-license.txt).
