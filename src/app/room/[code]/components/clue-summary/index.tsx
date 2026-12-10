import { useMemo } from "react";
import GlyphImage from "@/app/common/glyph-tile";
import PieceMark from "@/app/common/piece";
import { GLYPHS_BY_ID } from "@/app/data/glyphs";
import { MARKER_GROUPS } from "@/app/data/markers";
import { Round } from "@/app/types";

import styles from "./clue-summary.module.css";

interface Props {
  round: Round;
}

// A readable list of what's on the board, grouped by marker color
export default function ClueSummary({ round }: Props) {
  const groups = useMemo(() => {
    const pieces = Object.values(round.pieces ?? {}).sort((a, b) => a.placedAt - b.placedAt);
    return MARKER_GROUPS.map((group) => {
      const groupPieces = pieces.filter((p) => p.group === group.index);
      const pin = groupPieces.find((p) => p.kind === "PIN");
      // collapse repeated dots on one glyph into a count
      const dotCounts = new Map<string, number>();
      for (const piece of groupPieces) {
        if (piece.kind === "DOT") dotCounts.set(piece.glyph, (dotCounts.get(piece.glyph) ?? 0) + 1);
      }
      return { group, pin, dots: [...dotCounts.entries()] };
    }).filter(({ pin, dots }) => pin || dots.length > 0);
  }, [round.pieces]);

  if (round.phase === "CHOOSING") return null;

  return (
    <div className={styles.summary}>
      {groups.length === 0 ? (
        <p className="muted">no markers yet...</p>
      ) : (
        groups.map(({ group, pin, dots }) => (
          <div key={group.index} className={styles.row}>
            <PieceMark group={group.index} kind="PIN" />
            <div className={styles.glyphs}>
              {pin ? (
                <Chip glyphID={pin.glyph} strong />
              ) : (
                <span className="muted">(no pin)</span>
              )}
              {dots.map(([glyphID, count]) => (
                <Chip key={glyphID} glyphID={glyphID} count={count} />
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

function Chip({ glyphID, strong, count }: { glyphID: string; strong?: boolean; count?: number }) {
  const glyph = GLYPHS_BY_ID[glyphID];
  if (!glyph) return null;
  return (
    <span className={strong ? styles.chipStrong : styles.chip} title={glyph.label}>
      <span className={styles.chipIcon}>
        <GlyphImage glyph={glyph} />
      </span>
      {glyph.label.split(",")[0]}
      {count && count > 1 ? <span className="muted">×{count}</span> : null}
    </span>
  );
}
