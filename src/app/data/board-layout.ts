import { PieceKind } from "@/app/types";
import { Glyph, GLYPH_SECTIONS } from "./glyphs";
import { PIECE_SIZE } from "./markers";

// The map is laid out once in fixed units so every player sees each picture,
// and each marker, in exactly the same place. Players pan and zoom their own view.

export const TILE_SIZE = 56;
const TILE_GAP = 10;
const TILE_PITCH = TILE_SIZE + TILE_GAP;
const SECTION_COLUMNS = 5; // tiles per row inside a section
const MAP_COLUMNS = 4; // sections are stacked masonry-style into this many columns
const LABEL_HEIGHT = 26;
const SECTION_GAP = 34;
const MAP_PADDING = 40;

export interface TilePlacement {
  glyph: Glyph;
  x: number; // top-left corner
  y: number;
}

export interface SectionPlacement {
  id: string;
  label: string;
  x: number;
  y: number;
}

const sectionWidth = SECTION_COLUMNS * TILE_PITCH - TILE_GAP;

function buildLayout() {
  const tiles: TilePlacement[] = [];
  const sections: SectionPlacement[] = [];
  const columnHeights = new Array(MAP_COLUMNS).fill(MAP_PADDING);

  for (const section of GLYPH_SECTIONS) {
    // drop each section into the shortest column so the map stays roughly even
    const column = columnHeights.indexOf(Math.min(...columnHeights));
    const left = MAP_PADDING + column * (sectionWidth + SECTION_GAP);
    const top = columnHeights[column];

    sections.push({ id: section.id, label: section.label, x: left, y: top });
    section.glyphs.forEach((glyph, i) => {
      tiles.push({
        glyph,
        x: left + (i % SECTION_COLUMNS) * TILE_PITCH,
        y: top + LABEL_HEIGHT + Math.floor(i / SECTION_COLUMNS) * TILE_PITCH,
      });
    });

    const rows = Math.ceil(section.glyphs.length / SECTION_COLUMNS);
    columnHeights[column] = top + LABEL_HEIGHT + rows * TILE_PITCH - TILE_GAP + SECTION_GAP;
  }

  return {
    tiles,
    sections,
    width: MAP_PADDING * 2 + MAP_COLUMNS * sectionWidth + (MAP_COLUMNS - 1) * SECTION_GAP,
    height: Math.max(...columnHeights) - SECTION_GAP + MAP_PADDING,
  };
}

export const BOARD_LAYOUT = buildLayout();

export const TILES_BY_GLYPH_ID: Record<string, TilePlacement> = Object.fromEntries(
  BOARD_LAYOUT.tiles.map((tile) => [tile.glyph.id, tile])
);

// Which picture a marker centered at (x, y) counts for. Any overlap at all counts;
// when it touches several pictures, the one it covers most wins.
export function findGlyphUnder(kind: PieceKind, x: number, y: number): string | null {
  const half = PIECE_SIZE[kind] / 2;
  let best: { id: string; area: number } | null = null;

  for (const tile of BOARD_LAYOUT.tiles) {
    const overlapW = Math.min(x + half, tile.x + TILE_SIZE) - Math.max(x - half, tile.x);
    const overlapH = Math.min(y + half, tile.y + TILE_SIZE) - Math.max(y - half, tile.y);
    if (overlapW <= 0 || overlapH <= 0) continue;

    // pins are round, so a box overlap at the corner may not be a real one
    if (kind === "PIN") {
      const nearestX = Math.max(tile.x, Math.min(x, tile.x + TILE_SIZE));
      const nearestY = Math.max(tile.y, Math.min(y, tile.y + TILE_SIZE));
      if ((nearestX - x) ** 2 + (nearestY - y) ** 2 >= half * half) continue;
    }

    const area = overlapW * overlapH;
    if (!best || area > best.area) best = { id: tile.glyph.id, area };
  }
  return best?.id ?? null;
}
