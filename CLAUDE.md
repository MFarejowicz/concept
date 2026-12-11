# glyph-with-friends

A web party game inspired by the board game Concept: one player picks a secret clue and places
markers on a board of pictures; everyone else guesses. Next.js (app router) + Firebase Realtime
Database with anonymous auth, deployed on Vercel. Structure and conventions mirror the sibling
project `../nikki`. See `README.md` for the directory map and game flow.

## Working on this repo

- **Commit straight to `main` and push** when asked to ship; Vercel deploys `main` to
  https://glyph-with-friends.vercel.app automatically. No PR flow.
- **Verify in a real browser before calling something done.** Run the e2e suites
  (`e2e/README.md`) and look at the screenshots, at desktop and phone sizes. Prefer adding a check
  to a suite over a one-off script.
- **Play-testing is how features get judged.** The owner often plays real rounds (sometimes
  against Claude via `e2e/player.mjs`) and sends notes mid-game. Collect them as a list, don't
  rebuild a server mid-game, then work through the list afterwards.
- UI copy is **all lowercase** and short.
- Lint needs TypeScript 6 (`typescript` is pinned to `^6`) because typescript-eslint doesn't support
  TS 7 yet. Don't bump it until it does.
- `next.config.js` strips `console.log` in production builds. Use `console.error` for anything that
  must show up in prod.
- The React Compiler is on: don't read `ref.current` during render.
- The app is installable (web manifest in `src/app/manifest.ts`). Home screen icons are PNGs rendered
  from `src/app/icon.svg` by `e2e/make-icons.mjs`; rerun it if the logo changes. No service worker:
  it's a live multiplayer game, so there's nothing useful to do offline.
- `/assets` (original board game art and rules) is git-ignored and must stay out of the repo. All
  pictures come from react-icons (credits in the footer).

## Design decisions (from play-testing)

- Guessers should deduce from the **visuals only**: no text summary of what's marked, no labels
  under spotlight pictures. Meanings are available on demand by tapping a picture.
- Placing markers should feel physical: drag from the floating toolbox, drag back to remove.
  Nothing should move the page or the map unexpectedly while someone is placing markers.
- Guess input and guesses are always visible. Scores are secondary: on desktop they sit at the
  bottom of the guess column, always showing; on phones they're in a pull-up drawer.

## The map (`room/[code]/components/glyph-map`)

- `data/board-layout.ts` lays out every picture once in fixed **map units** (tile = 56), the same
  for every player. Marker positions are stored in map units (`Piece.x/y`), so **changing layout
  constants moves the markers in any live room**.
- Which picture a marker counts for (`Piece.glyph`) is computed by the clue giver's client on drop
  (`findGlyphUnder`): any overlap counts, the biggest overlap wins, and open space counts for
  nothing (the marker stays but isn't in the spotlight).
- `use-camera.ts` keeps pan/zoom in a ref and writes the transform **straight to the DOM**. Never
  put the camera in React state. Things outside the map that follow it (tooltips) subscribe with
  `onCameraChange`.
- `use-token-drag.ts` moves a floating ghost by writing its style directly. On touch the marker
  rides 22px above the finger and **lands where it's drawn**, not under the finger.
- The clue giver's toolbox floats over the map; `setTopInset` reserves room under it so fitting the
  map never hides the top row.
- Map tooltips render in a portal on `document.body` (`map-tooltip.tsx`) so the map's
  `overflow: hidden` can't clip them; they clamp to the window and hide when their picture is
  panned out of view.

## Layout gotchas

- `globals.css` uses `overflow-x: clip` on `html, body`, **not `hidden`**: `hidden` turns `body`
  into a scroll container and silently breaks every `position: sticky`.
- On phones (`< 900px`) the game screen is a **flex column, not a grid**: a sticky grid item can't
  leave its grid row, so the guess sheet (`dock`) wouldn't stick to the bottom. The game fills at
  least the screen height and the map absorbs spare space, so the sheet sits at the bottom even
  when the page is short.

## Firebase

- `database.rules.json` is the source of truth, but it's **published by hand** in the Firebase
  console. When code depends on a rules change, publish the rules first, then deploy.
- `rooms/{code}` is public to signed-in users; `secrets/{code}` (the clue options) is readable only
  by the current clue giver.
- Rooms idle for 48 hours are deleted opportunistically from the landing page
  (`cleanupStaleRooms`), using last-activity times in `activity/{code}`. `ROOM_TTL_MS` in `types.ts`
  must match the `172800000` in the rules.
- Joining mid-game works: anyone who opens a room link gets the join prompt, starts at 0 points and
  joins the clue-giver rotation.
- The clipboard API needs https, so invite-link copying falls back to `execCommand` when testing
  over a LAN address (`copyText` in `utils/utils.ts`).
