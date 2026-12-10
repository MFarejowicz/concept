import {
  child,
  endAt,
  get,
  increment,
  limitToFirst,
  onValue,
  orderByValue,
  push,
  query,
  ref,
  remove,
  serverTimestamp,
  set,
  update,
} from "firebase/database";
import { findGlyphUnder } from "@/app/data/board-layout";
import { database } from "@/app/firebase";
import {
  ClueOption,
  Feedback,
  Guess,
  MAX_DOTS_PER_GROUP,
  Piece,
  PieceKind,
  Player,
  Room,
  ROOM_TTL_MS,
  Round,
  Secret,
} from "@/app/types";
import {
  clueKey,
  generateRoomCode,
  getNextClueGiverID,
  getOnlinePlayers,
  getPlayers,
  pickClueOptions,
  pickPlayerColor,
  randomItem,
} from "@/app/utils/utils";

export const roomRef = (code: string) => ref(database, `rooms/${code}`);
export const secretRef = (code: string) => ref(database, `secrets/${code}`);
// last activity per room, kept apart from rooms so cleanup can scan it cheaply
export const activityRef = (code: string) => ref(database, `activity/${code}`);

// ---------- activity & cleanup ----------

// fire-and-forget; a missed touch only matters if a room sits idle for days
export function touchRoom(code: string) {
  set(activityRef(code), serverTimestamp()).catch((e) => console.log("Error touching room: ", e));
}

// small buffer so a skewed client clock can't trip the database rule
const CLEANUP_MARGIN_MS = 10 * 60 * 1000;
const CLEANUP_BATCH_SIZE = 25;

// Deletes rooms that have been idle longer than ROOM_TTL_MS. Runs opportunistically
// from the landing page, so there's no server or scheduler to maintain.
export async function cleanupStaleRooms() {
  // .info paths can't be read with get(), only with a listener
  const offset = await new Promise<number>((resolve) =>
    onValue(ref(database, ".info/serverTimeOffset"), (snap) => resolve(snap.val() ?? 0), {
      onlyOnce: true,
    })
  );
  const serverNow = Date.now() + offset;
  const cutoff = serverNow - ROOM_TTL_MS - CLEANUP_MARGIN_MS;

  const stale = await get(
    query(ref(database, "activity"), orderByValue(), endAt(cutoff), limitToFirst(CLEANUP_BATCH_SIZE))
  );
  if (!stale.exists()) return 0;

  const updates: Record<string, null> = {};
  stale.forEach((room) => {
    updates[`rooms/${room.key}`] = null;
    updates[`secrets/${room.key}`] = null;
    updates[`activity/${room.key}`] = null;
  });
  // one atomic write; rules see the pre-delete activity time for each secret
  await update(ref(database), updates);
  return stale.size;
}

// ---------- rooms & players ----------

interface CreateRoomParams {
  userID: string;
  name: string;
}
export async function createRoom({ userID, name }: CreateRoomParams) {
  // codes are short, so make sure we don't collide with a live room
  let code = generateRoomCode();
  for (let attempts = 0; attempts < 10; attempts++) {
    const existing = await get(roomRef(code));
    if (!existing.exists()) break;
    code = generateRoomCode();
  }

  const now = Date.now();
  const host: Player = {
    id: userID,
    name,
    color: pickPlayerColor([]),
    score: 0,
    joinedAt: now,
    online: true,
  };
  const room: Room = {
    code,
    hostID: userID,
    createdAt: now,
    status: "LOBBY",
    players: { [userID]: host },
  };

  await update(ref(database), {
    [`rooms/${code}`]: room,
    [`activity/${code}`]: serverTimestamp(),
  });
  return code;
}

export async function roomExists(code: string) {
  const snapshot = await get(child(roomRef(code), "code"));
  return snapshot.exists();
}

interface JoinRoomParams {
  room: Room;
  userID: string;
  name: string;
}
export async function joinRoom({ room, userID, name }: JoinRoomParams) {
  touchRoom(room.code);

  const existing = room.players?.[userID];
  if (existing) {
    await update(child(roomRef(room.code), `players/${userID}`), { name, online: true });
    return;
  }

  const player: Player = {
    id: userID,
    name,
    color: pickPlayerColor(getPlayers(room)),
    score: 0,
    joinedAt: Date.now(),
    online: true,
  };
  await set(child(roomRef(room.code), `players/${userID}`), player);
}

export async function renamePlayer(code: string, userID: string, name: string) {
  await set(child(roomRef(code), `players/${userID}/name`), name);
}

export async function removePlayer(code: string, userID: string) {
  await remove(child(roomRef(code), `players/${userID}`));
}

// ---------- game flow ----------

