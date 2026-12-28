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

Each push to `main` is tested and then published to <https://michiruf-vibecoding.github.io/stick-together/> by
`.github/workflows/publish.yml`. It needs the secret `PURR_CONSENSUS_PUBLISHER_TOKEN`, see below. By hand:

The game is static files only: no server of ours runs anywhere. It works from any folder, and needs no special headers,
so GitHub Pages will do. (Without the headers for cross-origin isolation the match runs on one thread, with the same results.)

Rooms on a released page belong to the project `stick-together` on [purrnet.dev](https://purrnet.dev). Its public key is in
`.env.production`; it's safe there. A secret key (`sk_...`) must never be.

`npm run build` registers what it built with the project: a build the project doesn't know can't open rooms. For that it needs either

- somebody signed in to purrnet.dev on this machine. If nobody is, the build says so. To sign in, put the public key into
  `.env.local` too, run `npm run dev`, press **Play online** and open the link it answers with.
- on a build machine, such as GitHub Actions, `PURR_CONSENSUS_PUBLISHER_TOKEN`: the token from the project's Relay page. It is
  secret: keep it in the repository's Actions secrets.

Then publish `dist/`.

Everybody in a room needs the same build, so players reload the page after a release.
