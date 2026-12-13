import { useEffect, useRef } from "react";
import { BallMark } from "./BallMark";

// The wordmark ball, draggable. Grab it, fling it: gravity, wall bounces
// and collisions with the page's UI elements (inputs, buttons, panel,
// title) computed per frame; spin follows horizontal velocity. After 7
// seconds without a grab it fades out and reappears in the wordmark.
// Reduced motion: static ball, no dragging.

const RADIUS = 17; // half of the rendered ball (~34px)
const GRAVITY = 1100; // px/s²
const RESTITUTION = 0.82;
const BOUNCE_VN_MIN = 40; // below this normal velocity, rest instead of bounce
const IDLE_RESET_MS = 7_000;
const MAX_SPEED = 2600;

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
  const lastInteract = useRef(0);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    lastInteract.current = performance.now();

    // Idle watchdog: fade out, reset to the wordmark, fade back in.
    const watchdog = setInterval(() => {
      if (mode.current === "dragging") return;
      if (performance.now() - lastInteract.current < IDLE_RESET_MS) return;
      if (pos.current.x === 0 && pos.current.y === 0 && rot.current === 0)
        return;
      const el = ref.current;
      if (!el) return;
      stopFlight();
      el.style.transition = "opacity 250ms ease";
      el.style.opacity = "0";
      setTimeout(() => {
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
    };
  }, []);

  function applyTransform() {
    const el = ref.current;
    if (!el) return;
    el.style.transform = `translate(${pos.current.x}px, ${pos.current.y}px) rotate(${rot.current}deg)`;
  }

  function collectColliders() {
    const scope = document.querySelector("main");
    if (!scope) return;
    const els = scope.querySelectorAll("h1, section, input, button, a, footer");
    colliders.current = [...els]
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height };
      })
      .filter((c) => c.w > 4 && c.h > 4);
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
    const step = (t: number) => {
      const dt = Math.min((t - lastT) / 1000, 1 / 30) || 1 / 60;
      lastT = t;
      const el = ref.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      // Layout center = rendered center minus current offset (rotation
      // about the center doesn't move it).
      const cx = rect.left + rect.width / 2 - pos.current.x + pos.current.x;
      const cy = rect.top + rect.height / 2 - pos.current.y + pos.current.y;

      vel.current.y += GRAVITY * dt;
      let x = pos.current.x + vel.current.x * dt;
      let y = pos.current.y + vel.current.y * dt;
      let vx = vel.current.x;
      let vy = vel.current.y;
      let centerX = cx + vx * dt;
      let centerY = cy + vy * dt;

      // Viewport walls
      if (centerX < RADIUS) {
        centerX = RADIUS;
        vx = Math.abs(vx) * RESTITUTION;
      } else if (centerX > window.innerWidth - RADIUS) {
        centerX = window.innerWidth - RADIUS;
        vx = -Math.abs(vx) * RESTITUTION;
      }
      if (centerY < RADIUS) {
        centerY = RADIUS;
        vy = Math.abs(vy) * RESTITUTION;
      } else if (centerY > window.innerHeight - RADIUS) {
        centerY = window.innerHeight - RADIUS;
        if (Math.abs(vy) < BOUNCE_VN_MIN) {
          vy = 0;
          vx *= Math.max(0, 1 - 3 * dt); // rolling friction
        } else {
          vy = -Math.abs(vy) * RESTITUTION;
        }
      }

      // UI element collisions (circle vs AABB)
      for (const c of colliders.current) {
        const closestX = Math.max(c.x, Math.min(centerX, c.x + c.w));
        const closestY = Math.max(c.y, Math.min(centerY, c.y + c.h));
        const dx = centerX - closestX;
        const dy = centerY - closestY;
        const d2 = dx * dx + dy * dy;
        if (d2 >= RADIUS * RADIUS) continue;

        let nx = 0;
        let ny = 0;
        if (d2 > 0.0001) {
          const d = Math.sqrt(d2);
          nx = dx / d;
          ny = dy / d;
          centerX = closestX + nx * RADIUS;
          centerY = closestY + ny * RADIUS;
        } else {
          // Center inside the box: push out along the shallowest axis.
          const left = centerX - c.x;
          const right = c.x + c.w - centerX;
          const top = centerY - c.y;
          const bottom = c.y + c.h - centerY;
          const min = Math.min(left, right, top, bottom);
          if (min === left) nx = -1;
          else if (min === right) nx = 1;
          else if (min === top) ny = -1;
          else ny = 1;
          if (min === left) centerX = c.x - RADIUS;
          else if (min === right) centerX = c.x + c.w + RADIUS;
          else if (min === top) centerY = c.y - RADIUS;
          else centerY = c.y + c.h + RADIUS;
        }

        const vn = vx * nx + vy * ny;
        if (vn < 0) {
          if (Math.abs(vn) < BOUNCE_VN_MIN) {
            // Resting contact: cancel normal velocity, keep tangential.
            vx -= vn * nx;
            vy -= vn * ny;
          } else {
            vx -= (1 + RESTITUTION) * vn * nx;
            vy -= (1 + RESTITUTION) * vn * ny;
          }
        }
      }

      // Mild air drag so the ball eventually settles.
      const dragFactor = Math.exp(-0.1 * dt);
      vx *= dragFactor;
      vy *= dragFactor;

      // Convert center movement back into offset-from-layout deltas.
      x += centerX - cx;
      y += centerY - cy;
      pos.current = { x, y };
      vel.current = { x: vx, y: vy };
      rot.current += (vx / RADIUS) * dt * (180 / Math.PI);
      applyTransform();

      const speed = Math.hypot(vx, vy);
      raf.current = requestAnimationFrame(step);
      if (speed < 10 && centerY > window.innerHeight - RADIUS - 2) {
        stopFlight();
      }
    };
    raf.current = requestAnimationFrame(step);
  }

  function onPointerDown(e: React.PointerEvent<HTMLSpanElement>) {
    if (reduced.current) return;
    const el = ref.current;
    if (!el) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    stopFlight();
    el.style.transition = "";
    el.style.opacity = "1";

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

    const centerX = e.clientX - d.offsetX;
    const centerY = e.clientY - d.offsetY;
    const prevX = pos.current.x;
    const newX = centerX - d.originX;
    const newY = centerY - d.originY;
    rot.current += ((newX - prevX) / RADIUS) * (180 / Math.PI);
    pos.current = { x: newX, y: newY };
    applyTransform();

    d.points.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    if (d.points.length > 6) d.points.shift();
    lastInteract.current = performance.now();
  }

  function onPointerUp(e: React.PointerEvent<HTMLSpanElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    drag.current = null;
    const el = ref.current;
    if (el) el.style.cursor = "grab";

    // Release velocity from the last few pointer samples.
    let vx = 0;
    let vy = 0;
    if (d.points.length >= 2) {
      const first = d.points[0]!;
      const last = d.points[d.points.length - 1]!;
      const dt = (last.t - first.t) / 1000;
      if (dt > 0.016) {
        vx = (last.x - first.x) / dt;
        vy = (last.y - first.y) / dt;
      }
    }
    const speed = Math.hypot(vx, vy);
    if (speed > MAX_SPEED) {
      vx = (vx / speed) * MAX_SPEED;
      vy = (vy / speed) * MAX_SPEED;
    }
    vel.current = { x: vx, y: vy };
    lastInteract.current = performance.now();

    if (speed > 30) {
      collectColliders();
      mode.current = "flying";
      startFlight();
    } else {
      mode.current = "idle";
    }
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
      <span className="ball-mark block h-full w-full">
        <BallMark className="h-full w-full" />
      </span>
    </span>
  );
}
