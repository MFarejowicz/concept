export type RoomStatus = "LOBBY" | "PLAYING";
export type RoundPhase = "CHOOSING" | "CLUING" | "REVEALED";
export type PieceKind = "PIN" | "DOT";
export type Feedback = "CORRECT" | "CLOSE" | "OFF";
export type Difficulty = "EASY" | "MEDIUM" | "HARD";

export interface Player {
  id: string;
  name: string;
  color: string;
  score: number;
  joinedAt: number;
  online: boolean;
}

// A marker placed on the map by the clue giver. Pins mark the
// idea for a group, dots add detail to that group's idea.
export interface Piece {
  id: string;
  group: number;
  kind: PieceKind;
  // center of the marker in map units (see data/board-layout.ts)
  x: number;
  y: number;
  // the picture it overlaps most; missing when dropped in open space
  glyph?: string;
  placedAt: number;
}

export interface Guess {
  id: string;
  playerID: string;
  text: string;
  createdAt: number;
  feedback: Feedback | null;
}

export interface Round {
  id: string;
  number: number;
  clueGiverID: string;
  phase: RoundPhase;
  startedAt: number;
  // firebase drops empty objects and nulls, so these may be missing
  pieces?: Record<string, Piece>;
  guesses?: Record<string, Guess>;
  winnerID?: string | null;
  revealedClue?: ClueOption | null;
}

export interface Room {
  code: string;
  hostID: string;
  createdAt: number;
  status: RoomStatus;
  players?: Record<string, Player>;
  round?: Round | null;
  usedClues?: Record<string, boolean>;
}

export interface ClueOption {
  text: string;
  difficulty: Difficulty;
}

// Stored apart from the room so only the clue giver can read it
// (see database.rules.json)
export interface Secret {
  roundID: string;
  options: ClueOption[];
  clue?: ClueOption | null;
}

export const NAME_KEY = "glyph_name";
// rooms nobody has touched in this long get deleted (keep in sync with database.rules.json)
export const ROOM_TTL_MS = 48 * 60 * 60 * 1000;
export const MAX_DOTS_PER_GROUP = 10;