function newRound(number: number, clueGiverID: string): Round {
  return {
    id: push(ref(database, "ids")).key ?? `${Date.now()}`,
    number,
    clueGiverID,
    phase: "CHOOSING",
    startedAt: Date.now(),
  };
}

export async function startGame(room: Room) {
  const online = getOnlinePlayers(room);
  if (online.length === 0) return;

  const updates: Record<string, unknown> = {
    status: "PLAYING",
    round: newRound(1, randomItem(online).id),
  };
  // fresh scores for a fresh game
  for (const player of getPlayers(room)) {
    updates[`players/${player.id}/score`] = 0;
  }
  await update(roomRef(room.code), updates);
  touchRoom(room.code);
}

export async function startNextRound(room: Room) {
  const nextID = getNextClueGiverID(room);
  if (!nextID) return;
  await set(child(roomRef(room.code), "round"), newRound((room.round?.number ?? 0) + 1, nextID));
  touchRoom(room.code);
}

export async function endGame(room: Room) {
  await update(roomRef(room.code), { status: "LOBBY", round: null });
}

// ---------- clue giver secrets ----------

export async function dealClueOptions(room: Room, round: Round) {
  const secret: Secret = {
    roundID: round.id,
    options: pickClueOptions(room.usedClues),
    clue: null,
  };
  await set(secretRef(room.code), secret);
}

export async function chooseClue(code: string, clue: ClueOption) {
  await set(child(secretRef(code), "clue"), clue);
  await set(child(roomRef(code), "round/phase"), "CLUING");
}

// Ends the round and makes the clue public. Pass a guess to award its player.
interface RevealRoundParams {
  code: string;
  clue: ClueOption | null;
  winningGuess?: Guess;
}
export async function revealRound({ code, clue, winningGuess }: RevealRoundParams) {
  const updates: Record<string, unknown> = {
    "round/phase": "REVEALED",
    "round/revealedClue": clue,
    "round/winnerID": winningGuess?.playerID ?? null,
  };
  if (clue) {
    updates[`usedClues/${clueKey(clue.text)}`] = true;
  }
  if (winningGuess) {
    updates[`round/guesses/${winningGuess.id}/feedback`] = "CORRECT";
    updates[`players/${winningGuess.playerID}/score`] = increment(1);
  }
  await update(roomRef(code), updates);
}

// ---------- pieces ----------

const piecesPath = (code: string) => child(roomRef(code), "round/pieces");

interface PlacePieceParams {
  code: string;
  round: Round;
  group: number;
  kind: PieceKind;
  x: number;
  y: number;
}
// Drops a new marker from the toolbox onto the map
export async function placePiece({ code, round, group, kind, x, y }: PlacePieceParams) {
  const pieces = Object.values(round.pieces ?? {}).filter(
    (p) => p.group === group && p.kind === kind
  );
  // each group has one pin and MAX_DOTS_PER_GROUP dots
  if (pieces.length >= (kind === "PIN" ? 1 : MAX_DOTS_PER_GROUP)) return false;

  const id = push(piecesPath(code)).key;
  if (!id) return false;
  const piece: Piece = {
    id,
    group,
    kind,
    ...roundPosition(x, y),
    placedAt: Date.now(),
  };
  const glyph = findGlyphUnder(kind, piece.x, piece.y);
  if (glyph) piece.glyph = glyph;

  await set(child(piecesPath(code), id), piece);
  return true;
}

// Moves a marker that's already on the map; it lands on top of the others
export async function movePiece(code: string, piece: Piece, x: number, y: number) {
  const position = roundPosition(x, y);
  await update(child(piecesPath(code), piece.id), {
    ...position,
    glyph: findGlyphUnder(piece.kind, position.x, position.y),
    placedAt: Date.now(),
  });
}

export async function removePiece(code: string, pieceID: string) {
  await remove(child(piecesPath(code), pieceID));
}

export async function clearPieces(code: string) {
  await remove(piecesPath(code));
}

const roundPosition = (x: number, y: number) => ({
  x: Math.round(x * 10) / 10,
  y: Math.round(y * 10) / 10,
});

// ---------- guesses ----------

export async function submitGuess(code: string, playerID: string, text: string) {
  const guessesRef = child(roomRef(code), "round/guesses");
  const newRef = push(guessesRef);
  if (!newRef.key) return;
  const guess: Guess = {
    id: newRef.key,
    playerID,
    text,
    createdAt: Date.now(),
    feedback: null,
  };
  await set(newRef, guess);
}

export async function setGuessFeedback(code: string, guessID: string, feedback: Feedback | null) {
  await set(child(roomRef(code), `round/guesses/${guessID}/feedback`), feedback);
}
