# Stick Together

A small stickman game with physics, for 1 to 8 players: against each other, in teams, or all together. Online, or up to
four at one computer. What it is: [docs/SPEC.md](docs/SPEC.md). How it's built: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it

Needs Node 24 or newer.

```bash
npm install
npm run dev
```

Open the address it prints. **Play online** opens a room with a code; its link brings friends in. On the dev server's
pages this needs no account.

| | |
|---|---|
| `npm run dev` | The game, rebuilt on each save |
| `npm test` | Plays the game in headless browsers. `npm test -- rounds` runs some of it. The first time: `npx playwright install chromium` |
| `npm run build` | The page to release, in `dist/` |
| `npm run relay` | A relay of your own, to play on a local network without internet: open the page with `?relay=ws://...` on each machine |

## Release it

The game is static files only: no server of ours runs anywhere. It works from any folder, and needs no special headers,
so GitHub Pages will do. (Without the headers for cross-origin isolation the match runs on one thread, with the same results.)

Rooms on a released page need a free project on [purrnet.dev](https://purrnet.dev):

1. Copy the project's **public key** (`pk_pub_...`) into `.env.local`, as in `.env.example`. It may be public. A secret
   key (`sk_...`) must never go there.
2. Run `npm run dev` once and press **Play online**. The first time it answers with a link to sign in to purrnet.dev.
3. Run `npm run build` and publish `dist/`. The build tells the project about itself; a build it doesn't know can't open rooms.

On a build machine, such as GitHub Actions, set `VITE_PURRNET_PROJECT` to the public key, and `PURR_CONSENSUS_PUBLISHER_TOKEN`
to the publisher token from the project's Relay page. The token is secret: keep it in the repository's Actions secrets.

Everybody in a room needs the same build, so players reload the page after a release.
