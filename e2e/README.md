# e2e

browser tests that play real multiplayer rounds of glyph. each player is its own isolated chrome
profile, so it signs in to firebase as its own anonymous user, exactly like separate people.

they talk to the **real firebase project**, so every run creates rooms. `npm test` deletes them
afterwards (`cleanup.mjs` only touches rooms whose players are all test bots: ana, ben, cleo).

## setup

needs google chrome installed (set `CHROME_PATH` if it isn't at the usual macos path).

```bash
cd e2e
npm install
```

## running

start the app (from the repo root) on port 3123, then run the tests:

```bash
npx next dev -p 3123        # or: npm run build && npx next start -p 3123
cd e2e && npm test
```

`npm test` runs every suite, cleans up, and exits non-zero if any check failed or any page logged a
console error. run one suite with `npm run test:map`, `test:tooltip` or `test:layout`, then
`npm run cleanup`. point at another server with `BASE_URL`, e.g. the live site:

```bash
BASE_URL=https://glyph-with-friends.vercel.app npm test
```

screenshots from each run land in `e2e/screenshots/` (git ignored); they're the quickest way to
eyeball a layout change on desktop and phone sizes.

| suite | covers |
| --- | --- |
| `map.test.mjs` | dragging markers on, moving them, dragging them back to remove; which picture a marker counts for (overlap edge cases); dropping off the map; mouse and touch panning, wheel and pinch zoom, touch placement |
| `tooltip.test.mjs` | tap a picture for its meanings: open, close, switch; follows panning and zooming at a fixed size; stays inside the window near edges; hides when its picture is panned out of view; never opens while dragging a marker |
| `layout.test.mjs` | spotlight, guess panel (newest first, fills the column on desktop, ~4 tall on phones), scores (pinned on desktop, a drawer on phones: tap and swipe), the phone bottom sheet, invite-link copying, toolbox never covering pictures, late joiners, "you got it!", round-over card |

## playing a real game with a bot

`player.mjs` drives one player in a long-running chrome, one move per command, so someone (or
claude) can play actual rounds with people. start chrome once:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
  --remote-debugging-port=9333 --user-data-dir=/tmp/glyph-player &
```

then, from `e2e/`:

```bash
node player.mjs host claude          # host a room, prints the code
node player.mjs join ABCD claude     # or join one
node player.mjs                      # print the game state (and save screenshots/player-view.png)
node player.mjs click start game     # press a button by its text
node player.mjs choose 2             # clue giver: pick a clue option (1-3; 0 is the container)
node player.mjs place 0 pin cycle 0 -4   # group 0-4, pin|dot, picture id, offset in map units
node player.mjs guess recycling
node player.mjs mark close earth day # clue giver: correct | close | off, then the guess text
```

picture ids are in `src/app/data/glyphs.ts`. stop chrome when done so the player goes offline.

## app icons

`make-icons.mjs` isn't a test, it lives here because it needs a browser: it renders the home
screen icons (`public/icons/*`, `src/app/apple-icon.png`) from `src/app/icon.svg`. rerun it after
changing the logo: `node make-icons.mjs`.
