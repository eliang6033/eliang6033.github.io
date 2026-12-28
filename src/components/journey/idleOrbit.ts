import type { GlobeMethods } from "react-globe.gl";
import { globeRadiusRatio } from "../travelDots";

// OrbitControls already runs on the globe's frame clock, in turns/minute.
// Animate its speed only while accelerating or braking, never the pose.
export function idleOrbit(el: HTMLElement, controls: ReturnType<GlobeMethods["controls"]>) {
  const cruise = .26;
  let timer = 0, frame = 0;
  let near = false, dragging = false;
  controls.autoRotateSpeed = 0;

  function coast(to: number, duration: number) {
    cancelAnimationFrame(frame);
    const from = controls.autoRotateSpeed;
    const start = performance.now();
    function tick(now: number) {
      const t = duration ? Math.min(1, Math.max(0, now - start) / duration) : 1;
      const u = t * t * (3 - 2 * t);
      controls.autoRotateSpeed = from + (to - from) * u;
      controls.autoRotate = controls.autoRotateSpeed > 0;
      if (t < 1 && from !== to) frame = requestAnimationFrame(tick);
    }
    tick(start);
  }

  function resume(delay: number) {
    clearTimeout(timer);
    timer = window.setTimeout(() => coast(cruise, 1800), delay);
  }

  // The canvas includes a lot of empty space. Brake just outside the
  // circular limb, not when the pointer enters the rectangular stage.
  function proximity(next: boolean) {
    if (near === next) return;
    near = next;
    if (dragging) return;
    if (near) {
      clearTimeout(timer);
      coast(0, 620);
    } else resume(2400);
  }
  function move(e: PointerEvent) {
    if (e.pointerType === "touch" || !e.isPrimary) return;
    const r = el.getBoundingClientRect();
    const radius = Math.min(r.width, r.height) * globeRadiusRatio;
    const distance = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
    proximity(distance < radius + Math.min(68, radius * .22) + (near ? 12 : 0));
  }
  function exit(e: PointerEvent) {
    if (!e.relatedTarget) proximity(false);
  }
  function grab() {
    dragging = true;
    clearTimeout(timer);
    coast(0, 0);
  }
  function release() {
    dragging = false;
    if (!near) resume(3400);
  }
  controls.addEventListener("start", grab);
  controls.addEventListener("end", release);
  window.addEventListener("pointermove", move, { passive: true, capture: true });
  window.addEventListener("pointerout", exit);
  resume(1100);
  return () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0;
    controls.removeEventListener("start", grab);
    controls.removeEventListener("end", release);
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerout", exit);
  };
}
