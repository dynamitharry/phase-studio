# Studio on an address of its own

Studio is files and no program, so it can lie anywhere. Today it is on GitHub Pages. This is how it moves to Cloudflare, where the Exchange is meant to be.

**State:** tried in Cloudflare's own program on one computer. It has not been put on the net.

**Move before many people use it.** A browser keeps projects by address. They do not come along to a new one, and everybody has to carry theirs over in a file.

## Two addresses

Studio and the Exchange are to have one each, for example `studio.example.org` and `exchange.example.org`. The key that somebody publishes with is in Studio, and the pages of the Exchange must not reach it. A domain of one's own means that the host can be changed later and nobody notices.

## Put it there

On a computer that is signed in to the right account. See which one first:

```bash
npx wrangler@4.172.1 whoami
```

Build and try it on this computer, at http://localhost:8787:

```bash
npm ci
```

```bash
npm run build && node address-test.mjs
```

```bash
npx wrangler@4.172.1 dev
```

Then the one for trying, and look at it:

```bash
npx wrangler@4.172.1 deploy --env staging
```

Then the real one. Without `--env` it is the real one, so take care:

```bash
npx wrangler@4.172.1 deploy --env=""
```

For a domain of one's own, take away the `//` before `routes` in `wrangler.jsonc` and write it there. The domain has to be in the same account.

When there is an Exchange, its address is built in: `VITE_EXCHANGE=https://exchange.example.org npm run build`. It has no `/` at the end. Without it Studio has no Exchange, and somebody can still write an address by hand.

`BASE_PATH` is only for GitHub Pages. Do not use it here.

## Tell the Exchange

In phase-exchange, in `wrangler.jsonc`:

- `STUDIO` is the new address, with `/` at the end. It is the only place its pages may show in a frame, so nothing plays there before this is right.
- `ORIGINS`, if it is used, has to have the new address too.

## The old address

On GitHub, under Settings → Secrets and variables → Actions → Variables, make `MOVED` with the new address and `/` at the end. Then run the workflow again. The old Studio works as before, and has a card that says where Phase is now and how to bring everything along. Nobody is sent on by themselves, since their projects would seem to be gone.

Keep it for at least some months. To take the card away, delete the variable and run the workflow again.

Do this only when the new address works. Change the links in `README.md` at the same time.

## Look at this afterwards

1. The sound starts, and a machine can be played.
2. Load it twice, turn the net off, and load it again. It opens.
3. On the Exchange, press **Play it** on a machine and on a world.
4. **Add to my library** on the Exchange comes to the new address.
5. `source.zip`, at the bottom of the page, can be fetched. It has to be there: that is how AGPL is kept.
6. On the old address: save a copy of everything, and bring it in at the new one.

## Go back

```bash
npx wrangler@4.172.1 rollback
```

GitHub Pages is still there the whole time.

## Good to know

- `static/_headers` lets other pages read the files. GitHub Pages always does that, and Cloudflare does not. Without it the Exchange cannot play anything. `address-test.mjs` watches it.
- Cloudflare reads `_headers` and does not hand it out, so the list of what is kept for when there is no net leaves it out (`svelte.config.js`). With it there, nothing would be kept at all.
- To run any browser test against Cloudflare's program: `URL=http://localhost:8787 node ecosystem-test.mjs`, with `wrangler dev` running.
- Cloudflare takes files up to 25 MiB. The largest is `source.zip`, about 11 MB.
- Nothing is put on Cloudflare when something is merged. It is done by hand, with the steps above.
