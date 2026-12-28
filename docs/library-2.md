# Library 2.0 — implementation handoff

Make it possible to find a sound or visual, try it inside the current piece, compare it with the original and keep the result without stopping playback. Give a first-time visitor something inspiring to play immediately. Deliver all sections below in one coherent Studio experience. Own the visual direction and interaction details.

## Baseline reviewed at e70c783

In a fresh Chromium session with touch enabled at 1180 × 820, Library showed 11 projects and no dedicated Factory destination. Exchange already listed Phase creations. In First Light, selecting Sky and Filter together with Shift and using Keep opened “Keep preset in the library”. The saved preset could be selected. Repeat with touch-only multi-selection. Verify actual routing after reinsertion.

The guide, implementation and tests already cover local search, folders, favourites, tags, sorting, isolated Try it, package inspection, drag or tap to place, and Keep for selections. Large media have shared lifetimes. Installed copies can outlive their library source. Preserve these behaviors. The gap to close is the distance between isolated preview, adding a copy and temporarily replacing a specific part of a running patch.

Start in src/lib/stock, especially Drawer.svelte, Try.svelte, glass.ts, tryout.ts, stock.svelte.ts, kinds.ts, keep.ts and place.ts. Follow Exchange.svelte, Patch and Inspector, Portable Studio and the individual lab shelves. Check library-test.mjs, package-test.mjs and exchange-test.mjs. Review current main again before implementation.

## 1. One browser, three sources

- **Mine** holds local creations, edits and imports. **Factory** exposes built-in content across Studio, including playable Portables and lab presets. **Exchange** browses the configured public catalogue and collections. Make source and local availability explicit. Avoid duplicate listings for the same identity and version. Keep factory originals immutable. Editing makes a local copy.
- Support projects, Portables, instruments, presets, samples, patterns, effects, connected module selections, shaders, worlds, Logic, panels and existing media. Let musicians find a bass chain under effects or instruments where appropriate, even if its storage type is preset.
- Provide fast search by title, creator, tags, type and familiar aliases. Combine filters, sort, folders, favourites, recent auditions and saved searches that update as content changes. Keep history local and clearable. Distinguish recent auditions from actual edits. Preserve filters, focus and scroll when returning from details or switching sources.
- Offer a compact list beside Patch and a visual gallery. Use actual captures, waveforms, sequence thumbnails or clearly identifiable generated artwork. Animate only the focused preview, respect reduced motion and provide useful static fallbacks. Show creator, licence, dependencies, version, download size when known and compatible actions without burying Play.
- Make remote loading, pagination, unavailable previews, missing dependencies and offline states explicit. Local browsing must remain responsive if Exchange is slow or down. Never download the full catalogue on startup.

## 2. Preview before committing

Make the scope obvious. **Try** auditions in isolation. **Swap** temporarily replaces a selected target. **Add** inserts a new copy. **Keep** stores a local item. Provide a persistent stop action and independent audition level.

| Material | Minimum useful preview |
| --- | --- |
| Instrument or Portable | Play keys or pads with touch and keyboard. Show the real Portable controls. |
| Sample or kit | Waveform and hit audition, with individual drum selection. |
| Pattern or chain | Hear it against the current tempo and cycle, with an explicit sync option and a standalone fallback when stopped. |
| Effect | Compare dry and processed sound on a selected source or a built-in test source. |
| Shader or World | Render a real interactive miniature and allow a controlled signal to drive it. |
| Logic, panel or media | Show rules, controls or actual media and explain any required inputs. |
| Project | Preview separately without replacing the open project or its draft. |

Use the engine clock for sync. Audition must never start a stopped project unexpectedly. Stop old voices and release decoders, frames and graphics resources on change, close or failure. Keep existing sandbox, consent and package validation boundaries. No arbitrary downloaded code in the live project. If an item requires review or import before in-context use, explain this and keep isolated preview available where safe.

## 3. Hot swap is the primary workflow

