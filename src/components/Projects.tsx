import { Fragment, useState, type ReactNode } from "react";
import { siteContent, socialLinks } from "../config/siteContent";
import { internshipEntries, researchEntries } from "../data/projects";
import type { EntryLink, ResearchAuthor } from "../types/content";
import { initialI, matchWords } from "./Chapter";
import "../styles/paper-word.css";

const authorNotes = [...new Set(researchEntries.flatMap(entry => entry.authorNote ? [entry.authorNote] : []))];

function Byline({ authors }: { authors: ResearchAuthor[] }) {
  const [expanded, setExpanded] = useState(false);
  // Fold just one continuous run. The first author, equal contributors,
  // highlighted author and final three names always retain their positions.
  const protectedName = (a: ResearchAuthor) => a.marker || a.highlight;
  const limit = authors.length - 3;
  let start = 1;
  while (start < limit && protectedName(authors[start])) start++;
  let end = start;
  while (end < limit && !protectedName(authors[end])) end++;
  const count = end - start;
  const names = authors.map((author, i) =>
    <span className="author-name" key={author.name}>
      {author.highlight ? <strong>{author.name}</strong> : author.name}
      {author.marker && <b className="author-marker" aria-describedby="author-key">{author.marker}</b>}
      {i < authors.length - 1 && ","}
    </span>);
  if (count > 1) {
    const toggle = <span className="byline-toggle" key="toggle">
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? "Show fewer" : `${count} more authors`}
      </button>{!expanded && ","}
    </span>;
    if (expanded) names.push(toggle);
    else names.splice(start, count, toggle);
  }
  return <p className="byline">{names.map((name, i) =>
    <Fragment key={name.key}>{i > 0 && " "}{name}</Fragment>)}</p>;
}

function EntryLinks({ links = [] }: { links?: EntryLink[] }) {
  return <div className="links">{links.map(link =>
    <a key={link.url} href={link.url} rel="noopener noreferrer" target="_blank">
      {link.label} <span aria-hidden="true">↗</span>
    </a>)}</div>;
}

function AcademicHeading({ name, children }: { name: "publications" | "experience"; children: ReactNode }) {
  const { lead, emphasis, numeral } = siteContent.chapters[name];
  const papers = name === "publications";
  const { publications, experienceHeading } = siteContent.projects;
  return <div className="sectionhead">
    <div className="academic-meta">
      <p className="academic-label" id={`${name}-label`}>
        <span className="academic-number">{siteContent.chapterLabel} <b>{numeral}</b></span>
        <span aria-hidden="true">/</span>
        <span>{papers ? publications : initialI(experienceHeading, "internships")}</span>
      </p>
      {children}
    </div>
    <h2 className="academic-title" id={papers ? "publications" : "roles-title"}>
      <span>{papers ? matchWords(lead) : lead}</span>{" "}
      <i>{papers ? matchWords(emphasis) : emphasis}</i>
    </h2>
  </div>;
}

export function Projects() {
  const copy = siteContent.projects;
  const scholar = socialLinks.find(link => link.icon === "scholar");
  const resume = socialLinks.find(link => link.icon === "resume");
  return <>
    <div className="chapter chapter--publications" aria-hidden="true">
      <p className="signature-echo">{matchWords(siteContent.hero.statement)}</p>
    </div>
    <div id="research" className="reel-step portfolio-root" data-scene="publications">
      <section className="reel-plane wrap writing" aria-labelledby="publications-label publications">
        <AcademicHeading name="publications">
          {scholar && <a className="line-link" href={scholar.href} target="_blank" rel="noreferrer">{scholar.label} ↗</a>}
          {authorNotes.length > 0 && <p className="author-note" id="author-key">{authorNotes.join(" · ")}</p>}
        </AcademicHeading>
        {researchEntries.map(entry => <article className="pub" id={entry.id} key={entry.id}>
          <h3>{entry.title.split(/(\S+-\S+|World Models|Human Experience)/).map((part, i) =>
            i % 2 ? <span key={i}>{part}</span> : part)}</h3>
          <p className="pubMeta">
            <span>{entry.credit}</span>
            <span>{entry.status}</span>
          </p>
          {entry.authors?.length ? <Byline authors={entry.authors} /> : null}
          <EntryLinks links={entry.links} />
        </article>)}
        <div className="current"><span>{copy.ongoing.status}</span><span>{copy.ongoing.title}</span></div>
      </section>
    </div>
    <div className="initial-reel" aria-hidden="true" />
    <div id="experience" className="reel-step portfolio-root" data-scene="experience">
      <section className="reel-plane wrap experience" aria-labelledby="experience-label roles-title">
        <AcademicHeading name="experience">
          {resume && <a className="line-link" href={resume.href} target="_blank" rel="noreferrer">{copy.cv} ↗</a>}
        </AcademicHeading>
        <ul className="roles">{internshipEntries.map(job =>
          <li key={job.institution}><span className="dates">{job.year}</span>
            <div><h3>{job.institution}</h3><span>{job.role}</span></div>
            {job.links.map(link => <a href={link.url} key={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>)}
          </li>)}</ul>
      </section>
    </div>
  </>;
}
