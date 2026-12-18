import { Fragment } from "react";
import { siteContent, socialLinks } from "../config/siteContent";
import { internshipEntries, researchEntries } from "../data/projects";
import type { EntryLink } from "../types/content";
import { Chapter, initialI } from "./Chapter";
import "../styles/paper-word.css";

function EntryLinks({ links = [] }: { links?: EntryLink[] }) {
  return <div className="links">{links.map(link =>
    <a key={link.url} href={link.url} rel="noopener noreferrer" target="_blank">
      {link.label} <span aria-hidden="true">↗</span>
    </a>)}</div>;
}

export function Projects() {
  const copy = siteContent.projects;
  const scholar = socialLinks.find(link => link.icon === "scholar");
  const resume = socialLinks.find(link => link.icon === "resume");
  return <>
    <Chapter name="publications" />
    <div id="research" className="reel-step portfolio-root" data-scene="publications">
      <section className="reel-plane wrap writing" aria-labelledby="publications">
        <div className="sectionhead"><h2 id="publications">{copy.publications}</h2>
          {scholar && <a className="line-link" href={scholar.href} target="_blank" rel="noreferrer">{scholar.label} ↗</a>}
        </div>
        {researchEntries.map(entry => <article className="pub" id={entry.id} key={entry.id}>
          <div className="pubMeta"><span>{entry.credit}</span><small>{entry.status}</small></div>
          <div className="pubTitle"><h3>{entry.title}</h3>
            {entry.authors?.length ? <details>
              <summary>{copy.authors}</summary>
              <p>{entry.authors.map((author, i, authors) => <Fragment key={author.name}>
                {i > 0 && " "}
                <span className="author-name">
                  {author.highlight
                    ? <strong>{author.name}{author.marker}</strong> : <>{author.name}{author.marker}</>}
                  {i < authors.length - 1 && ","}
                </span>
              </Fragment>)}</p>
              {entry.authorNote && <p>{entry.authorNote}</p>}
            </details> : null}
          </div>
          <EntryLinks links={entry.links} />
        </article>)}
        <div className="current"><span>{copy.ongoing.status}</span><span>{copy.ongoing.title}</span></div>
      </section>
    </div>
    <div className="initial-reel" aria-hidden="true" />
    <Chapter name="experience" />
    <div id="experience" className="reel-step portfolio-root" data-scene="experience">
      <section className="reel-plane wrap experience" aria-labelledby="roles-title">
        <div className="sectionhead">
          <h2 id="roles-title">{copy.experienceHeading[0]} <i>{copy.experienceHeading[1]}</i> {initialI(copy.experienceHeading[2], "internships")}</h2>
          {resume && <a className="line-link" href={resume.href} target="_blank" rel="noreferrer">{copy.cv} ↗</a>}
        </div>
        <ul className="roles">{internshipEntries.map(job =>
          <li key={job.institution}><span className="dates">{job.year}</span>
            <div><h3>{job.institution}</h3><span>{job.role}</span></div>
            {job.links.map(link => <a href={link.url} key={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>)}
          </li>)}</ul>
      </section>
    </div>
  </>;
}
