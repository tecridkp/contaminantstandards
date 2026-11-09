"use client";

import { useState } from "react";
import { PersonName } from "../person-name";
import type { Publication } from "../site-data";
import { publicationReadLabel, publicationSeries } from "../site-data";

const filters = [
  { id: "all", label: "All publications" },
  { id: "ICS-ER", label: "Evidence reviews" },
  { id: "ICS-IA", label: "Institutional analysis" },
  { id: "reports", label: "Special reports" },
] as const;
export function PublicationLibrary({
  publications,
  reportMode = false,
}: {
  publications: Publication[];
  reportMode?: boolean;
}) {
  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [audience, setAudience] = useState("");
  const audiences = [...new Set(publications.flatMap((publication) => publication.audiences ?? []))].sort();
  const words = query.toLowerCase().trim();
  const shown = [...publications]
    .sort((a, b) => b.datePublished.localeCompare(a.datePublished))
    .filter(
      (p) =>
        (filter === "all" || (filter === "reports" ? Boolean(p.reportVersion) : p.series === filter)) &&
        (!audience || p.audiences?.includes(audience)) &&
        `${p.title} ${p.description} ${p.topic} ${p.identifier} ${p.audiences?.join(" ") ?? ""} ${p.author === "ics" ? "Institute of Contaminant Standards ICS" : "Karen Pendergrass"}`
          .toLowerCase()
          .includes(words),
    );
  return (
    <>
      <div className="library-tools">
        <div
          className="library-filters"
          role="group"
          aria-label="Filter publications by series"
        >
          {filters.filter((f) => !reportMode || f.id !== "reports").map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {reportMode && f.id === "all" ? "All reports" : f.label}
              <span>
                {f.id === "all"
                  ? publications.length
                  : publications.filter((p) => f.id === "reports" ? Boolean(p.reportVersion) : p.series === f.id).length}
              </span>
            </button>
          ))}
        </div>
        <label className="library-search">
          <span className="sr-only">Search publications</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles, topics, records…"
          />
          <span aria-hidden="true">⌕</span>
        </label>
        {audiences.length ? <label className="library-audience" style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 12 }}>
          <span>Audience</span>
          <select value={audience} onChange={(event) => setAudience(event.target.value)} style={{ minHeight: 44, padding: "10px 12px", border: "1px solid #8398ac", borderRadius: 2, color: "var(--inside-navy)", background: "white", font: "12px Arial, sans-serif" }}>
            <option value="">All audiences</option>
            {audiences.map((value) => <option key={value} value={value}>{value.charAt(0).toUpperCase() + value.slice(1)}</option>)}
          </select>
        </label> : null}
      </div>
      <p className="library-result-count" aria-live="polite">
        {shown.length} {reportMode ? shown.length === 1 ? "report" : "reports" : shown.length === 1 ? "publication" : "publications"}
        {words ? ` matching “${query.trim()}”` : " in the record"}
        {audience ? ` · for ${audience}` : ""}
      </p>
      <div className="library-grid">
        {shown.map((p) => (
          <article className="library-card" key={p.identifier}>
            <div className="publication-meta">
              <span>{publicationSeries[p.series].name}</span>
              <span>{p.readingTime}</span>
            </div>
            <p className="inside-label">{p.topic}</p>
            <h3>
              <a href={`/articles/${p.slug}`}>{p.title}</a>
            </h3>
            <p>{p.description}</p>
            {p.reportVersion ? <div style={{ fontSize: 11, lineHeight: 1.8, color: "var(--inside-muted)", marginBottom: 22 }}><span>Version {p.reportVersion}</span>{p.evidenceCutoff ? <span> · Evidence cutoff {p.evidenceCutoff}</span> : null}{p.audiences?.length ? <div>For {p.audiences.join(" · ")}</div> : null}</div> : null}
            <div className="library-card-author">
              {p.author === "ics" ? <a href="/about">Institute of Contaminant Standards</a> : <PersonName person="karen" href="/people/karen-pendergrass" />}
              <time dateTime={p.datePublished}>
                {new Date(p.datePublished + "T00:00:00Z").toLocaleDateString(
                  "en-GB",
                  {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "UTC",
                  },
                )}
              </time>
            </div>
            <a className="inside-row-link" href={`/articles/${p.slug}`}>
              <span>
                {p.identifier}
                <small>{p.reportVersion ? "Read the complete report" : publicationReadLabel(p.series)}</small>
              </span>
              <b aria-hidden="true">↗</b>
            </a>
            {p.pdfHref ? <a className="inside-row-link" href={p.pdfHref} download aria-label={`Download ${p.title} as a free PDF`} style={{ marginTop: 16 }}>Free complete PDF<b aria-hidden="true">↓</b></a> : null}
          </article>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="library-empty">
          <h3>No publications match this search.</h3>
          <p>Try a topic such as evidence, governance, or analyte.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setFilter("all");
              setAudience("");
            }}
          >
            Show all publications →
          </button>
        </div>
      ) : null}
    </>
  );
}
