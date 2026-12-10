import { RefObject, useCallback, useEffect, useRef } from "react";
import { BOARD_LAYOUT } from "@/app/data/board-layout";

// Where the map sits in the viewport: screen = map * scale + (x, y)
export interface Camera {
  x: number;
  y: number;
  scale: number;
}

const MAX_SCALE = 2.5;
// never start smaller than this, even if the whole map would fit
const MIN_START_SCALE = 0.6;
// how far a press can wander and still count as a tap
const TAP_SLOP = 6;
// momentum after a fling, per 16ms frame
const FRICTION = 0.93;

interface Options {
  viewportRef: RefObject<HTMLDivElement | null>;
  worldRef: RefObject<HTMLDivElement | null>;
  // a press that didn't move; target is what was pressed
  onTap: (target: EventTarget | null) => void;
}

// Pan (drag in any direction), pinch / wheel zoom and fling momentum for the map.
// The camera lives in a ref and is written straight to the DOM, so panning
// never re-renders React.
export function useCamera({ viewportRef, worldRef, onTap }: Options) {
  const camera = useRef<Camera>({ x: 0, y: 0, scale: 1 });
  const initialized = useRef(false);
  const animation = useRef(0);
  // space at the top that something floats over (the clue giver's toolbox)
  const topInset = useRef(0);
  // things outside the map that track it, like tooltips
  const listeners = useRef(new Set<() => void>());

  const viewportSize = useCallback(() => {
    const el = viewportRef.current;
    return { width: el?.clientWidth ?? 0, height: el?.clientHeight ?? 0 };
  }, [viewportRef]);

  const fitScale = useCallback(() => {
    const { width, height } = viewportSize();
    return Math.min(width / BOARD_LAYOUT.width, height / BOARD_LAYOUT.height);
  }, [viewportSize]);

  // keep at least half the viewport over the map, and the zoom in range
  const clamp = useCallback(
    (next: Camera): Camera => {
      const { width, height } = viewportSize();
      const scale = Math.min(MAX_SCALE, Math.max(fitScale() * 0.8, next.scale));
      const w = BOARD_LAYOUT.width * scale;
      const h = BOARD_LAYOUT.height * scale;
      return {
        scale,
        x: Math.min(width / 2, Math.max(width / 2 - w, next.x)),
        y: Math.min(height / 2, Math.max(height / 2 - h, next.y)),
      };
    },
    [fitScale, viewportSize]
  );

  const apply = useCallback(
    (next: Camera) => {
      camera.current = clamp(next);
      const { x, y, scale } = camera.current;
      const world = worldRef.current;
      if (world) world.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
      listeners.current.forEach((listener) => listener());
    },
    [clamp, worldRef]
  );

  const onCameraChange = useCallback((listener: () => void) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const stopAnimation = useCallback(() => cancelAnimationFrame(animation.current), []);

  const panBy = useCallback(
    (dx: number, dy: number) => {
      const c = camera.current;
      apply({ ...c, x: c.x + dx, y: c.y + dy });
    },
    [apply]
  );

  // zoom by a factor while keeping the map point under (px, py) in place
  const zoomAt = useCallback(
    (factor: number, px: number, py: number) => {
      const c = camera.current;
      const scale = clamp({ ...c, scale: c.scale * factor }).scale;
      const ratio = scale / c.scale;
      apply({ scale, x: px - (px - c.x) * ratio, y: py - (py - c.y) * ratio });
    },
    [apply, clamp]
  );

  const animateTo = useCallback(
    (target: Camera, duration = 220) => {
      stopAnimation();
      const from = camera.current;
      const to = clamp(target);
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const ease = 1 - (1 - t) ** 3;
        apply({
          x: from.x + (to.x - from.x) * ease,
          y: from.y + (to.y - from.y) * ease,
          scale: from.scale + (to.scale - from.scale) * ease,
        });
        if (t < 1) animation.current = requestAnimationFrame(step);
      };
      animation.current = requestAnimationFrame(step);
    },
    [apply, clamp, stopAnimation]
  );

  const zoomButton = useCallback(
    (factor: number) => {
      const { width, height } = viewportSize();
      const c = camera.current;
      const scale = clamp({ ...c, scale: c.scale * factor }).scale;
      const ratio = scale / c.scale;
      animateTo({
        scale,
        x: width / 2 - (width / 2 - c.x) * ratio,
        y: height / 2 - (height / 2 - c.y) * ratio,
      });
    },
    [animateTo, clamp, viewportSize]
  );

  // the whole map in the space below topInset, or minScale if that's bigger
  const fitCamera = useCallback(
    (minScale = 0): Camera => {
      const { width, height } = viewportSize();
      const inset = topInset.current;
      const room = height - inset;
      const fitted = Math.min(width / BOARD_LAYOUT.width, room / BOARD_LAYOUT.height);
      const scale = Math.min(MAX_SCALE, Math.max(fitted, minScale));
      const w = BOARD_LAYOUT.width * scale;
      const h = BOARD_LAYOUT.height * scale;
      // center what fits, otherwise start from the top-left corner
      return {
        scale,
        x: w <= width ? (width - w) / 2 : 0,
        y: inset + (h <= room ? (room - h) / 2 : 0),
      };
    },
    [viewportSize]
  );

  // Reserve space at the top. If the map's top edge is showing, slide it
  // down so the first row isn't hidden underneath.
  const setTopInset = useCallback(
    (inset: number) => {
      topInset.current = inset;
      const c = camera.current;
      if (initialized.current && c.y > -8 && c.y < inset) animateTo({ ...c, y: inset });
    },
    [animateTo]
  );

  const fit = useCallback(() => animateTo(fitCamera()), [animateTo, fitCamera]);

  // map coordinates for a point on screen
  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = viewportRef.current!.getBoundingClientRect();
      const c = camera.current;
      return { x: (clientX - rect.left - c.x) / c.scale, y: (clientY - rect.top - c.y) / c.scale };
    },
    [viewportRef]
  );

  // first layout, and keep the map in bounds when the viewport resizes
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === 0) return;
      if (!initialized.current) {
        initialized.current = true;
        apply(fitCamera(MIN_START_SCALE));
      } else {
        apply(camera.current);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [apply, fitCamera, viewportRef]);

  // wheel zoom; React's wheel listener is passive, so this one is attached by hand
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      stopAnimation();
      const rect = el.getBoundingClientRect();
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      // trackpad pinches arrive as ctrl+wheel with small deltas
      const speed = e.ctrlKey ? 0.01 : 0.0015;
      zoomAt(Math.exp(-delta * speed), e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [stopAnimation, viewportRef, zoomAt]);

  // ---------- pointer gestures ----------

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const press = useRef<{ x: number; y: number; target: EventTarget | null; moved: boolean } | null>(
    null
  );
  const velocity = useRef({ x: 0, y: 0, t: 0 });

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      stopAnimation();
      e.currentTarget.setPointerCapture(e.pointerId);
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      velocity.current = { x: 0, y: 0, t: performance.now() };

      if (pointers.current.size === 1) {
        press.current = { x: e.clientX, y: e.clientY, target: e.target, moved: false };
      } else if (press.current) {
        // a second finger means pinching, never a tap
        press.current.moved = true;
      }
    },
    [stopAnimation]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const prev = pointers.current.get(e.pointerId);
      if (!prev) return;
      const next = { x: e.clientX, y: e.clientY };

      if (pointers.current.size === 1) {
        const p = press.current;
        if (p && !p.moved && Math.hypot(next.x - p.x, next.y - p.y) > TAP_SLOP) p.moved = true;
        if (p?.moved) {
          const dx = next.x - prev.x;
          const dy = next.y - prev.y;
          panBy(dx, dy);
          // smoothed velocity in px/ms for the fling
          const now = performance.now();
          const dt = Math.max(1, now - velocity.current.t);
          velocity.current = {
            x: velocity.current.x * 0.6 + (dx / dt) * 0.4,
            y: velocity.current.y * 0.6 + (dy / dt) * 0.4,
            t: now,
          };
        }
      } else if (pointers.current.size === 2) {
        const other = [...pointers.current.entries()].find(([id]) => id !== e.pointerId)![1];
        const rect = viewportRef.current!.getBoundingClientRect();
        const oldMid = { x: (prev.x + other.x) / 2, y: (prev.y + other.y) / 2 };
        const newMid = { x: (next.x + other.x) / 2, y: (next.y + other.y) / 2 };
        const oldDist = Math.hypot(prev.x - other.x, prev.y - other.y) || 1;
        const newDist = Math.hypot(next.x - other.x, next.y - other.y) || 1;
        zoomAt(newDist / oldDist, newMid.x - rect.left, newMid.y - rect.top);
        panBy(newMid.x - oldMid.x, newMid.y - oldMid.y);
      }

      pointers.current.set(e.pointerId, next);
    },
    [panBy, viewportRef, zoomAt]
  );

  const fling = useCallback(() => {
    let { x: vx, y: vy } = velocity.current;
    // a pause before letting go means no fling
    if (performance.now() - velocity.current.t > 80 || Math.hypot(vx, vy) < 0.15) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = now - last;
      last = now;
      panBy(vx * dt, vy * dt);
      const decay = FRICTION ** (dt / 16);
      vx *= decay;
      vy *= decay;
      if (Math.hypot(vx, vy) > 0.02) animation.current = requestAnimationFrame(step);
    };
    animation.current = requestAnimationFrame(step);
  }, [panBy]);

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!pointers.current.delete(e.pointerId)) return;
      const remaining = pointers.current.size;

      if (remaining === 0) {
        const p = press.current;
        press.current = null;
        if (p && !p.moved && e.type === "pointerup") onTap(p.target);
        else if (p?.moved) fling();
      } else {
        // lifting one finger of a pinch carries on as a pan, without a jump
        velocity.current = { x: 0, y: 0, t: performance.now() };
      }
    },
    [fling, onTap]
  );

  return {
    camera,
    screenToWorld,
    panBy,
    zoomIn: () => zoomButton(1.4),
    zoomOut: () => zoomButton(1 / 1.4),
    fit,
    setTopInset,
    onCameraChange,
    gestureHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
    },
  };
}