Start from a selected module in Patch or Inspector, or pick a compatible target from Library. Keep the target name, original, candidate and **Compare / Apply / Cancel** visible. Offer previous and next with touch and keyboard. Explain incompatible candidates before any change.

1. In First Light, select Sky while playing. Browse compatible voices. Hear each through the existing notes, filter, space and mixer routing. Compare against the original without losing the candidate.
2. Repeat for one drum sound in a kit, an effect, a pattern and a shader in a visual chain. Preserve unaffected pads, downstream connections and the rest of the scene. Patterns join at the appropriate musical boundary. Indicate any pending change.
3. Preserve compatible automation, modulation, timeline sections, Inspector links, Portable mappings and external sockets. Use stable identities and semantic compatibility. Show unresolved mappings and let the user repair or cancel. Never silently drop a route.
4. Load a candidate before switching. Keep the previous working sound or image during loading. Only the latest selection may take effect, including after cancellation or navigation. Avoid clicks, doubled voices, stuck notes, blank frames and transport resets.
5. Browsing creates no project writes, exported code changes or undo entries. Cancel, Escape, closing the browser, losing the target or opening another project must leave the original intact. Handle unrelated concurrent edits explicitly. Apply creates one undoable edit. Undo and redo must restore the correct routing and settings. Preserve manual code ownership.

## 4. Save and reuse a chain

Select Sky, Filter and Space. Drag to Library or use the visible Keep action without a keyboard. Name it “Dirty Bass Chain”. Show the included modules, internal connections, external inputs and shared dependencies before saving. Explain any missing source, such as a modulator outside the selection. Offer to include it or expose a clearly labelled input where valid.

Reinsert twice in another project using drag and tap. Preserve internal wires, values, compatible mappings, relative layout, comments and groups. Allocate independent identities. Preview proposed external routing and never commandeer a busy output. Handle naming collisions with explicit Update and Save as copy. Confirm that changing or removing the library entry leaves existing instances working. Preserve shared media references, licence and attribution through package export and import.

## 5. Design and operating limits

Keep Phase typography, themes and creative character. Make the browser usable next to the target, with an expandable gallery for exploration. Test landscape 1024 × 768 and 1180 × 820 with the software keyboard open. Provide alternatives to hover, precise dragging and modifier keys. Support focus return, accessible labels, visible selection and reduced motion. Avoid page overflow and pinch-release jumps.

Reuse existing local data and migration paths. Verify older libraries, interrupted imports and storage exhaustion. Preserve attribution and remix restrictions. Respect closed signup and publishing settings. No changes to backend permissions, admin access, account requirements or cloud sync.

## Definition of done

