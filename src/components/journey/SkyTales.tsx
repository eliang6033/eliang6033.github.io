import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { GlobeMethods } from "react-globe.gl";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useReducedMotionPreference } from "../../hooks/useReducedMotionPreference";
import { SpectacleStars } from "./SpectacleStars";
import { hainan, california, usePacificOrbit } from "./pacificOrbit";
import "./sky-tales.css";

const stars = [
  ["west", "Hainan and California · local times"],
  ["east", "California and Hainan · local times"],
  ["frames", "Trace a familiar constellation"],
] as const;
type Star = typeof stars[number][0];

function clock(timeZone: string) {
  const day = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long" });
  const time = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit", hour12: true });
  return (now: Date) => {
    const [digits, period] = time.format(now).split(/\s+/);
    return { day: day.format(now), digits, period };
  };
}
const californiaTime = clock("America/Los_Angeles");
const hainanTime = clock("Asia/Shanghai");
const anchors = {
  "--hx": hainan.x, "--hy": hainan.y,
  "--cx": california.x, "--cy": california.y,
} as CSSProperties;
const coordinate = (point: typeof hainan) => `${point.x * 1000} ${point.y * 1000}`;

function Pacific({ from }: { from: Star }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: number;
    function tick() {
      const date = new Date();
      setNow(date);
      timer = window.setTimeout(tick, 60000 - date.getTime() % 60000);
    }
    tick();
    document.addEventListener("visibilitychange", refresh);
    function refresh() { window.clearTimeout(timer); tick(); }
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const west = hainanTime(now), east = californiaTime(now);
  const [a, b] = from === "west" ? [hainan, california] : [california, hainan];
  const path = `M${coordinate(a)} Q0 -338 ${coordinate(b)}`;
  return (
    <div className="pacific" data-from={from}>
      <svg className="pacific-wire" viewBox="-500 -500 1000 1000" aria-hidden="true">
        <path d={path} pathLength="1" />
        <path d={path} pathLength="1" />
      </svg>
      <div className="pacific-city">
        <span>Hainan</span><strong>{west.digits} <b>{west.period}</b></strong><small>{west.day}</small>
      </div>
      <div className="pacific-city">
        <span>California</span><strong>{east.digits} <b>{east.period}</b></strong><small>{east.day}</small>
      </div>
      <p className="sky-caption">{west.day !== east.day
        ? <>Sometimes, when I call home,<br />I’m calling <em>tomorrow.</em></>
        : <>For a few hours, it’s <em>{west.day}</em><br />in both places.</>}
      </p>
    </div>
  );
}

export default function SkyTales({ globeRef, visible }: {
  globeRef: RefObject<GlobeMethods | undefined>;
  visible: boolean;
}) {
  const [star, setStar] = useState<Star | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const reduced = useReducedMotionPreference();
  const tale = star === "frames" ? "frames" : star ? "call" : undefined;
  const arrived = usePacificOrbit(globeRef, root, visible && tale === "call", reduced);

  useEffect(() => {
    if (!star) return;
    if (!visible) { setStar(null); return; }
    function close() { setStar(null); }
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) close();
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault(); // Dismiss just the constellation, not Travel.
      close();
      trigger.current?.focus({ preventScroll: true });
    }
    window.addEventListener("scroll", close, { passive: true });
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      window.removeEventListener("scroll", close);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [star, visible]);

  return (
    <div ref={root} className="sky-tales" hidden={!visible} data-open={visible ? tale : undefined} style={anchors}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setStar(null);
      }}>
      {stars.map(([id, label]) => (
        <button key={id} type="button" className="sky-pin" data-star={id} aria-label={label}
          aria-expanded={star === id} tabIndex={star && star !== id ? -1 : 0}
          onClick={event => {
            trigger.current = event.currentTarget;
            setStar(star ? null : id);
          }}>
          <span aria-hidden="true" />
        </button>
      ))}
      <div aria-live="polite" aria-atomic="true">
        <AnimatePresence>
          {(arrived || tale === "frames") && <motion.div key={tale} className="sky-illustration"
            initial={false} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .32 }}>
            {tale === "call" ? <Pacific from={star!} /> : <SpectacleStars />}
          </motion.div>}
        </AnimatePresence>
      </div>
      {star && <button type="button" className="sky-return" aria-label="Close and return to globe"
        onClick={event => {
          setStar(null);
          if (!event.detail) trigger.current?.focus({ preventScroll: true });
        }}>
        <X size={18} strokeWidth={1.4} aria-hidden="true" />
      </button>}
    </div>
  );
}
