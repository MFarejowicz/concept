import classNames from "classnames";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useMemo, useState } from "react";
import GlyphImage from "@/app/common/glyph-tile";
import PieceMark from "@/app/common/piece";
import { Glyph, GLYPH_SECTIONS, GLYPHS_BY_ID } from "@/app/data/glyphs";
import { Room, Round, Tool } from "@/app/types";
import { groupPiecesByGlyph, placePiece, PiecesOnGlyph, removePiece } from "@/app/utils";

import styles from "./board.module.css";

interface Props {
  room: Room;
  round: Round;
  tool: Tool;
  canPlace: boolean;
}

export default function Board({ room, round, tool, canPlace }: Props) {
  const [inspectedID, setInspectedID] = useState<string | null>(null);
  const piecesByGlyph = useMemo(() => groupPiecesByGlyph(round.pieces), [round.pieces]);

  const inspected = inspectedID ? GLYPHS_BY_ID[inspectedID] : null;

  const handleTile = useCallback(
    (glyph: Glyph) => {
      setInspectedID(glyph.id);
      if (canPlace) {
        placePiece({ code: room.code, round, tool, glyph: glyph.id });
      }
    },
    [canPlace, room.code, round, tool]
  );

  const handleRemove = useCallback(
    (e: React.MouseEvent, pieceID: string) => {
      if (!canPlace) return;
      e.stopPropagation();
      removePiece(room.code, pieceID);
    },
    [canPlace, room.code]
  );

  return (
    <div className={styles.wrapper}>
      <div className={styles.caption}>
        {inspected ? (
          <>
            <span className={styles.captionGlyph}>
              <GlyphImage glyph={inspected} />
            </span>
            <span>{inspected.label}</span>
          </>
        ) : (
          <span className="muted">
            {canPlace
              ? "click a picture to place the selected marker. click a marker to remove it."
              : "hover or tap a picture to see what it can mean"}
          </span>
        )}
      </div>

      <div className={classNames(styles.board, { [styles.placing]: canPlace })}>
        {GLYPH_SECTIONS.map((section) => (
          <section key={section.id} className={styles.section}>
            <h3 className={styles.sectionLabel}>{section.label}</h3>
            <div className={styles.tiles}>
              {section.glyphs.map((glyph) => (
                <Tile
                  key={glyph.id}
                  glyph={glyph}
                  pieces={piecesByGlyph[glyph.id]}
                  canPlace={canPlace}
                  onClick={handleTile}
                  onHover={setInspectedID}
                  onRemove={handleRemove}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

interface TileProps {
  glyph: Glyph;
  pieces?: PiecesOnGlyph;
  canPlace: boolean;
  onClick: (glyph: Glyph) => void;
  onHover: (glyphID: string) => void;
  onRemove: (e: React.MouseEvent, pieceID: string) => void;
}

function Tile({ glyph, pieces, canPlace, onClick, onHover, onRemove }: TileProps) {
  const hasPieces = !!pieces && (pieces.pins.length > 0 || pieces.dots.length > 0);

  return (
    <div
      role="button"
      tabIndex={0}
      title={glyph.label}
      className={classNames(styles.tile, "no-select", { [styles.marked]: hasPieces })}
      onClick={() => onClick(glyph)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick(glyph);
        }
      }}
      onMouseEnter={() => onHover(glyph.id)}
    >
      <GlyphImage glyph={glyph} />

      <span className={styles.pins}>
        <AnimatePresence>
          {pieces?.pins.map((pin) => (
            <motion.span
              key={pin.id}
              className={classNames(styles.pieceWrap, { [styles.removable]: canPlace })}
              initial={{ scale: 0, y: -8 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
              onClick={(e) => onRemove(e, pin.id)}
            >
              <PieceMark group={pin.group} kind="PIN" />
            </motion.span>
          ))}
        </AnimatePresence>
      </span>

      <span className={styles.dots}>
        <AnimatePresence>
          {pieces?.dots.map((stack) => (
            <motion.span
              key={stack.group}
              className={classNames(styles.pieceWrap, { [styles.removable]: canPlace })}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
              // removes the most recently placed dot in the stack
              onClick={(e) => onRemove(e, stack.pieces[stack.pieces.length - 1].id)}
            >
              <PieceMark group={stack.group} kind="DOT" count={stack.pieces.length} />
            </motion.span>
          ))}
        </AnimatePresence>
      </span>
    </div>
  );
}
