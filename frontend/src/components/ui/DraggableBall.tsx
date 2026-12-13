import { useEffect, useRef } from "react";
import { BallMark } from "./BallMark";

// The wordmark ball, draggable. Grab it, fling it: gravity, wall bounces
// and collisions with the page's UI elements (inputs, buttons, panel,
// title); spin follows horizontal velocity. Released slowly it simply
// drops. After 7 seconds without a grab it fades out and reappears in
// the wordmark. Reduced motion: static ball, no dragging.

const RADIUS = 17; // half of the rendered ball (~34px)
const GRAVITY = 900; // px/s²
const RESTITUTION = 0.8;
const BOUNCE_VN_MIN = 50; // below this normal velocity, rest instead of bounce
const IDLE_RESET_MS = 7_000;
const MAX_SPEED = 2000;
const VELOCITY_WINDOW_MS = 100;

interface Collider {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function DraggableBall() {
  const ref = useRef<HTMLSpanElement | null>(null);
  const pos = useRef({ x: 0, y: 0 });
  const vel = useRef({ x: 0, y: 0 });
  const rot = useRef(0);
  const mode = useRef<"idle" | "dragging" | "flying">("idle");
  const drag = useRef<{
    pointerId: number;
    offsetX: number;
    offsetY: number;
    originX: number;
    originY: number;
    points: { x: number; y: number; t: number }[];
  } | null>(null);
  const colliders = useRef<Collider[]>([]);
  const raf = useRef<number | null>(null);
  const fadeTimer = useRef<number | null>(null);
  const grabGeneration = useRef(0);
  const lastInteract = useRef(0);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    lastInteract.current = performance.now();

    // Idle watchdog: once settled and untouched for 7s, fade the ball
    // out and reset it into the wordmark. A grab cancels the fade.
    const watchdog = setInterval(() => {
      if (mode.current !== "idle") return;
      if (performance.now() - lastInteract.current < IDLE_RESET_MS) return;
      if (pos.current.x === 0 && pos.current.y === 0 && rot.current === 0)
        return;
      const el = ref.current;
      if (!el) return;
      const generation = grabGeneration.current;
      el.style.transition = "opacity 250ms ease";
      el.style.opacity = "0";
      fadeTimer.current = window.setTimeout(() => {
        fadeTimer.current = null;
        if (grabGeneration.current !== generation) return;
        if (mode.current !== "idle") return;
        pos.current = { x: 0, y: 0 };
        vel.current = { x: 0, y: 0 };
        rot.current = 0;
        applyTransform();
        el.style.opacity = "1";
        lastInteract.current = performance.now();
      }, 260);
    }, 500);

    return () => {
      clearInterval(watchdog);
      stopFlight();
      if (fadeTimer.current !== null) clearTimeout(fadeTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyTransform() {
    const el = ref.current;
    if (!el) return;
    el.style.transform = `translate(${pos.current.x}px, ${pos.current.y}px) rotate(${rot.current}deg)`;
  }

  function collectColliders() {
    const scope = document.querySelector("main");
    const el = ref.current;
    if (!scope || !el) return;

    // Layout origin (where the ball sits in the wordmark). Any element
    // containing that point must never be a collider — that is what put
    // invisible walls at the title block's edges (where RIO/TINTO start)
    // when h1/section rects were collected.
    const rect = el.getBoundingClientRect();
    const originX = rect.left + rect.width / 2 - pos.current.x;
    const originY = rect.top + rect.height / 2 - pos.current.y;

    // The wordmark letters themselves are colliders (per-character
    // ranges) — the ball bounces off glyphs, not the h1 block.
    const heading = scope.querySelector("h1");
    const letterRects: Collider[] = [];
    if (heading) {
      const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      let textNode = walker.nextNode() as Text | null;
      while (textNode) {
        for (let i = 0; i < textNode.length; i++) {
          if (textNode.data[i] === " " || textNode.data[i] === "\n") continue;
          const range = document.createRange();
          range.setStart(textNode, i);
          range.setEnd(textNode, i + 1);
          const r = range.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            letterRects.push({ x: r.left, y: r.top, w: r.width, h: r.height });
          }
          range.detach();
        }
        textNode = walker.nextNode() as Text | null;
      }
    }

    // Only concrete form elements collide — no section/footer rects, so
    // the panel divider lines aren't invisible walls. The ball still
    // bumps into inputs, buttons, links and labels (and the letters).
    const els = scope.querySelectorAll("input, button, a, label");
    colliders.current = [...els]
      .map((node) => {
        const r = node.getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height };
      })
      .filter((c) => c.w > 4 && c.h > 4)
      .filter(
        (c) =>
          !(
            originX >= c.x &&
            originX <= c.x + c.w &&
            originY >= c.y &&
            originY <= c.y + c.h
          ),
      );
    colliders.current.push(...letterRects);
  }

