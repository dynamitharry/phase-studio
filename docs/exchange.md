# The Exchange

A public shelf for `.phase` packages. The studio works without it. Nothing is sent to it before somebody presses **Publish it** and says yes, or opens the Exchange in the library.

**State:** built and tested on one computer, with two people in two browsers, and in Cloudflare's local runtime. **It is not running on the net.** That takes an account, and a person who answers for the place. See "Open one".

## What it is made of

| | |
|---|---|
| `exchange/service.ts` | All of it: one function from a request to an answer |
| `exchange/schema.sql` | What is remembered |
| `exchange/worker.ts`, `wrangler.jsonc` | The same on Cloudflare, with D1 for the list and R2 for the packages |
| `exchange/local.mjs` | The same on a computer, with a file and a folder |
| `src/lib/exchange/` | What the studio shows, and how it asks |
| `exchange-test.mjs` | The service by itself, and two people in two browsers |

## Who somebody is

There is no account, password or e-mail address. The first time somebody publishes, their browser makes a key (ECDSA, P-256). What changes something at the Exchange is signed with it: the method, the path, the time and a hash of all that is sent. A signature is good for five minutes, and once.

- Under **Exchange → Yours** the key can be saved to a file, and used in another browser.
- Whoever has the file can publish in that name. Whoever loses it can no longer change what they have published. Nobody can give it back.
- A name is only a name. Two people can both call themselves Mira. **More by Mira** goes by the key.

## What is checked

The studio checks a package before it is opened, whoever it came from (`docs/phase-package.md`). The Exchange checks it once more before it is put on the shelf, with the same code: paths, sizes, checksums and first bytes. It also asks for a maker and for terms.

Terms are followed from one thing to the next. What was made from something else on the Exchange is compared with the terms that are on record there, and not only with what the package says. Taking something back does not change the terms that others got it on.

The Exchange never runs what is in a package, and serves it as a file to download. In the studio, **Try it** plays it in a frame that reaches nothing that Phase keeps, and code from others waits for a yes.

## What cannot be promised

- That somebody has the right to what they publish. They say so, and can be reported.
- That nobody changes a package so that it no longer says what it was made from.
- That code is harmless. It is shown before it is trusted.

## Limits

50 MB for a package, 500 MB and 30 publishings a day for a maker, 60 tries a day from one address, 10 versions with their files. They are in `RULES` in `exchange/service.ts`.

## Looking after it

Everything can be reported with **Something is wrong**. When three people have reported a thing it is held back until somebody has looked at it.

Whoever looks after the place is named by the id of their key in `MODERATORS`. They find **What people have reported** under **Exchange → Yours**:

| | |
|---|---|
| Let it be | It is on the shelf again, and the reports are done with |
| Hold it back | Nobody can fetch it for now |
| Remove it | Its files are deleted. Its maker can read why |
| Block its maker | All that they have published is removed, and they cannot publish any more |

Each of these is written in the table `log`. Set `PUBLISHING` to `closed` to stop all publishing while the shelf can still be read.

## What is kept about people

The public key, the name they wrote, and what they published. For limits and reports the address is made into a salted hash, and what a maker or an address has done is deleted after a day. A report keeps its hash so that one person counts once. The host (Cloudflare) sees addresses, as every host does.

## On your own computer

```
node exchange/local.mjs
```

Then open **Library → Exchange** in the studio and write `http://localhost:8787`.

## Open one

It takes a Cloudflare account with R2 turned on. Read what D1, R2 and Workers cost before you do.

1. `cd exchange`, then `npx wrangler login`.
2. `npx wrangler d1 create phase-exchange`, and put the id it prints in `wrangler.jsonc`.
3. `npx wrangler r2 bucket create phase-exchange`
4. `npx wrangler d1 execute phase-exchange --remote --file schema.sql`
5. `npx wrangler secret put SALT`, and give it a long random text.
6. `npx wrangler deploy`. It prints the address.
7. In GitHub, under Settings → Secrets and variables → Actions → Variables, make `EXCHANGE` with that address. The next release of the studio uses it.
8. Open **Exchange → Yours** in the studio. It says what you are known as there. Put that in `MODERATORS` in `wrangler.jsonc`, and deploy again.
9. Say somewhere who runs the place, how they are reached, and what may not be published. In many countries the law asks for that.

**A copy:** `npx wrangler d1 export phase-exchange --remote --output backup.sql` for the list. The packages are in the bucket.

**To see that it works:** `EXCHANGE=https://… URL=https://… node exchange-test.mjs people` sends two test users through all of it. It publishes two things and takes back one, so take back the other by hand.
