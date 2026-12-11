import classNames from "classnames";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PiArrowsOutSimpleBold, PiMinusBold, PiPlusBold } from "react-icons/pi";
import GlyphImage from "@/app/common/glyph-tile";
import PieceMark from "@/app/common/piece";
import { BOARD_LAYOUT, TILE_SIZE, TILES_BY_GLYPH_ID } from "@/app/data/board-layout";
import { Room, Round } from "@/app/types";
import { clearPieces, movePiece, placePiece, removePiece } from "@/app/utils";
import MapTooltip from "./map-tooltip";
import Toolbox from "./toolbox";
import { useCamera } from "./use-camera";
import { DragSource, DropTarget, ghostTransform, useTokenDrag } from "./use-token-drag";

import styles from "./glyph-map.module.css";

interface Props {
  room: Room;
  round: Round;
  canPlace: boolean;
}

const POP = { type: "spring", stiffness: 500, damping: 24 } as const;
const SLIDE = { type: "spring", stiffness: 260, damping: 30 } as const;

// The board as a map everyone can pan and zoom on their own. The clue giver
// drags markers on from a floating toolbox; everyone sees them land live.
export default function GlyphMap({ room, round, canPlace }: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const toolboxRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);

  // the how-to hint bows out after the first touch on the map
  const [showHint, setShowHint] = useState(true);

  // the picture whose meanings are showing; tapping it again or anywhere else closes it
  const [tipID, setTipID] = useState<string | null>(null);
  const tipTile = tipID ? TILES_BY_GLYPH_ID[tipID] : null;

  const handleTap = useCallback(
    (target: EventTarget | null) => {
      const tile = target instanceof Element ? target.closest("[data-glyph]") : null;
      const glyphID = tile?.getAttribute("data-glyph");
      setTipID(!glyphID || tipID === glyphID ? null : glyphID);
    },
    [tipID]
  );

  const closeTip = useCallback(() => setTipID(null), []);

  const {
    camera,
    screenToWorld,
    panBy,
    zoomIn,
    zoomOut,
    fit,
    setTopInset,
    onCameraChange,
    gestureHandlers,
  } = useCamera({ viewportRef, worldRef, onTap: handleTap });

  // keep the toolbox from covering pictures when fitting the map
  useEffect(() => {
    const toolbox = toolboxRef.current;
    const viewport = viewportRef.current;
    if (!canPlace || !toolbox || !viewport) return setTopInset(0);
    setTopInset(toolbox.getBoundingClientRect().bottom - viewport.getBoundingClientRect().top + 6);
  }, [canPlace, setTopInset]);

  // later markers draw on top
  const pieces = useMemo(
    () => Object.values(round.pieces ?? {}).sort((a, b) => a.placedAt - b.placedAt),
    [round.pieces]
  );
  const markedIDs = useMemo(() => new Set(pieces.map((p) => p.glyph)), [pieces]);

  const handleDrop = useCallback(
    (source: DragSource, target: DropTarget) => {
      if (!canPlace) return;
      const done = (p: Promise<unknown>) => p.catch((e) => console.error("Error moving marker: ", e));
      if (target.type === "toolbox") {
        if (source.piece) done(removePiece(room.code, source.piece.id));
      } else if (target.type === "map") {
        if (source.piece) done(movePiece(room.code, source.piece, target.x, target.y));
        else done(placePiece({ code: room.code, round, ...source, ...target }));
      }
      // dropped off the map: a new marker goes back, a placed one stays put
    },
    [canPlace, room.code, round]
  );

  const { drag, startDrag } = useTokenDrag({
    viewportRef,
    toolboxRef,
    ghostRef,
    camera,
    screenToWorld,
    panBy,
    onDrop: handleDrop,
  });

  const handleClear = useCallback(() => {
    clearPieces(room.code).catch((e) => console.error("Error clearing markers: ", e));
  }, [room.code]);

  return (
    <div
      ref={viewportRef}
      className={classNames(styles.viewport, "no-select")}
      {...gestureHandlers}
      onPointerDownCapture={() => setShowHint(false)}
    >
      <div
        ref={worldRef}
        className={styles.world}
        style={
          {
            width: BOARD_LAYOUT.width,
            height: BOARD_LAYOUT.height,
            "--tile-size": `${TILE_SIZE}px`,
          } as React.CSSProperties
        }
      >
        {BOARD_LAYOUT.sections.map((section) => (
          <h3
            key={section.id}
            className={styles.sectionLabel}
            style={{ left: section.x, top: section.y }}
          >
            {section.label}
          </h3>
        ))}

        {BOARD_LAYOUT.tiles.map(({ glyph, x, y }) => (
          <div
            key={glyph.id}
            data-glyph={glyph.id}
            className={classNames(styles.tile, {
              [styles.marked]: markedIDs.has(glyph.id),
              [styles.inspected]: tipID === glyph.id,
            })}
            style={{ left: x, top: y }}
          >
            <GlyphImage glyph={glyph} className={styles.glyph} />
          </div>
        ))}

        <AnimatePresence>
          {pieces.map((piece) => (
            <motion.div
              key={piece.id}
              data-piece={piece.id}
              className={classNames(styles.piece, {
                [styles.draggable]: canPlace,
                [styles.lifted]: drag?.piece?.id === piece.id,
              })}
              initial={{ scale: 0, left: piece.x, top: piece.y }}
              animate={{ scale: 1, left: piece.x, top: piece.y }}
              exit={{ scale: 0 }}
              // the clue giver's own drops land instantly; everyone else sees them slide
              transition={{ scale: POP, default: canPlace ? { duration: 0 } : SLIDE }}
              onPointerDown={
                canPlace
                  ? (e) => startDrag(e, { group: piece.group, kind: piece.kind, piece })
                  : undefined
              }
            >
              <span className={styles.pieceHit}>
                <PieceMark group={piece.group} kind={piece.kind} size="large" />
              </span>
            </motion.div>
          ))}
        </AnimatePresence>

      </div>

      {canPlace && (
        <Toolbox
          toolboxRef={toolboxRef}
          pieces={pieces}
          onStartDrag={startDrag}
          onClear={handleClear}
        />
      )}

      <AnimatePresence>
        {showHint && (
          <motion.div className={styles.caption} exit={{ opacity: 0 }}>
            {canPlace
              ? "drag markers onto the map, and back to remove them. tap a picture for its meanings."
              : "drag to look around. tap a picture for its meanings."}
          </motion.div>
        )}
      </AnimatePresence>

      <div className={styles.zoom} onPointerDown={(e) => e.stopPropagation()}>
        <button onClick={zoomIn} title="zoom in">
          <PiPlusBold />
        </button>
        <button onClick={zoomOut} title="zoom out">
          <PiMinusBold />
        </button>
        <button onClick={fit} title="show the whole map">
          <PiArrowsOutSimpleBold />
        </button>
      </div>

      {tipTile && (
        <MapTooltip
          key={tipTile.glyph.id}
          tile={tipTile}
          camera={camera}
          viewportRef={viewportRef}
          onCameraChange={onCameraChange}
          onClose={closeTip}
        />
      )}

      {drag &&
        createPortal(
          <div
            ref={ghostRef}
            className={styles.ghost}
            style={{ transform: ghostTransform(drag.x, drag.y, drag.scale) }}
          >
            <PieceMark group={drag.group} kind={drag.kind} size="large" />
          </div>,
          document.body
        )}
    </div>
  );
}
