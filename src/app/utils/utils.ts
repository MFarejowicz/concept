import { CLUES, DIFFICULTIES } from "@/app/data/clues";
import { ClueOption, Piece, Player, Room } from "@/app/types";

// letters only, minus ones that are easy to mix up (I/O)
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const CODE_LENGTH = 4;

export function generateRoomCode() {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeCode(code: string) {
  return code
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, CODE_LENGTH);
}

export const PLAYER_COLORS = [
  "#e2574c",
  "#3b82c4",
  "#e0a526",
  "#4c9f70",
  "#9b5fc0",
  "#e57aa6",
  "#3fb0b0",
  "#8a6a4a",
  "#6b7bd6",
  "#c46b2d",
];

export function pickPlayerColor(players: Player[]) {
  const taken = new Set(players.map((p) => p.color));
  return PLAYER_COLORS.find((color) => !taken.has(color)) ?? randomItem(PLAYER_COLORS);
}

export function randomItem<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function clueKey(text: string) {
  // firebase keys can't contain . # $ [ ] /
  return text.toLowerCase().replace(/[.#$[\]/\s']+/g, "-");
}

// One option per difficulty, avoiding clues this room has already played
export function pickClueOptions(usedClues: Record<string, boolean> = {}): ClueOption[] {
  return DIFFICULTIES.map((difficulty) => {
    const unused = CLUES[difficulty].filter((text) => !usedClues[clueKey(text)]);
    const pool = unused.length > 0 ? unused : CLUES[difficulty];
    return { text: randomItem(pool), difficulty };
  });
}

export function getPlayers(room: Room | null | undefined) {
  return Object.values(room?.players ?? {})
    .filter((p) => !!p.id)
    .sort((a, b) => a.joinedAt - b.joinedAt);
}

export function getOnlinePlayers(room: Room | null | undefined) {
  return getPlayers(room).filter((p) => p.online);
}

// The host can drop off; if so the longest-tenured online player takes over
export function getEffectiveHostID(room: Room | null | undefined) {
  if (!room) return null;
  if (room.players?.[room.hostID]?.online) return room.hostID;
  return getOnlinePlayers(room)[0]?.id ?? room.hostID;
}

// Rotate through players in join order, skipping anyone offline
export function getNextClueGiverID(room: Room) {
  const players = getPlayers(room);
  const online = players.filter((p) => p.online);
  if (online.length === 0) return null;

  const currentID = room.round?.clueGiverID;
  const currentIndex = players.findIndex((p) => p.id === currentID);
  if (currentIndex === -1) return randomItem(online).id;

  for (let offset = 1; offset <= players.length; offset++) {
    const candidate = players[(currentIndex + offset) % players.length];
    if (candidate.online) return candidate.id;
  }
  return online[0].id;
}

export interface PiecesOnGlyph {
  pins: Piece[];
  // dots grouped by marker group, so a stack shows as one dot with a count
  dots: { group: number; pieces: Piece[] }[];
}

export function groupPiecesByGlyph(pieces: Record<string, Piece> = {}) {
  const byGlyph: Record<string, PiecesOnGlyph> = {};
  const sorted = Object.values(pieces).sort((a, b) => a.placedAt - b.placedAt);

  for (const piece of sorted) {
    const entry = (byGlyph[piece.glyph] ??= { pins: [], dots: [] });
    if (piece.kind === "PIN") {
      entry.pins.push(piece);
    } else {
      const stack = entry.dots.find((d) => d.group === piece.group);
      if (stack) stack.pieces.push(piece);
      else entry.dots.push({ group: piece.group, pieces: [piece] });
    }
  }

  for (const entry of Object.values(byGlyph)) {
    entry.pins.sort((a, b) => a.group - b.group);
    entry.dots.sort((a, b) => a.group - b.group);
  }
  return byGlyph;
}
