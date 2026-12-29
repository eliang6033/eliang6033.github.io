import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Chapter, useChapterReel } from "./components/Chapter";
import { FilmExtras, Footer } from "./components/Footer";
import { Hero } from "./components/Hero";
import { JourneyPreview } from "./components/JourneyPreview";
import { Navbar } from "./components/Navbar";
import Opening from "./components/Opening";
import { Projects } from "./components/Projects";
import { HobbyStories } from "./components/HobbyStories";

const introKey = "portrait-intro-seen-v1";
// Keep narrow mouse windows on the desktop reel, including split view.
const compact = window.matchMedia("(max-width: 720px), (max-width: 960px) and (max-height: 500px)");
function watchSize(change: () => void) {
  compact.addEventListener("change", change);
  return () => compact.removeEventListener("change", change);
}
const isPhone = () => compact.matches && navigator.maxTouchPoints > 0;
const legacyAnchors: Record<string, string> = {
  "#top": "home", "#about": "home", "#projects": "research",
  "#hobbies": "sports", "#travel": "interests", "#journey": "interests",
  "#behind-the-scenes": "contact", "#behind-the-scenes/photos": "contact", "#two-worlds": "contact",
};

function shouldShowIntro() {
  if (location.hash || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try { return !sessionStorage.getItem(introKey); } catch { return false; }
}

export default function App() {
  const phone = useSyncExternalStore(watchSize, isPhone);
  const [intro, setIntro] = useState<"preload" | "active" | null>(() => shouldShowIntro() ? "preload" : null);
  const requestPortrait = useCallback(() => setIntro(state => state === "preload" ? "active" : state), []);
  const site = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (intro) {
      try { sessionStorage.setItem(introKey, "1"); } catch { /* Storage may be unavailable in private browsing. */ }
    }
  }, [intro]);

  useChapterReel(site, phone);
  useLayoutEffect(() => {
    function syncHash(event?: HashChangeEvent) {
      if (!location.hash) return;
      setIntro(null);
      if (phone && event && /#(sports|hobbies)\//.test(event.oldURL) && location.hash === "#sports") return;
      const target = /^#(sports|hobbies)\//.test(location.hash) ? "sports"
        : legacyAnchors[location.hash] ?? location.hash.slice(1);
      document.getElementById(target)?.scrollIntoView({ behavior: "instant" });
    }
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [phone]);
  return <>
    <div id="site" key={String(phone)} data-phone={phone ? "" : undefined} ref={site}>
      <div className="portfolio-root">
        <div id="home" />
        <Navbar phone={phone} />
      </div>
      <main>
        <div className="reel-step portfolio-root" data-scene="home">
          <div className="reel-plane"><Hero phone={phone} deferPortrait={intro === "preload"} /></div>
        </div>
        <Projects />
        {!phone && <Chapter name="travel" />}
        <JourneyPreview phone={phone} />
        <section className="reel-step portfolio-root" id="sports" data-scene="sports" aria-label="Sports">
          <div className="reel-plane">
            <div className="sport-stage">
              <Chapter name="sports" />
              <HobbyStories phone={phone} />
            </div>
          </div>
        </section>
      </main>
      <div className="reel-step portfolio-root" data-scene="contact">
        <div className="reel-plane">
          <Chapter name="contact" />
          <Footer onReplay={() => {
            window.scrollTo({ top: 0, behavior: "instant" });
            setIntro("active");
          }} />
        </div>
        <FilmExtras />
      </div>
    </div>
    {intro && <Opening phone={phone} onPortraitNeeded={requestPortrait} onClose={() => setIntro(null)} />}
  </>;
}
