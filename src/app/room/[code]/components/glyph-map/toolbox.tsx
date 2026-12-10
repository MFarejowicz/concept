import classNames from "classnames";
import { RefObject, useCallback, useEffect, useState } from "react";
import { PiEraserBold } from "react-icons/pi";
import PieceMark from "@/app/common/piece";
import { MARKER_GROUPS } from "@/app/data/markers";
import { MAX_DOTS_PER_GROUP, Piece } from "@/app/types";
import { DragSource } from "./use-token-drag";

import styles from "./glyph-map.module.css";

interface Props {
  toolboxRef: RefObject<HTMLDivElement | null>;
  pieces: Piece[];
  onStartDrag: (e: React.PointerEvent<HTMLElement>, source: DragSource) => void;
  onClear: () => void;
}

// The clue giver's markers, floating over the map. Drag one out to place it,
// drag a placed one back in to remove it.
export default function Toolbox({ toolboxRef, pieces, onStartDrag, onClear }: Props) {
  const [confirmingClear, setConfirmingClear] = useState(false);

  // the clear button asks once, then forgets after a moment
  useEffect(() => {
    if (!confirmingClear) return;
    const timeout = window.setTimeout(() => setConfirmingClear(false), 3000);
    return () => window.clearTimeout(timeout);
  }, [confirmingClear]);

  const handleClear = useCallback(() => {
    if (confirmingClear) {
      setConfirmingClear(false);
      onClear();
    } else {
      setConfirmingClear(true);
    }
  }, [confirmingClear, onClear]);

  return (
    <div
      ref={toolboxRef}
      className={styles.toolbox}
      // pressing the toolbox itself shouldn't pan the map underneath
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className={styles.toolGroups}>
        {MARKER_GROUPS.map((group) => {
          const groupPieces = pieces.filter((p) => p.group === group.index);
          const pinPlaced = groupPieces.some((p) => p.kind === "PIN");
          const dotsLeft = MAX_DOTS_PER_GROUP - groupPieces.filter((p) => p.kind === "DOT").length;

          return (
            <div key={group.index} className={styles.toolGroup} title={group.label}>
              <span
                className={classNames(styles.tool, { [styles.toolEmpty]: pinPlaced })}
                title={pinPlaced ? `${group.label} pin is on the map` : `${group.label} pin`}
                onPointerDown={
                  pinPlaced ? undefined : (e) => onStartDrag(e, { group: group.index, kind: "PIN" })
                }
              >
                <PieceMark group={group.index} kind="PIN" size="large" />
              </span>
              <span
                className={classNames(styles.tool, { [styles.toolEmpty]: dotsLeft <= 0 })}
                title={`${dotsLeft} ${group.label} dots left`}
                onPointerDown={
                  dotsLeft <= 0
                    ? undefined
                    : (e) => onStartDrag(e, { group: group.index, kind: "DOT" })
                }
              >
                <PieceMark group={group.index} kind="DOT" size="large" />
                <span className={styles.dotsLeft}>{dotsLeft}</span>
              </span>
            </div>
          );
        })}
      </div>
      <button
        className={classNames(styles.clear, { [styles.clearConfirm]: confirmingClear })}
        onClick={handleClear}
        disabled={pieces.length === 0}
        title="clear every marker"
      >
        {confirmingClear ? "clear all?" : <PiEraserBold />}
      </button>
      <span className={styles.dropHint}>drop here to remove</span>
    </div>
  );
}