  function stopFlight() {
    if (raf.current !== null) {
      cancelAnimationFrame(raf.current);
      raf.current = null;
    }
    if (mode.current === "flying") mode.current = "idle";
  }

  function startFlight() {
    if (raf.current !== null) return;
    let lastT = performance.now();
    let stillFrames = 0;

    const step = (t: number) => {
      const dt = Math.min((t - lastT) / 1000, 1 / 30) || 1 / 60;
      lastT = t;
      const el = ref.current;
      if (!el) return;

      // Current rendered center (includes our transform). Integrate the
      // center exactly once per frame, then convert the delta back into
      // an offset from the layout position.
      const rect = el.getBoundingClientRect();
      const startCx = rect.left + rect.width / 2;
      const startCy = rect.top + rect.height / 2;
      let cx = startCx;
      let cy = startCy;

      vel.current.y += GRAVITY * dt;
      cx += vel.current.x * dt;
      cy += vel.current.y * dt;
      let vx = vel.current.x;
      let vy = vel.current.y;
      let contact = false;

      // Viewport walls
      if (cx < RADIUS) {
        cx = RADIUS;
        vx = Math.abs(vx) * RESTITUTION;
        contact = true;
      } else if (cx > window.innerWidth - RADIUS) {
        cx = window.innerWidth - RADIUS;
        vx = -Math.abs(vx) * RESTITUTION;
        contact = true;
      }
      if (cy < RADIUS) {
        cy = RADIUS;
        vy = Math.abs(vy) * RESTITUTION;
        contact = true;
      } else if (cy > window.innerHeight - RADIUS) {
        cy = window.innerHeight - RADIUS;
        contact = true;
        if (Math.abs(vy) < BOUNCE_VN_MIN) {
          vy = 0;
          vx *= Math.max(0, 1 - 4 * dt); // rolling friction
        } else {
          vy = -Math.abs(vy) * RESTITUTION;
        }
      }

      // UI element collisions (circle vs AABB)
      for (const c of colliders.current) {
        const closestX = Math.max(c.x, Math.min(cx, c.x + c.w));
        const closestY = Math.max(c.y, Math.min(cy, c.y + c.h));
        const dx = cx - closestX;
        const dy = cy - closestY;
        const d2 = dx * dx + dy * dy;
        if (d2 >= RADIUS * RADIUS) continue;

        let nx = 0;
        let ny = 0;
        if (d2 > 0.0001) {
          const d = Math.sqrt(d2);
          nx = dx / d;
          ny = dy / d;
          cx = closestX + nx * RADIUS;
          cy = closestY + ny * RADIUS;
        } else {
          const left = cx - c.x;
          const right = c.x + c.w - cx;
          const top = cy - c.y;
          const bottom = c.y + c.h - cy;
          const min = Math.min(left, right, top, bottom);
          if (min === left) {
            nx = -1;
            cx = c.x - RADIUS;
          } else if (min === right) {
            nx = 1;
            cx = c.x + c.w + RADIUS;
          } else if (min === top) {
            ny = -1;
            cy = c.y - RADIUS;
          } else {
            ny = 1;
            cy = c.y + c.h + RADIUS;
          }
        }

        contact = true;
        const vn = vx * nx + vy * ny;
        if (vn < 0) {
          if (Math.abs(vn) < BOUNCE_VN_MIN) {
            // Resting contact: cancel the normal velocity, and let
            // tangential motion bleed off (surface friction).
            vx -= vn * nx;
            vy -= vn * ny;
            const friction = Math.exp(-5 * dt);
            vx *= friction;
            vy *= friction;
          } else {
            vx -= (1 + RESTITUTION) * vn * nx;
            vy -= (1 + RESTITUTION) * vn * ny;
          }
        }
      }

      // Mild air drag so long flights settle.
      const airDrag = Math.exp(-0.08 * dt);
      vx *= airDrag;
      vy *= airDrag;

      pos.current.x += cx - startCx;
      pos.current.y += cy - startCy;
      vel.current = { x: vx, y: vy };
      rot.current += (vx / RADIUS) * dt * (180 / Math.PI);
      applyTransform();

      const speed = Math.hypot(vx, vy);
      if (contact && speed < 12) {
        stillFrames += 1;
        if (stillFrames > 20) {
          stopFlight();
          return;
        }
      } else {
        stillFrames = 0;
      }
      raf.current = requestAnimationFrame(step);
    };

    raf.current = requestAnimationFrame(step);
  }

