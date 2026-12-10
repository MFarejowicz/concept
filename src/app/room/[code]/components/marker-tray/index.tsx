import classNames from "classnames";
import { useCallback } from "react";
import { PiEraserBold } from "react-icons/pi";
import PieceMark from "@/app/common/piece";
import { MARKER_GROUPS } from "@/app/data/markers";
import { MAX_DOTS_PER_GROUP, PieceKind, Room, Round, Tool } from "@/app/types";
import { clearGroup } from "@/app/utils";

import styles from "./marker-tray.module.css";

interface Props {
  room: Room;
  round: Round;
  tool: Tool;
  onSelectTool: (tool: Tool) => void;
}

// The clue giver's palette of markers. Pick one, then click the board.
export default function MarkerTray({ room, round, tool, onSelectTool }: Props) {
  const pieces = Object.values(round.pieces ?? {});

  const handleClear = useCallback(
    (group: number) => clearGroup(room.code, round, group),
    [room.code, round]
  );

  return (
    <div className={styles.tray}>
      {MARKER_GROUPS.map((group) => {
        const groupPieces = pieces.filter((p) => p.group === group.index);
        const pinPlaced = groupPieces.some((p) => p.kind === "PIN");
        const dotsLeft = MAX_DOTS_PER_GROUP - groupPieces.filter((p) => p.kind === "DOT").length;

        const isSelected = (kind: PieceKind) => tool.group === group.index && tool.kind === kind;

        return (
          <div key={group.index} className={styles.group}>
            <span className={styles.groupLabel}>{group.label}</span>
            <div className={styles.buttons}>
              <button
                className={classNames(styles.toolButton, { [styles.selected]: isSelected("PIN") })}
                onClick={() => onSelectTool({ group: group.index, kind: "PIN" })}
                title={pinPlaced ? "pin is placed; clicking the board moves it" : "place pin"}
              >
                <PieceMark group={group.index} kind="PIN" size="large" />
                {pinPlaced && <span className={styles.placedTick}>placed</span>}
              </button>
              <button
                className={classNames(styles.toolButton, { [styles.selected]: isSelected("DOT") })}
                onClick={() => onSelectTool({ group: group.index, kind: "DOT" })}
                disabled={dotsLeft <= 0}
                title={`${dotsLeft} dots left`}
              >
                <PieceMark group={group.index} kind="DOT" size="large" />
                <span className={styles.dotsLeft}>×{dotsLeft}</span>
              </button>
              <button
                className={styles.clearButton}
                onClick={() => handleClear(group.index)}
                disabled={groupPieces.length === 0}
                title={`clear ${group.label}`}
              >
                <PiEraserBold />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
