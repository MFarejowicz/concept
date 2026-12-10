import classNames from "classnames";
import { MARKER_GROUPS } from "@/app/data/markers";
import { PieceKind } from "@/app/types";

import styles from "./piece.module.css";

interface Props {
  group: number;
  kind: PieceKind;
  count?: number;
  size?: "small" | "large";
  className?: string;
}

// Visual for a marker: pins are round badges, dots are small squares
export default function PieceMark({ group, kind, count, size = "small", className }: Props) {
  const markerGroup = MARKER_GROUPS[group];

  return (
    <span
      className={classNames(styles.piece, className, {
        [styles.pin]: kind === "PIN",
        [styles.dot]: kind === "DOT",
        [styles.large]: size === "large",
      })}
      style={{ "--piece-color": markerGroup.color } as React.CSSProperties}
    >
      {kind === "PIN" && markerGroup.symbol}
      {kind === "DOT" && count && count > 1 ? <span className={styles.count}>{count}</span> : null}
    </span>
  );
}
