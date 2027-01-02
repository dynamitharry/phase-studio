<div align="center">

# Phase Studio

**Music you can watch, take apart and play.**

A studio in the browser, built on [Strudel](https://strudel.cc/). Write code, connect modules, or build instruments of your own.

**[▶ Open Phase Studio](https://studio.openphase.app/)**

[Quick start](#quick-start) · [Hum a tune](#hum-a-tune) · [Flip a record](#flip-a-record) · [Ways to work](#ways-to-work) · [Demo sessions](#demo-sessions) · [Exchange](https://exchange.openphase.app/) · [Studio guide](GUIDE.md) · [License](#license)

</div>

![Last Metro playing at 124 BPM in Phase Studio, with the Strudel editor, five mixer lanes and master spectrum](docs/metro.png)

Phase puts your code beside a scrolling score. Change a rhythm while it plays, follow the notes across the piano roll, then turn the filter by hand. Strudel runs the patterns and audio. Around it Phase has a mixer, patching, instruments, pictures, a song view and recording. There is no account, and your projects stay in your browser.

## Quick start

Open [studio.openphase.app](https://studio.openphase.app/) and press the mark. Music and a picture begin, and after a while you are shown where to go next. **Show me how**, under the keyboard symbol, has three short guided ways in.

To run it yourself, with Node.js 22.12+ or 24 and npm:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite.

To try the code, choose **Skip to the studio**, then **Last Metro** from the folder menu and press **Play**. In the **Neon** line, change `.every(4, x => x.rev())` to `.every(2, x => x.rev())`. Press **Ctrl / ⌘ + Enter** and watch the melody turn around every other cycle.

> [!IMPORTANT]
> Phase runs JavaScript and evaluates saved projects when they open. Only import code you trust. Projects autosave in this browser. To keep a backup or move to another device, open **All projects** under the name of the project and press **Back up**.

## Hum a tune

Press **Hum** and hum, sing or whistle what you have in your head. Phase finds the tempo, the key and the notes, and a band comes in round your voice. The choir in it is you as well.

![A hummed tune as Phase heard it, with its chords above, bass and drums below, and six bands to choose from](docs/hum.png)

- **Six bands** to switch between while it plays: a choir of you, and five others from a night drive to a dusty back room.
- **Keep your voice**, in tune or just as you sang it. Or be a mouse, a giant, a robot or three of yourself.
- **Or only the melody**, on a music box, a flute or whatever the band plays.
- **Beatbox a beat**, and the drums are cut out of your own sounds.
- **Keep it** makes an ordinary patch of it, with every cable there to pull. What you sing stays in your browser.

No microphone at hand? **Try it with a made-up voice.** [How it listens](GUIDE.md#hum-sing-it-and-a-band-comes-in)

## Flip a record

Press **Flip**, or drop a sound file on the studio. Phase finds the beat, cuts a loop out of it and puts the sixteen pieces together in another way.

![A recording in Flip: the whole of it above, the loop in sixteen coloured pieces, six ways to flip it, and the order they are played in](docs/flip.png)

- **Six ways to flip it**, and another throw every time you press.
- **Play it in** on the pieces with your fingers or the keys, and it lands in time.
- **Keep it** makes a patch with a **Chop** module, where every step can still be moved.

It is all done in your browser. [More about Flip](GUIDE.md#flip-cut-it-up-and-make-something-else)

## Sing over it

Press **Dub** with a song open, put on headphones and sing. When the song comes round again you get another take, and then you sweep over the best of each.

- **In time**: Phase plays six clicks, hears how late your headphones and microphone are, and moves every take by that much.
- **Nothing is lost**. All takes stay, also those that are not heard.
- **In tune, or three of you**, and the recording itself is kept.

[More about Dub](GUIDE.md#dub-sing-over-the-song)

## Play together

Press **Play together**, and let the others point their telephones at the square. One has the drums, one the bass, one moves the picture, and one sings something and plays it on pads. It all comes out of your computer, in time and in key. They see what their part already plays, and change it: the bassline comes round again as they wrote it, and you keep it or take it back.

They need no account and install nothing. [More about playing together](GUIDE.md#play-together)

## Ways to work

| | |
| :--- | :--- |
| **Code** | Write Strudel beside the notes that it plays |
| **[Patch](#patch)** | Connect modules, and arrange them into a song |
| **[Desk](#desk)** | Play several machines on one table |
| **Live** | Launch scenes, glide between them and turn the knobs |
| **[Panel](#panel-space-and-player)** | Lay out an instrument for your fingers |
| **[Space](#panel-space-and-player)** | Put each track in a room and walk among them |

**[Library](#library-and-packages)**, **Reference**, **[Takes](#takes)** and **Sounds** are beside them in the header.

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

**Keep a take.** Press **REC**, play through the scenes, press it again and download **WAV**. Save a scene snapshot before switching if you want to recall your edits later.

<details>
<summary>Explore Terminal · a stripped-down monospace theme</summary>

Choose **Themes → Terminal** from the palette in the header. Your choice stays in this browser.

![Terminal theme with live FFT waterfall and five tracks](docs/terminal.png)

</details>

## Patch

Choose **Patch** to build music by connecting modules instead of writing it. Start from a ready-made patch or a single synth. Drag from a port to connect it, or let go over empty space to see what fits there. The music you build is ordinary Strudel: open **Code** to read it, save it as `.strudel` or open it in strudel.cc.

Press **Inspect** and then anything in the patch to see what it does, what moves it and where it leads, while the music plays.

![The patch First Light, with chords, chimes and a bass running through effects into the mixer](docs/patch.png)

Some modules open into a workshop of their own:

* **[Sound Lab](GUIDE.md#sound-lab-an-instrument-of-your-own)** makes an instrument from the ground up.
* **[Logic Lab](GUIDE.md#logic-lab-a-part-that-listens-and-answers)** listens to the other parts and decides what to play next.
* **[Motion Lab](GUIDE.md#motion-lab-build-your-own-sequencer)** lets you draw things that move, and decide what they play.
* **[Shader Lab](GUIDE.md#shader-lab-build-a-picture-from-nothing)** builds a picture that follows the music, with nodes or in GLSL.
* **[World](GUIDE.md#world-a-scene-in-space-that-the-music-strikes)** is a scene in 3D that the drums can strike, and that can play your instruments when things land.

See [Patch in the studio guide](GUIDE.md#patch).

### Portables

A **portable** is an instrument in a case of its own, with keys, knobs and a small screen. Press **Create Portable** and begin from a template, from a sound in your patch or from an empty case. From a patch you see everything the sound goes through, and choose what goes along.

![Making a portable from a patch, connecting a knob and playing it](docs/portable-studio.gif)

**Build** has what is inside, **Design** how it looks, **Connect** what each control moves, and **Play** locks it all while you play. **Save & Share** tests that it works by itself before you keep it or send it. See [the studio guide](GUIDE.md#portables-instruments-in-a-case-of-their-own).

### Arrange

Press **Arrange** in a patch to say when everything plays. Draw clips, name sections, loop a part, and let volume and knobs move over time. **Make a song** puts whole patches after each other or on top of each other. See [the studio guide](GUIDE.md#arrange-say-when-everything-plays).

![Night Crossing, a song made of three patches, with sections, a loop and a cue](docs/arrange.png)

## Panel, Space and Player

Open **Night Garden** from the patch examples, hold a light and drag across the garden.

![Night Garden as a panel: three pads, a room to walk in, a picture and two scenes](docs/panel.png)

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

## Projects

Press the name of the project, or Ctrl / ⌘ + K, to find any song by its name, notes, tags or tracks. **All projects** sorts them by when you last worked on them. Save a version before you try another ending, put songs in order for an album or a set, and take back what you threw away. Read more in the [guide](GUIDE.md#projects-which-song-which-ending-which-order).

![A song found, a version kept, a set put in order](docs/song-organisation/walkthrough.gif)

## Library and packages

**Library** has three places to look: what you have kept in this browser, what Phase comes with, and what others have made. Try a thing on its own and drag it into the patch, or choose a module and press **Swap** to hear others in its place while the music goes on. Nothing changes until you press **Apply**. Several modules can be kept as one thing and put into another project. **Make a package** turns it into one `.phase` file with its sounds and pictures, for somebody else to open, play and change. What comes from others is shown to you, with its code, before anything of it runs. Once opened, Phase works without a net.

![The library beside the desk](docs/library.png)

See [the studio guide](GUIDE.md#library-everything-you-have-kept) and [the format](docs/phase-package.md).

### Exchange

[Phase Exchange](https://exchange.openphase.app/) is a public shelf for packages. Look around there or under **Library → Exchange**, try a thing behind glass, and add it to your library to open and change. It begins with [51 works by Phase](docs/official-collection.md): portables, grooveboxes, instruments, shaders, worlds and whole pieces.

It is a preview, and publishing is closed for now. To give something to somebody, make a package and send the file. The service is in a repository of its own. [How it works](docs/exchange.md).

## At the keyboard

| Action | Shortcut |
| --- | --- |
| Play or pause | Ctrl / ⌘ + Space |
| Apply code | Ctrl / ⌘ + Enter |
| Stop | Ctrl / ⌘ + Shift + Space |
| Show completions | Ctrl / ⌘ + / |

Open **Reference** for Strudel examples or **Sounds** to audition instruments. The timeline reads Strudel events. The waveform and waterfall use live audio, so they respond to the mix you hear.

## Build and contribute

Phase uses SvelteKit, TypeScript, CodeMirror 6, Canvas, WebGL and Web Audio. Before submitting changes, run:

```sh
npm run check
npm run build
node checks.mjs
```

The last one serves the build and runs every test in Chromium. The same checks run on every pull request.

[Deployment](GUIDE.md#run-and-publish) · [Architecture](GUIDE.md#implementation-notes) · [Tests](GUIDE.md#every-test-with-one-command) · [When something does not work](docs/help.md) · [Contributing](GUIDE.md#contributing)

## License

© 2026 Phase contributors · [AGPL-3.0-or-later](LICENSE) · Distributed without warranty.

Phase uses [Strudel](https://codeberg.org/uzu/strudel) and SuperDough. The built app includes a downloadable source archive. Keep it accessible when hosting your version. See [source and distribution notes](GUIDE.md#license-and-corresponding-source).

The optional [Versilian Community Sample Library](https://github.com/sgossner/VCSL) streams on demand under [CC0 1.0](VCSL-LICENSE.txt). Imported banks have their own terms.

Fluid adapts [WebGL Fluid Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation) by Pavel Dobryakov under the [MIT license](src/lib/fluid-license.txt).
