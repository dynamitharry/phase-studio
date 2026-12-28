# The Exchange

A public shelf for `.phase` packages. The studio works without it. Nothing is sent to it before somebody presses **Publish it** and says yes, or opens the Exchange in the library.

**It has a repository of its own now**, phase-exchange, with the service, its pages, and how it is run. What Studio shows and how it asks is here.

**State:** a preview is open at [exchange.openphase.app](https://exchange.openphase.app/), with [the works by Phase](official-collection.md) on the shelf. They can be tried and added to the library. Publishing is closed.

## What it is made of

| | |
|---|---|
| phase-exchange | The service and its pages. `docs/api.md` there says what can be asked, `docs/operations.md` how it is run |
| `contract/` | Packages and signatures that both repositories try themselves against. The same folder in both |
| `src/try/` | A page that plays a package in a frame on another page. Built into `static/try/` |
| `exchange/` | The service as it was before it moved. It is here for the tests, and goes when the new one has run on the net for a while. **Do not deploy it** |
| `src/lib/exchange/` | What the studio shows, and how it asks |
| `exchange-test.mjs` | The service by itself, and two people in two browsers |
| `handoff-test.mjs` | Publishing on the page of an Exchange with passkeys |

## Who somebody is

There are two kinds of Exchange, and `GET /v1/status` tells which: `can` has `passkeys` or not.

### With passkeys

Nobody is ever signed in to Studio. **Publish it** opens `/publish` at the Exchange in a window of its own, and **Open your page** opens `/you`. Studio hands over the package with a message, and hears whether it was published. It is never told who is signed in, and makes no key.

- The window gets a word made by chance after `#`. Studio only listens to the window it opened itself, at the address of the Exchange, when that word comes back (`src/lib/exchange/handoff.ts`). The messages are in `docs/api.md` in phase-exchange.
- Nothing is sent before somebody presses Publish on that page. If they close it, what they wrote in Studio is still there.
- A key from before goes on working. The page can ask for it to publish, and to link it to a passkey. Studio asks its owner first, signs one line that is good for nothing else, and never hands over the key.
- If the window cannot reach Studio, for example because the browser cut the tie, the package can be saved and chosen at `/publish`.
- Strudel puts a function called `open` on the window. `src/lib/opening.ts` keeps the browser's own.

Code that somebody runs in Studio can do what Studio can, also use a key that lies here. It cannot reach a passkey. So a key is best retired, on the page of its owner, when the passkey is there.

### With keys only

There is no account, password or e-mail address. The first time somebody publishes, their browser makes a key (ECDSA, P-256). What changes something at the Exchange is signed with it: the method, the path, the time, a hash of all that is sent, and which Exchange it is for. A signature is good for five minutes, and once.

- Under **Exchange → Yours** the key can be saved to a file, and used in another browser.
- Whoever has the file can publish in that name. Whoever loses it can no longer change what they have published. Nobody can give it back.
- A name is only a name. Two people can both call themselves Mira. **More by Mira** goes by the key.

Studio and the Exchange are two addresses, and a browser keeps their things apart. The key is only in Studio, and the pages of the Exchange cannot sign anything. When somebody presses **Add to my library** there, they come to Studio by a link: `#exchange=<id>&at=<address>&add`. Studio asks before it uses another Exchange than the one it has, and before anything is kept. A key is never in a link.

An Exchange can say what it knows beyond the first one, and Studio then shows more: a page about oneself, collections, asking for something back, and taking everything back at once.

## Playing on another page

`try/` plays a package on a page that is not Studio's. It is told what to play by the page around it, and only works in a frame with `sandbox="allow-scripts"` and nothing more. There it has no place of its own on the net, so it reaches no projects, no library and no key. Opened in any other way it plays nothing. The messages are in `docs/api.md` in phase-exchange.

## What is checked

The studio checks a package before it is opened, whoever it came from (`docs/phase-package.md`). The Exchange checks it once more before it is put on the shelf, with the same code: paths, sizes, checksums and first bytes. It also asks for a maker and for terms.

Terms are followed from one thing to the next. What was made from something else on the Exchange is compared with the terms that are on record there, and not only with what the package says. Taking something back does not change the terms that others got it on.

The Exchange never runs what is in a package, and serves it as a file to download. In the studio, **Try it** plays it in a frame that reaches nothing that Phase keeps, and code from others waits for a yes.

## What cannot be promised

- That somebody has the right to what they publish. They say so, and can be reported.
- That nobody changes a package so that it no longer says what it was made from.
- That code is harmless. It is shown before it is trusted.

## Limits

50 MB for a package, 500 MB and 30 publishings a day for a maker, 60 tries a day from one address, 10 versions with their files.

## Looking after it

Everything can be reported with **Something is wrong**. When three people have reported a thing it is held back until somebody has looked at it. Whoever looks after the place finds what has been reported under **Exchange → Yours**, together with those who ask for something back.

## What is kept about people

The public key, the name they wrote, and what they published. For limits and reports the address is made into a salted hash, and what a maker or an address has done is deleted after a day. A report keeps its hash so that one person counts once. The host (Cloudflare) sees addresses, as every host does.

## On your own computer

In phase-exchange, `npm start`. Then open **Library → Exchange** in the studio and write `http://localhost:8787`.

## Use one that is on the net

Set `VITE_EXCHANGE` to its address before `npm run build`. For the studio on the net that is done where Cloudflare builds it ([address.md](address.md)). In GitHub, the variable `EXCHANGE` does the same for the build that is tested. Without it the studio says that there is none, and everything else works.
