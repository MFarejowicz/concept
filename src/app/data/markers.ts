import { PieceKind } from "@/app/types";

// The clue giver has one pin and a handful of dots in each group.
// Group 0 is the main idea, 1-4 are supporting ideas.
export interface MarkerGroup {
  index: number;
  label: string;
  symbol: string;
  color: string;
}

export const MARKER_GROUPS: MarkerGroup[] = [
  { index: 0, label: "main idea", symbol: "★", color: "#f17e33" },
  { index: 1, label: "idea 1", symbol: "1", color: "#3b82c4" },
  { index: 2, label: "idea 2", symbol: "2", color: "#9b5fc0" },
  { index: 3, label: "idea 3", symbol: "3", color: "#2aa198" },
  { index: 4, label: "idea 4", symbol: "4", color: "#e05a8a" },
];

// marker sizes in map units; a picture tile is TILE_SIZE (see board-layout.ts)
export const PIECE_SIZE: Record<PieceKind, number> = { PIN: 30, DOT: 18 };
