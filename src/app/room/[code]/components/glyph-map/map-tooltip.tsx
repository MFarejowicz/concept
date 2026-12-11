import { RefObject, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { TILE_SIZE, TilePlacement } from "@/app/data/board-layout";
import { Camera } from "./use-camera";

import styles from "./glyph-map.module.css";

// gap between the picture and the tooltip, and the closest it gets to the window edge
const GAP = 8;
const EDGE = 8;

interface Props {
  tile: TilePlacement;
  camera: RefObject<Camera>;
  viewportRef: RefObject<HTMLDivElement | null>;
  onCameraChange: (listener: () => void) => () => void;
  // its picture left the map's view, so the tooltip should go away
  onClose: () => void;
}

// A picture's meanings, drawn above the whole page so the map's edges can't cut
// it off. It follows its picture as the map moves, stays inside the window, and
// closes once the picture is panned out of view.
export default function MapTooltip({ tile, camera, viewportRef, onCameraChange, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const position = () => {
      const el = ref.current;
      const viewport = viewportRef.current?.getBoundingClientRect();
      if (!el || !viewport) return;
      const { x, y, scale } = camera.current;
      const centerX = viewport.left + x + (tile.x + TILE_SIZE / 2) * scale;
      const top = viewport.top + y + tile.y * scale;
      const bottom = top + TILE_SIZE * scale;

      const inView =
        centerX > viewport.left && centerX < viewport.right && bottom > viewport.top && top < viewport.bottom;
      if (!inView) return onClose();

      const width = el.offsetWidth;
      const height = el.offsetHeight;
      const left = Math.min(window.innerWidth - EDGE - width, Math.max(EDGE, centerX - width / 2));
      // above the picture, unless that would run off the top of the window
      const above = top - GAP - height >= EDGE;
      el.style.transform = `translate(${left}px, ${above ? top - GAP - height : bottom + GAP}px)`;
      // hidden until the first placement, so it never flashes in the corner
      el.style.visibility = "visible";
    };

    position();
    const stop = onCameraChange(position);
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    return () => {
      stop();
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
    };
  }, [camera, onCameraChange, onClose, tile, viewportRef]);

  return createPortal(
    <div ref={ref} data-tooltip className={styles.tooltip} style={{ visibility: "hidden" }}>
      {tile.glyph.label.split(",").map((meaning) => (
        <span key={meaning} className={styles.meaning}>
          {meaning.trim()}
        </span>
      ))}
    </div>,
    document.body
  );
}
