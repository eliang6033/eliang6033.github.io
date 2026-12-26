import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Chapter, useChapterReel } from "./components/Chapter";
import { Footer } from "./components/Footer";
import { Hero } from "./components/Hero";
import { JourneyPreview } from "./components/JourneyPreview";
import { Navbar } from "./components/Navbar";
import Opening from "./components/Opening";
import { Projects } from "./components/Projects";
import { HobbyStories } from "./components/HobbyStories";

const introKey = "portrait-intro-seen-v1";
const legacyAnchors: Record<string, string> = {
  "#top": "home", "#about": "home", "#projects": "research",
  "#hobbies": "sports", "#travel": "interests", "#journey": "interests",
};

function shouldShowIntro() {
  if (location.hash || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try { return !sessionStorage.getItem(introKey); } catch { return false; }
}

export default function App() {
  const [intro, setIntro] = useState<"preload" | "active" | null>(() => shouldShowIntro() ? "preload" : null);
  const requestPortrait = useCallback(() => setIntro(state => state === "preload" ? "active" : state), []);
  const site = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (intro) {
      try { sessionStorage.setItem(introKey, "1"); } catch { /* Storage may be unavailable in private browsing. */ }
    }
  }, [intro]);

  useChapterReel(site);
  useLayoutEffect(() => {
    function syncHash() {
      if (!location.hash) return;
      setIntro(null);
      const target = /^#(sports|hobbies)\//.test(location.hash) ? "sports"
        : legacyAnchors[location.hash] ?? location.hash.slice(1);
      document.getElementById(target)?.scrollIntoView({ behavior: "instant" });
    }
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);
  return <>
    <div id="site" ref={site}>
      <div className="portfolio-root">
        <div id="home" />
        <Navbar />
      </div>
      <main>
        <div className="reel-step portfolio-root" data-scene="home">
          <div className="reel-plane"><Hero deferPortrait={intro === "preload"} /></div>
        </div>
        <Projects />
        <Chapter name="travel" />
        <JourneyPreview />
        <section className="reel-step portfolio-root" id="sports" data-scene="sports" aria-label="Sports">
          <div className="reel-plane">
            <div className="sport-stage">
              <Chapter name="sports" />
              <HobbyStories />
            </div>
          </div>
        </section>
      </main>
      <div className="reel-step portfolio-root" data-scene="contact">
        <div className="reel-plane">
          <p className="wrap travel-feature__other">I also enjoy photography, gaming and sci-fi movies.</p>
          <Chapter name="contact" />
          <Footer onReplay={() => {
            window.scrollTo({ top: 0, behavior: "instant" });
            setIntro("active");
          }} />
        </div>
      </div>
    </div>
    {intro && <Opening onPortraitNeeded={requestPortrait} onClose={() => setIntro(null)} />}
  </>;
}