  function onPointerDown(e: React.PointerEvent<HTMLSpanElement>) {
    if (reduced.current) return;
    const el = ref.current;
    if (!el) return;
    e.preventDefault();

    // A grab cancels any pending idle fade.
    grabGeneration.current += 1;
    if (fadeTimer.current !== null) {
      clearTimeout(fadeTimer.current);
      fadeTimer.current = null;
    }
    el.style.transition = "";
    el.style.opacity = "1";

    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic or already-released pointers may not be capturable;
      // dragging still works via the element's own handlers.
    }
    stopFlight();

    const rect = el.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    drag.current = {
      pointerId: e.pointerId,
      offsetX: e.clientX - centerX,
      offsetY: e.clientY - centerY,
      originX: centerX - pos.current.x,
      originY: centerY - pos.current.y,
      points: [{ x: e.clientX, y: e.clientY, t: performance.now() }],
    };
    mode.current = "dragging";
    lastInteract.current = performance.now();
    el.style.cursor = "grabbing";
  }

  function onPointerMove(e: React.PointerEvent<HTMLSpanElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    const el = ref.current;
    if (!el) return;

    const newX = e.clientX - d.offsetX - d.originX;
    const newY = e.clientY - d.offsetY - d.originY;
    rot.current += ((newX - pos.current.x) / RADIUS) * (180 / Math.PI);
    pos.current = { x: newX, y: newY };
    applyTransform();

    d.points.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    const cutoff = performance.now() - VELOCITY_WINDOW_MS;
    while (d.points.length > 2) {
      const oldest = d.points[0];
      if (!oldest || oldest.t >= cutoff) break;
      d.points.shift();
    }
    lastInteract.current = performance.now();
  }

  function onPointerUp(e: React.PointerEvent<HTMLSpanElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    drag.current = null;
    const el = ref.current;
    if (el) el.style.cursor = "grab";

    // Release velocity from the last 100ms of pointer travel — a slow
    // move gives a slow toss, a fast flick gives a fast one.
    let vx = 0;
    let vy = 0;
    const heldStillMs =
      performance.now() - (d.points[d.points.length - 1]?.t ?? 0);
    if (d.points.length >= 2 && heldStillMs <= 50) {
      const first = d.points[0];
      const last = d.points[d.points.length - 1];
      if (first && last) {
        const dt = (last.t - first.t) / 1000;
        if (dt > 0.016) {
          vx = (last.x - first.x) / dt;
          vy = (last.y - first.y) / dt;
        }
      }
    }
    const speed = Math.hypot(vx, vy);
    if (speed > MAX_SPEED) {
      vx = (vx / speed) * MAX_SPEED;
      vy = (vy / speed) * MAX_SPEED;
    }
    vel.current = { x: vx, y: vy };
    lastInteract.current = performance.now();

    // Always hand over to physics: a slow release simply drops.
    collectColliders();
    mode.current = "flying";
    startFlight();
  }

  return (
    <span
      ref={ref}
      className="ball-drag relative z-30 ml-1 inline-block h-[0.42em] w-[0.42em] translate-y-[-0.05em] cursor-grab touch-none select-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <span className="block h-full w-full">
        <BallMark className="h-full w-full" />
      </span>
    </span>
  );
}
