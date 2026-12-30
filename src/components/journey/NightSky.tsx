import { useEffect, useRef } from "react";
import { useReducedMotionPreference } from "../../hooks/useReducedMotionPreference";
import { printSky } from "./printSky";
import "./night-sky.css";

// Isolated lights sit outside the disc, away from the heading and dates.
const lights = [
  [6, 29, 2], [13, 55, 3], [21, 42, 1], [9, 75, 1], [28, 72, 2],
  [74, 24, 1], [81, 35, 2], [91, 47, 1], [83, 68, 3], [94, 74, 1],
];

export default function NightSky() {
  const sky = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLCanvasElement>(null);
  const middle = useRef<HTMLCanvasElement>(null);
  const near = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotionPreference();

  useEffect(() => {
    const field = sky.current!;
    const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (width && height) printSky(far.current!, middle.current!, width, height);
    });
    observer.observe(field);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reduced) return;
    const field = sky.current!;
    const atlas = field.closest<HTMLElement>(".journey-mode")!;
    const mid = middle.current!, front = near.current!;
    // Let the compositor settle both planes; no render loop or canvas
    // redraws on mouse movement. Leave the sky alone while dragging Earth.
    function shift(x: number, y: number) {
      mid.style.transform = `translate3d(${-4 * x}px, ${-3 * y}px, 0)`;
      front.style.transform = `translate3d(${-14 * x}px, ${-10 * y}px, 0)`;
    }
    function move(e: PointerEvent) {
      if (e.pointerType !== "mouse" || e.buttons || atlas.hasAttribute("data-leading")) return;
      const box = field.getBoundingClientRect();
      if (!box.width || !box.height) return;
      shift(Math.min(1, 2 * (e.clientX - box.left) / box.width - 1), 2 * (e.clientY - box.top) / box.height - 1);
    }
    const center = () => shift(0, 0);
    atlas.addEventListener("pointermove", move, { passive: true });
    atlas.addEventListener("pointerleave", center);
    return () => {
      atlas.removeEventListener("pointermove", move);
      atlas.removeEventListener("pointerleave", center);
      mid.style.removeProperty("transform");
      front.style.removeProperty("transform");
    };
  }, [reduced]);

  return (
    <div className="night-sky" ref={sky}>
      <canvas ref={far} />
      <canvas ref={middle} />
      <div ref={near}>
        {lights.map(([x, y, size]) => <i key={x} style={{
          left: x + "%", top: y + "%", fontSize: size + "px",
        }} />)}
      </div>
    </div>
  );
}
