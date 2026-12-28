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

- [ ] Record the original flow and demonstrate all three sources, saved searches, recent history and offline operation in a clean profile and an existing library.
- [ ] Exercise every preview category above. Show actual audio or visual output and verify teardown after rapid switching.
- [ ] Test all five swap journeys with Apply, Cancel, Compare, Undo and Redo during playback. Include incompatible mappings, out-of-order loads, network failure and closing while a change is pending. Assert graph, persisted project, timing and history behavior.
- [ ] Round-trip Dirty Bass Chain through a second project and a package. Verify isolation between copies, external dependencies and deletion safety.
- [ ] Test trusted local content and untrusted packages. Verify no unapproved execution, persistent import or publication from browsing.
- [ ] Run relevant existing suites and add automated regression tests. Compare before and after with a large local collection and a playing audiovisual project. Report search latency, scrolling, resource usage after repeated previews and audio continuity.
- [ ] Test Chromium, WebKit and physical iPad Safari. Distinguish hardware from emulation. Document any missing evidence or blocked checks.
- [ ] Update GUIDE.md and contextual help. Deliver one PR against main with screenshots, a short hot swap walkthrough, performance results and a checklist linked to evidence. Keep unfinished requirements explicitly open.
