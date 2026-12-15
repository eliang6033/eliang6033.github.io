import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Footer } from "./components/Footer";
import { Hero } from "./components/Hero";
import { JourneyPreview } from "./components/JourneyPreview";
import { Navbar } from "./components/Navbar";
import Opening from "./components/Opening";
import { Projects } from "./components/Projects";
import { JourneyLoadBoundary } from "./components/journey/JourneyLoadBoundary";
import { JourneyLoadingShell } from "./components/journey/JourneyLoadingShell";
import { loadJourneyMode, preloadJourneyExperience } from "./utils/preloadJourney";

const introKey = "portrait-intro-seen-v1";
const travelHash = () => ["#travel", "#journey"].includes(window.location.hash);
const legacyAnchors: Record<string, string> = { "#top": "home", "#about": "home", "#projects": "research", "#hobbies": "interests" };

function shouldShowIntro() {
  if (location.hash || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try { return !sessionStorage.getItem(introKey); } catch { return false; }
}

type View = { lat: number; lng: number };

export default function App() {
  const [intro, setIntro] = useState(shouldShowIntro);
  const [journeyOpen, setJourneyOpen] = useState(travelHash);
  const [view, setView] = useState<View>();
  const [Journey, setJourney] = useState(() => lazy(loadJourneyMode));
  const site = useRef<HTMLDivElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const scrollOrigin = useRef(0);
  const closeIntro = useCallback(() => setIntro(false), []);
  const openJourney = useCallback((pose?: View) => {
    origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    scrollOrigin.current = window.scrollY;
    setIntro(false);
    setView(pose);
    setJourneyOpen(true);
    preloadJourneyExperience();
  }, []);
  const closeJourney = useCallback(() => {
    if (travelHash()) window.history.replaceState(window.history.state, "", location.pathname + location.search);
    setJourneyOpen(false);
  }, []);
  useEffect(() => {
    if (intro) {
      try { sessionStorage.setItem(introKey, "1"); } catch { /* Storage may be unavailable in private browsing. */ }
    }
  }, [intro]);

  useLayoutEffect(() => {
    function syncHash() {
      if (travelHash()) { openJourney(); return; }
      setJourneyOpen(false);
      if (!location.hash) return;
      setIntro(false);
      const target = legacyAnchors[location.hash] ?? location.hash.slice(1);
      document.getElementById(target)?.scrollIntoView({behavior:"instant"});
    }
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [openJourney]);

  useLayoutEffect(() => {
    if (!journeyOpen) {
      // Restore focus after React has made the portfolio visible again.
      const focus = origin.current;
      origin.current = null;
      if (focus?.isConnected && focus !== document.body) focus.focus({ preventScroll: true });
      return;
    }
    const root = document.documentElement;
    const body = document.body;
    const props = ["position", "top", "left", "right", "width", "overflow"] as const;
    const saved = props.map(prop => body.style[prop]);
    const page = site.current;
    if (page) page.inert = true;
    root.classList.add("journey-mode-active");
    Object.assign(body.style, { position: "fixed", top: `-${scrollOrigin.current}px`, right: "0", left: "0", width: "100%", overflow: "hidden" });
    return () => {
      if (page) page.inert = false;
      root.classList.remove("journey-mode-active");
      props.forEach((prop, i) => { body.style[prop] = saved[i]; });
      window.scrollTo({top:scrollOrigin.current, behavior:"instant"});
    };
  }, [journeyOpen]);

  return <>
    <div id="site" ref={site} className={`portfolio-root${journeyOpen ? " portfolio-root--journey-open" : ""}`}>
      <div id="home" />
      <Navbar onTravel={() => openJourney()} />
      <main>
        <Hero onTravel={() => openJourney()} />
        <Projects />
        <JourneyPreview onOpenJourney={openJourney} onPreloadJourney={preloadJourneyExperience} />
      </main>
      <Footer onReplay={() => {
        window.scrollTo({top:0, behavior:"instant"});
        setIntro(true);
      }} />
    </div>
    {intro && !journeyOpen && <Opening onClose={closeIntro} />}
    {journeyOpen && (
      <JourneyLoadBoundary onClose={closeJourney} onRetry={() => setJourney(lazy(loadJourneyMode))}>
        <Suspense fallback={<JourneyLoadingShell onClose={closeJourney} />}>
          <Journey onClose={closeJourney} initialView={view} />
        </Suspense>
      </JourneyLoadBoundary>
    )}
  </>;
}
