import { RefObject, useCallback, useEffect, useRef, useState } from "react";
import { BOARD_LAYOUT } from "@/app/data/board-layout";
import { Piece, PieceKind } from "@/app/types";
import { Camera } from "./use-camera";

// What's being dragged: a fresh marker from the toolbox, or one already on the map
export interface DragSource {
  group: number;
  kind: PieceKind;
  piece?: Piece;
}

export interface DragState extends DragSource {
  // ghost center on screen when the drag started, and the map zoom to draw it at
  x: number;
  y: number;
  scale: number;
}

export type DropTarget = { type: "toolbox" } | { type: "map"; x: number; y: number } | { type: "off" };

// on touch, the marker rides above the finger so it isn't hidden under it
const TOUCH_LIFT = 22;
// how far a press has to move before it counts as a drag
const DRAG_SLOP = 4;
// dragging this close to a map edge scrolls the map
const EDGE = 40;
const EDGE_SPEED = 10;

interface Options {
  viewportRef: RefObject<HTMLDivElement | null>;
  toolboxRef: RefObject<HTMLDivElement | null>;
  ghostRef: RefObject<HTMLDivElement | null>;
  camera: RefObject<Camera>;
  screenToWorld: (clientX: number, clientY: number) => { x: number; y: number };
  panBy: (dx: number, dy: number) => void;
  onDrop: (source: DragSource, target: DropTarget) => void;
}

export const ghostTransform = (x: number, y: number, scale: number) =>
  `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale * 1.12})`;

const contains = (rect: DOMRect | undefined, x: number, y: number) =>
  !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;

// Picks a marker up with a pointer and follows it with a floating ghost until it's let go.
// Moves are written straight to the ghost's style, so dragging never re-renders React.
export function useTokenDrag(options: Options) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const cleanupRef = useRef<() => void>(() => {});

  // the latest options, so a drag in progress sees fresh callbacks
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  useEffect(() => () => cleanupRef.current(), []);

  const startDrag = useCallback((e: React.PointerEvent<HTMLElement>, source: DragSource) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    cleanupRef.current();

    const { camera } = latest.current;
    const scale = camera.current.scale;
    const rect = e.currentTarget.getBoundingClientRect();
    const offset =
      e.pointerType === "touch"
        ? { x: 0, y: -TOUCH_LIFT }
        : { x: rect.left + rect.width / 2 - e.clientX, y: rect.top + rect.height / 2 - e.clientY };

    const pointerId = e.pointerId;
    const start = { x: e.clientX, y: e.clientY };
    let pointer = start;
    let center = { x: start.x + offset.x, y: start.y + offset.y };
    let moved = false;
    // edge scrolling waits until the marker has been well inside the map,
    // so picking one up from the toolbox at the top doesn't scroll right away
    let edgeArmed = false;

    setDrag({ ...source, x: center.x, y: center.y, scale });

    const setToolboxHover = (on: boolean) =>
      latest.current.toolboxRef.current?.toggleAttribute("data-drop-hover", on);

    const overToolbox = () => {
      const box = latest.current.toolboxRef.current?.getBoundingClientRect();
      return contains(box, pointer.x, pointer.y) || contains(box, center.x, center.y);
    };

    let frame = 0;
    const edgeScroll = () => {
      const vp = latest.current.viewportRef.current?.getBoundingClientRect();
      if (vp && moved) {
        const inside = contains(vp, center.x, center.y);
        const deep =
          center.x > vp.left + EDGE * 1.5 &&
          center.x < vp.right - EDGE * 1.5 &&
          center.y > vp.top + EDGE * 1.5 &&
          center.y < vp.bottom - EDGE * 1.5;
        if (deep) edgeArmed = true;
        if (edgeArmed && inside && !overToolbox()) {
          let dx = 0;
          let dy = 0;
          if (center.x < vp.left + EDGE) dx = EDGE_SPEED;
          else if (center.x > vp.right - EDGE) dx = -EDGE_SPEED;
          if (center.y < vp.top + EDGE) dy = EDGE_SPEED;
          else if (center.y > vp.bottom - EDGE) dy = -EDGE_SPEED;
          if (dx || dy) latest.current.panBy(dx, dy);
        }
      }
      frame = requestAnimationFrame(edgeScroll);
    };
    frame = requestAnimationFrame(edgeScroll);

    const handleMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      pointer = { x: ev.clientX, y: ev.clientY };
      if (!moved && Math.hypot(pointer.x - start.x, pointer.y - start.y) > DRAG_SLOP) moved = true;
      center = { x: pointer.x + offset.x, y: pointer.y + offset.y };
      const ghost = latest.current.ghostRef.current;
      if (ghost) ghost.style.transform = ghostTransform(center.x, center.y, scale);
      // only markers already on the map can be put back
      setToolboxHover(!!source.piece && overToolbox());
    };

    const handleEnd = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanupRef.current();
      setDrag(null);
      if (ev.type === "pointercancel" || !moved) return;

      const { viewportRef, screenToWorld, onDrop } = latest.current;
      if (overToolbox()) {
        onDrop(source, { type: "toolbox" });
      } else if (contains(viewportRef.current?.getBoundingClientRect(), center.x, center.y)) {
        const world = screenToWorld(center.x, center.y);
        onDrop(source, {
          type: "map",
          x: Math.min(BOARD_LAYOUT.width, Math.max(0, world.x)),
          y: Math.min(BOARD_LAYOUT.height, Math.max(0, world.y)),
        });
      } else {
        onDrop(source, { type: "off" });
      }
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleEnd);
    window.addEventListener("pointercancel", handleEnd);
    cleanupRef.current = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleEnd);
      window.removeEventListener("pointercancel", handleEnd);
      cancelAnimationFrame(frame);
      setToolboxHover(false);
      cleanupRef.current = () => {};
    };
  }, []);

  return { drag, startDrag };
}
