import { ArrowDown, ArrowUpRight } from "lucide-react";
import { siteContent } from "../config/siteContent";
import portrait from "../assets/folio/eli-portrait-sage.webp";
import { matchWords } from "./Chapter";
import { SocialLinks } from "./SocialLinks";
import { preloadJourneyExperience } from "../utils/preloadJourney";

export function Hero() {
  const { hero } = siteContent;
  const [first, preferred, last] = hero.nameParts;
  return (
    <section className="intro wrap" aria-labelledby="name">
      <div className="title-block">
        <p className="kicker">{hero.eyebrow}</p>
        <h1 id="name" aria-label={hero.name}><span>{first}</span> <span><i>{preferred}</i> {last}</span></h1>
        <p className="statement">{matchWords(hero.statement)}</p>
      </div>
      <div className="bio">
        <p className="degree">{hero.degrees}</p>
        <p className="school">{hero.school}</p>
        <p className="research-focus">{hero.researchFocus}</p>
        <div className="actions">
          <a className="primary" href="#research">{hero.primaryAction}<ArrowDown size={16} aria-hidden="true" /></a>
          <a
            href="#interests"
            className="second"
            onPointerEnter={preloadJourneyExperience}
            onFocus={preloadJourneyExperience}
          >
            {hero.secondaryAction}<ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
        <SocialLinks />
      </div>
      <figure className="portrait">
        <img width="1122" height="1402" src={portrait} alt={hero.portraitAlt} />
      </figure>
    </section>
  );
}
