import { child, get, increment, push, ref, remove, set, update } from "firebase/database";
import { database } from "@/app/firebase";
import {
  ClueOption,
  Feedback,
  Guess,
  MAX_DOTS_PER_GROUP,
  Piece,
  Player,
  Room,
  Round,
  Secret,
  Tool,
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

  await set(roomRef(code), room);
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
}

export async function startNextRound(room: Room) {
  const nextID = getNextClueGiverID(room);
  if (!nextID) return;
  await set(child(roomRef(room.code), "round"), newRound((room.round?.number ?? 0) + 1, nextID));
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

interface PlacePieceParams {
  code: string;
  round: Round;
  tool: Tool;
  glyph: string;
}
export async function placePiece({ code, round, tool, glyph }: PlacePieceParams) {
  const piecesRef = child(roomRef(code), "round/pieces");
  const pieces = Object.values(round.pieces ?? {});
  const updates: Record<string, unknown> = {};

  if (tool.kind === "PIN") {
    // each group only has one pin, so placing it again moves it
    for (const piece of pieces) {
      if (piece.kind === "PIN" && piece.group === tool.group) {
        updates[piece.id] = null;
      }
    }
  } else {
    const dots = pieces.filter((p) => p.kind === "DOT" && p.group === tool.group);
    if (dots.length >= MAX_DOTS_PER_GROUP) return false;
  }

  const id = push(piecesRef).key;
  if (!id) return false;
  const piece: Piece = { id, group: tool.group, kind: tool.kind, glyph, placedAt: Date.now() };
  updates[id] = piece;

  await update(piecesRef, updates);
  return true;
}

export async function removePiece(code: string, pieceID: string) {
  await remove(child(roomRef(code), `round/pieces/${pieceID}`));
}

export async function clearGroup(code: string, round: Round, group: number) {
  const updates: Record<string, null> = {};
  for (const piece of Object.values(round.pieces ?? {})) {
    if (piece.group === group) updates[piece.id] = null;
  }
  await update(child(roomRef(code), "round/pieces"), updates);
}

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
