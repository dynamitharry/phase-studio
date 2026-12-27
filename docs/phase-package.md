# The .phase format, version 1

One file that holds one thing, a collection or a whole project, with everything it
needs. Library, Portables, the desk and Exchange all read and write the same one.
[package.ts](../src/lib/stock/package.ts) makes and opens them, and
[package-test.mjs](../package-test.mjs) checks what is said here.

## The file

A zip. These paths may be in it, and nothing else:

| Path | What |
| --- | --- |
| `phase.json` | The list of everything below |
| `items/1.json` | One thing, as the library keeps it |
| `files/1.wav` | A sound, picture, film or model of the maker's own |
| `previews/1.jpg` | A small picture of the thing |
| `recordings/1.wav` | A recording from the free library, for a place without a net |

## phase.json

```json
{
  "format": "phase-package",
  "formatVersion": 1,
  "name": "Bell Song",
  "by": "Mira", "version": "1", "licence": "CC BY 4.0",
  "credit": "", "about": "", "how": "Softly", "tags": ["slow"],
  "made": "2026-12-27",
  "items": [
    {
      "uid": "6a59e2d5-6ce4-44f7-aa8f-69f6ba1b9554",
      "kind": "project", "name": "Bell Song", "path": "items/1.json",
      "by": "Mira", "version": "1", "licence": "CC BY 4.0",
      "credit": "", "about": "", "how": "", "tags": [], "folder": "Winter",
      "origin": { "id": "…", "name": "Bell", "by": "Ben", "licence": "CC0", "version": "2" },
      "shot": "previews/1.jpg",
      "needs": ["sound/own_bell"], "library": ["bd"]
    }
  ],
  "files": [
    { "kind": "sound", "name": "own_bell", "title": "Bell", "path": "files/1.wav",
      "type": "audio/wav", "bytes": 17684, "sha256": "…", "by": "Mira", "licence": "CC0" }
  ],
  "recordings": [{ "path": "…", "at": "recordings/1.wav", "sha256": "…" }]
}
```

- `kind` is `project`, `portable`, `instrument`, `preset`, `shader`, `world`, `logic`,
  `panel`, `sound`, `picture`, `film` or `model`. A thing that is only a file has `file`
  (`"sound/own_bell"`) instead of `path`.
- `uid` follows the thing between browsers. It is how a new version of something is known.
- `origin` says what it was made from, when somebody else made that.
- `needs` names files in `files`. Code and modules know a file by its `name`.
- A file that was left out or lost has `"left": true` and no `path`. Its `sha256` is there if
  it was known, so another file with the same name is not taken for it.
- `licence` is empty when nobody has said anything. That means: ask first.

What each thing looks like inside is what Phase saves: a patch with modules, cables,
groups and sections, a panel with its controls and what they move, a Shader Lab
picture, a World, a voice from Sound Lab or rules from Logic Lab.

## Opening one

1. The size and the first bytes are looked at. At most 300 MB.
2. The list in the zip is read before anything is unpacked. Another path than those above, the
   same path twice, more than 3000 files or more than 600 MB unpacked, and it is refused.
3. `formatVersion` is looked at. A higher number than this Phase knows is refused with a
   word about loading Phase again.
4. Each file is held against its size, its `sha256` and what its first bytes say it is.
5. Each thing is read field by field. What is not understood is left out and told. Nothing is run,
   drawn or decoded.
6. Whoever opened it sees all of this, with the code in it, and chooses.
7. Files are decoded one by one. Then everything is kept, or nothing: if something fails
   on the way, the library, the projects and the files are put back as they were.

A file with the same bytes is not kept twice. One with the same name and other bytes
gets a new name, and what came with it is changed to say the new one.

## Code

Strudel code and Code modules are programs. They are never run when a package is looked at. Trying
one runs it in a frame with `sandbox="allow-scripts"`: it has an origin of its own, and cannot
reach the projects, the files or the page. Kept things with such code are marked, and Phase
asks before they are put in a project. A project that says its code was written by a patch is
compiled again to see whether that is true. GLSL waits in its shader until somebody lets it run.

## What is never in one

Other projects, undo and versions, the id of the project in this browser, what was
answered about rights the last time, addresses and passwords.

## Older files

| File | How it opens |
| --- | --- |
| Portable (`"kind": "phase-portable"`, version 1) | As a package with one portable |
| Project (`.json` with `code`) | As a package with one project |

They never had samples in them. To send one on with its sounds: bring it in, press **Find the file** for
each sound in the library, and make a package. The first bytes of the sounds then go along.

## New versions

A change that an older Phase would misunderstand raises `formatVersion`. A new field that
can be left unread does not. Phase goes on reading every older version.
