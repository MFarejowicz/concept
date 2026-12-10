# glyph

a party game of guessing ideas from pictures. one player secretly picks a word or phrase and
places markers on a shared board of pictograms; everyone else races to guess it.

## directory

- `layout.tsx` = root layout
- `page.tsx` = landing; pick a name, host a game or join one by code
- `room/[code]` = a game room
  - `components/lobby` = waiting room; host starts the game
  - `components/game` = the in-game screen, composed of:
    - `round-header` = room code, round, whose turn, host controls
    - `clue-choice` = clue giver secretly picks 1 of 3 clues
    - `marker-tray` = clue giver's pins and dots
    - `board` = the pictogram board
    - `clue-summary` = readable list of what's been marked
    - `guess-feed` = guesses, and the clue giver's correct / close / way off marks
    - `reveal` = end of round
    - `scoreboard`
- `data/glyphs.ts` = every picture on the board (react-icons) and what it can mean
- `data/clues.ts` = clue words, split by difficulty
- `data/markers.ts` = marker colors
- `utils/db-utils.ts` = all firebase writes
- `hooks` = firebase subscriptions (room, clue giver secret, presence)

## how a game flows

1. the host creates a room (`rooms/{code}`); others join with the 4 letter code or invite link
2. the host starts the game and a random online player becomes the clue giver
3. the clue giver's client deals 3 clue options into `secrets/{code}`, which database rules only
   let the current clue giver read, then they pick one
4. they place pins (one per color) and dots on the board; guessers type into the feed
5. the clue giver marks guesses close / way off; marking one correct gives that player 1 point
   and reveals the clue
6. the clue giver (or host) starts the next round; turns rotate in join order, skipping anyone
   who is offline

## firebase setup

1. create a firebase project and add a web app
2. **build -> authentication**: enable the **anonymous** sign-in provider
3. **build -> realtime database**: create a database, then paste `database.rules.json` into the
   rules tab and publish
4. copy the web app's config into `src/app/firebase.ts`
5. if deploying, add your vercel domain under authentication -> settings -> authorized domains

## getting started

```bash
npm install
npm run dev
```

open [http://localhost:3000](http://localhost:3000). to play against yourself locally, use a
normal window and a private window (each gets its own anonymous user).

## credits

icons from [game-icons.net](https://game-icons.net) (cc by 3.0) and
[phosphor icons](https://phosphoricons.com) (mit), via react-icons.
