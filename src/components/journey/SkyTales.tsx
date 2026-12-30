import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useReducedMotionPreference } from "../../hooks/useReducedMotionPreference";
import { SpectacleStars } from "./SpectacleStars";
import "./sky-tales.css";

const stars = [
  ["west", "California and Hainan · local times"],
  ["east", "Hainan and California · local times"],
  ["frames", "Trace a familiar constellation"],
] as const;
type Star = typeof stars[number][0];

function clock(timeZone: string) {
  const day = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long" });
  const time = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit", hour12: true });
  return (now: Date) => ({ day: day.format(now), time: time.format(now) });
}
const california = clock("America/Los_Angeles");
const hainan = clock("Asia/Shanghai");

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
  const west = california(now), east = hainan(now);
  return (
    <div className="pacific" data-from={from}>
      <svg className="pacific-wire" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 80 Q200 -64 400 80" pathLength="1" />
        <path d="M0 80 Q200 -64 400 80" pathLength="1" />
      </svg>
      <div className="pacific-city">
        <span>California</span><strong>{west.time}</strong><small>{west.day}</small>
      </div>
      <div className="pacific-city">
        <span>Hainan</span><strong>{east.time}</strong><small>{east.day}</small>
      </div>
      <p className="sky-caption">{west.day !== east.day
        ? <>Sometimes, when I call home,<br />I’m calling <em>tomorrow.</em></>
        : <>For a few hours, it’s <em>{west.day}</em><br />in both places.</>}
      </p>
    </div>
  );
}

export default function SkyTales() {
  const [star, setStar] = useState<Star | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const reduced = useReducedMotionPreference();
  const tale = star === "frames" ? "frames" : star ? "call" : undefined;

  useEffect(() => {
    if (!star) return;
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
  }, [star]);

  return (
    <div ref={root} className="sky-tales" data-open={tale}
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
          {tale && <motion.div key={tale} className="sky-illustration"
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
