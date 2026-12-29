import { Fragment } from "react";
import { siteContent } from "../config/siteContent";
import portrait from "../assets/folio/eli-portrait-sage.webp";
import { matchWords } from "./Chapter";
import { SocialLinks } from "./SocialLinks";

function DottedLine({ items }: { items: readonly string[] }) {
  return items.map((item, index) => (
    <Fragment key={item}>
      {index > 0 && <span className="sep" aria-hidden="true">·</span>}
      <span>{item}</span>
    </Fragment>
  ));
}

// Three phrases share the normal two lines until the phone's match cut
// opens up a third line. Keep the sentence in the document just once.
function PhoneStatement({ text }: { text: string }) {
  const [first, second] = text.split("\n");
  const split = second?.indexOf(" to ");
  if (!(split > 0)) return matchWords(text);
  return <>
    <span>{matchWords(first)}</span>{"\n"}
    <span>{matchWords(second.slice(0, split))}</span>{" "}
    <span>{second.slice(split + 1)}</span>
  </>;
}

export function Hero({ deferPortrait, phone = false }: { deferPortrait: boolean; phone?: boolean }) {
  const { hero } = siteContent;
  const [first, preferred, last] = hero.nameParts;
  return (
    <section className="intro wrap" aria-labelledby="name">
      <div className="title-block">
        <p className="kicker"><DottedLine items={hero.eyebrow} /></p>
        <h1 id="name" aria-label={hero.name}><span>{first}</span> <span><i>{preferred}</i> {last}</span></h1>
        <p className="statement">{phone ? <PhoneStatement text={hero.statement} /> : matchWords(hero.statement)}</p>
      </div>
      <div className="bio">
        <p className="school">{hero.education}</p>
        <p className="degree">{hero.degrees} <span className="spec">({hero.specialization})</span></p>
        <p className="research-focus">
          <b>{hero.interestLabel}</b>
          <span className="areas"><DottedLine items={hero.researchFocus} /></span>
        </p>
        <SocialLinks />
      </div>
      <figure className="portrait">
        <img width="1048" height="1501" src={deferPortrait ? undefined : portrait} alt={hero.portraitAlt} />
      </figure>
      <div className="hero-scroll-hint" aria-hidden="true">
        {hero.scrollHint}
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor"
          strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 2v17M4.5 12.5 11 19l6.5-6.5" />
        </svg>
      </div>
    </section>
  );
}