- [x] Record the original flow and demonstrate all three sources, saved searches, recent history and offline operation in a clean profile and an existing library. *[Before](library-2/before.png). `shelves-test` sources, memory and room, `library-test` journey for working without a net*
- [x] Exercise every preview category above. Show actual audio or visual output and verify teardown after rapid switching. *`shelves-test` listening, along and memory. `library-test` trying and kinds*
- [x] Test all five swap journeys with Apply, Cancel, Compare, Undo and Redo during playback. Include incompatible mappings, out-of-order loads, network failure and closing while a change is pending. Assert graph, persisted project, timing and history behavior. *`swap-test`: voice, drum, effect, pattern, shader, late, leaving, hands. `swap-model-test`: catalogue, mappings*
- [x] Round-trip Dirty Bass Chain through a second project and a package. Verify isolation between copies, external dependencies and deletion safety. *`shelves-test` chain and fingers. `swap-model-test` chain and busy*
- [x] Test trusted local content and untrusted packages. Verify no unapproved execution, persistent import or publication from browsing. *`library-test` refused, `package-test`, `exchange-test` and `shelves-test` sources*
- [x] Run relevant existing suites and add automated regression tests. Compare before and after with a large local collection and a playing audiovisual project. Report search latency, scrolling, resource usage after repeated previews and audio continuity. *See "Speed, before and after" and "Tried"*
- [ ] Test Chromium, WebKit and physical iPad Safari. Distinguish hardware from emulation. Document any missing evidence or blocked checks. *Open: nobody has held it on a physical iPad. Chrome, WebKit and an iPad in the simulator have been tried*
- [x] Update GUIDE.md and contextual help. Deliver one PR against main with screenshots, a short hot swap walkthrough, performance results and a checklist linked to evidence. Keep unfinished requirements explicitly open. *[Guide](../GUIDE.md#library-everything-you-have-kept), [help](help.md)*

## What was built, and how it was tried

![Sky is swapped while First Light plays, compared, applied and taken back](library-2/swap.gif)

| Before | Now |
| --- | --- |
| One list with 11 projects in it on the first day. What Phase comes with was spread over the labs | **Mine**, **Factory** with 220 things, and **Exchange**, with one way to search them |
| To hear another sound in the patch you added it, moved the cables and took the old one away | **Swap** plays it in the same place. Nothing is written until **Apply** |
| Trying was always on its own | Also in time with the project, beside it or on the module that is chosen |
| Several modules became a preset, and what fed them was gone without a word | You see each thing that feeds them, and take it along or keep a named input open |
| A chain landed in the patch, and you had to find out where it should go | You choose what goes into each input first. Nothing that is there is moved aside |

![The Factory as pictures](library-2/gallery.png)

![A swap in the patch](library-2/swap.png)

![What goes along when three modules are kept](library-2/keep.png)

![What goes into the open inputs, before anything is put in](library-2/inputs.png)

### How a swap works

- `patch/swap.ts` takes a patch and gives back another one. It has no state, and says what could not go over and where it could go instead.
- `patch/swapper.svelte.ts` holds one swap. What is heard is a guest in the engine, so the project, its code and its undo know nothing of it. A candidate is fetched first and joins at a beat or a bar. A number on each choice makes the last one count.
- **Apply** writes the patch once. If the patch was changed meanwhile, the swap is made again on top of that change, and Apply waits for it.
- `stock/factory.ts` makes each thing anew when it is asked for, so nothing can change the first one.

### Tried

| | Chrome | WebKit | iPad Air in the simulator |
| --- | --- | --- | --- |
| Five swaps, last one counts, leaving, by finger and by key | Yes | Yes | Voice: chosen, heard as playing, searched with the keyboard up, applied |
| Places, saved searches, history, previews, in time, chain, package, no room | Yes | Yes | Not tried |
| The whole suite, 253 tests | Yes | Not run | Not run |

The simulator found what the browsers did not: the keyboard of an iPad does not make the page smaller, it pushes it up. No answers were in sight while you wrote. The library now keeps to the part that can be seen.

![Searching with the keyboard up](library-2/ipad-keyboard.png)

WebKit found that a pressed button has no focus in Safari, so the library forgot which one had been open.

### Speed, before and after

A library with 1000 presets, opened while Living Cell plays with its picture. Chrome on a Mac with an M1 Max.

| | Before | Now |
| --- | --- | --- |
| Open the library | 66 to 83 ms | 152 to 235 ms |
| From a key to the answer, middle | 11 to 15 ms | 11 to 23 ms |
| From a key to the answer, slowest | 24 ms | 36 to 48 ms |
| Scrolling, 95 of 100 pictures within | 24 to 28 ms | 23 to 25 ms |
| Memory of the page after 4 previews, and after 24 | | 33.2 to 33.6 MB, then 33.9 to 34.2 MB |
| Parts of the page after 4 previews, and after 24 | | 11,190 both times |
| Frames left after the previews | | None |
| Gaps in the sound while 24 things were tried | | None in four runs. One of 2.6 ms in a fifth, with the test suite running beside it |

It opens more slowly, since each row has a drawing now and everything is sorted by what it can do.

### What is not there

- A physical iPad has not been tried. Sound without gaps on one is not known.
- Something from the Exchange has to be in Mine before it can be swapped in. It can be tried behind glass where it is, and the library says so.
- A swap is for a module or one drum. Several modules cannot be swapped for one.
