# A song on several devices

Studio's side of private projects: what it sends, what it takes in, and what it does when two devices have changed the same song. What keeps the songs, and who may use it, is a service of its own.

**It is off.** Nothing of it is seen or fetched, and nobody is asked, until somebody turns it on in this browser from their own page at the Exchange. That page is being tried out by its owner alone. Everything else in Phase works as it did, without an account.

## For whoever uses it

Open a song under **All projects** and look at **On your other devices**.

![What would be sent, before anything is](cloud-sync/before.png)

- **Sync this project…** counts what is in it first: how much, how many of your own files, and what could not go along. Then the Exchange asks once more, on a page of its own.
- After that it goes by itself, a few seconds after your hands have been still. A recording that has not changed is not sent again. If the line goes or the page is closed, it goes on from where it was.
- On another device, press **Your cloud** and get the song. It comes as a project in your library, and does not play until you press Play.
- Changed on two devices at once? **Both are kept, and you choose.** **Keep both** makes two songs of them, **Compare** says what is different, and the one that gives way is kept as a version.

![Changed in two places](cloud-sync/conflict.png)

- A song that is open, or that somebody is playing in with you, is never changed under your hands. It says that there is a newer one.
- **Older ones** lists what was there before. Open one as a copy, or go back to it.
- **Stop syncing** leaves the song here and the copy there. **Remove from this device** puts it in the trash here only. Deleting in the cloud is done on the Exchange's page, and the songs on your devices stay. A device that was away does not bring a deleted one back; it asks.

**It is not instead of a backup.** What is sent is sealed in the browser, and whoever keeps it cannot open it. If you lose the recovery key and every browser where your library is open, what is there is lost. **Back up** makes a file that is yours.

**What stays here:** versions you saved by hand, the sound of takes, folders and sets, and what somebody in a room has on trial, until you press Keep.

## How it is made

`src/lib/cloud/` is fetched when it is turned on.

| File | What |
|---|---|
| `pack.ts` | A song as it leaves: the saved project, its notes, and its files in pieces of 4 MB with their sums. Two with the same `mark` are the same music |
| `vault.ts` | The line to the frame, and the page that is opened |
| `cloud.svelte.ts` | When to look, send and take in; conflicts; history; how it stands in words |
| `Synced.svelte` | The part on a song's page |

What is packed is `studio.plain`, the song without anybody's trials, the same as is saved and exported. Play Together does not know of any of this.

### Studio never has the key

Studio runs code that other people have written, so it is not trusted with anything here. The keys, the sealing and the signing in are in a hidden frame from the Exchange's address. They talk over one `MessagePort`, and Studio can only ask about songs that somebody has let in on the Exchange's own page in this browser. It cannot delete anything there.

| Studio asks | And is told |
|---|---|
| `state` | `ready`, or why not: `out`, `locked`, `none`, `denied`, `offline` |
| `heads` | The newest version of each song it may reach |
| `begin`, `part`, `commit` | Which pieces are missing; one piece; a new version made from `base`. If another is newer: `differs`, and nothing is changed |
| `version`, `fetch`, `have` | What is in a version; one piece of it; that all of it is here |
| `history`, `forget` | Older ones; not this one any more |

The page opens with `#r=…` and is offered a song. It answers `linked`, `fetch` or `changed`. Both sides look at the address and the window that a message comes from.

### What comes is looked at first

Every piece is checked against its sum, and each file once more when it is whole. The song has to be one that this Phase can read, and a newer format is refused in words. All of it comes in or none of it, and nothing in it is run. If it would take the place of the song that is open, the code is shown first, as for anything that comes from somewhere else.

If the cloud has less than this browser has sent, nothing goes back in time. It is said, and somebody decides.

## Tests

`cloud-test.mjs` has a stand-in for the service, and goes in Chrome and WebKit:

| Part | What |
|---|---|
| `off` | Nothing is seen or asked for before it is turned on, and not when somebody says no |
| `guest` | What a guest has on trial is not sent until it is kept |
| `spoiled` | Broken, newer and false songs change nothing. A good one waits for somebody, and is quiet |
| `older` | The cloud has gone back in time |

It has been tried with two browsers that share nothing. It has not been tried on an iPad or iPhone in the hand.
