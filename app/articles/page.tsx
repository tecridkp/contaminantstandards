import type { Metadata } from "next";
import { InteriorHero, PageNav, SectionIntro } from "../interior";
import { SiteFrame } from "../site-chrome";
import { PersonName } from "../person-name";
import { ReportTracking } from "../report-tracking";
import { PublicationLibrary } from "./publication-library";
import {
  canonical,
  publicationReadLabel,
  publicationSeries,
  publications,
} from "../site-data";

export const metadata: Metadata = {
  title: "Publications & Reports | Institute of Contaminant Standards",
  description:
    "Free ICS special reports, evidence reviews and institutional analysis. Browse by topic, series or audience, read online, and download complete report PDFs.",
  alternates: { canonical: canonical("/articles"), types: { "application/rss+xml": canonical("/articles/feed.xml") } },
  openGraph: {
    title: "Publications & Reports | Institute of Contaminant Standards",
    description:
      "Free special reports, institutional analysis and evidence reviews from ICS, with source-linked web editions and complete report PDFs.",
    type: "website",
    url: canonical("/articles"),
    images: [],
  },
  twitter: {
    card: "summary",
    title: "Publications & Reports | Institute of Contaminant Standards",
    description:
      "Free special reports, institutional analysis and evidence reviews from ICS, with source-linked web editions and complete report PDFs.",
    images: [],
  },
};

export default function ArticlesPage() {
  const latest = [...publications].sort((a, b) =>
    b.datePublished.localeCompare(a.datePublished),
  )[0];
  return (
    <SiteFrame>
      <main className="interior publications-interior">
        <ReportTracking />
        <InteriorHero
          label="PUBLICATIONS FROM ICS"
          title={
            <>
              The thinking behind
              <br />
              <em>the standards.</em>
            </>
          }
          description="Special reports, evidence reviews and institutional analysis. Explore what the literature has measured, how standards are governed, and practical evidence tools for your role."
        >
          <div className="publications-hero-detail">
            <span>{String(publications.length).padStart(2, "0")}</span>
            <div>
              <b>Published records</b>
              <p>
                Two series. Clear authorship.
                <br />
                Persistent identifiers.
              </p>
            </div>
          </div>
        </InteriorHero>
        <PageNav
          items={[
            { href: "#latest", label: "Latest publication" },
            { href: "#special-reports", label: "Special reports" },
            { href: "#library", label: "Browse the library" },
            { href: "#further-reading", label: "Further reading" },
          ]}
        />
        <section className="inside-container inside-section" id="latest">
          <p className="inside-label">
            LATEST / {publicationSeries[latest.series].name}
          </p>
          <article className="publication-feature">
            <div className="publication-feature-art">
              <span className="inside-label">
                {publicationSeries[latest.series].masthead}
              </span>
              <div className="review-orbits" aria-hidden="true">
                <span />
                <span />
                <span />
                <b>
                  Look
                  <br />
                  <em>closer.</em>
                </b>
              </div>
              <span className="inside-label">{latest.identifier}</span>
            </div>
            <div className="publication-feature-copy">
              <div className="publication-meta">
                <span>
                  {new Date(
                    latest.datePublished + "T00:00:00Z",
                  ).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </span>
                <span>{latest.readingTime}</span>
              </div>
              <h2><a href={`/articles/${latest.slug}`}>{latest.title}</a></h2>
              <p>{latest.description}</p>
              <div className="publication-author">
                {latest.author === "ics" ? <a href="/about">Institute of Contaminant Standards</a> : <PersonName person="karen" href="/people/karen-pendergrass" />}
                <span className="publication-author-role">{latest.author === "ics" ? "Institutional publication" : "Standards Architect & Research Lead"}</span>
              </div>
              {latest.reportVersion ? <p className="inside-label">Version {latest.reportVersion}{latest.evidenceCutoff ? ` · Evidence cutoff ${latest.evidenceCutoff}` : ""}</p> : null}
              <a className="inside-row-link" href={`/articles/${latest.slug}`}>
                {latest.reportVersion ? "Read the special report" : publicationReadLabel(latest.series)}
                <b aria-hidden="true">↗</b>
              </a>
              {latest.pdfHref ? <a className="inside-row-link" href={latest.pdfHref} download aria-label={`Download ${latest.title} as a free PDF`} style={{ marginTop: 18 }}>Download the complete PDF · Free<b aria-hidden="true">↓</b></a> : null}
            </div>
          </article>
          <aside className="inside-note" id="special-reports" aria-labelledby="special-reports-title">
            <p className="inside-label">HEAVY METALS SPECIAL REPORTS</p>
            <h3 id="special-reports-title">Start with the decision in front of you.</h3>
            <p>Reports for brands, retailers and ingredient suppliers, with practical companions on VLE sourcing and TECRID laboratory evidence. Read the sources, use the proposed tools, and keep each claim within its scope.</p>
            <a className="inside-button dark" href="/reports">Explore the free report series<span aria-hidden="true">↗</span></a>
          </aside>
        </section>
        <section className="inside-band" id="library">
          <div className="inside-container inside-section">
            <SectionIntro
              label="THE PUBLICATION LIBRARY"
              title={
                <>
                  Explore the <em>record.</em>
                </>
              }
            >
              <p>
                Evidence reviews report source measurements on their original
                basis. Institutional analysis examines governance and methods.
                Neither series sets a certification limit.
              </p>
            </SectionIntro>
            <PublicationLibrary publications={publications} />
          </div>
        </section>
        <section
          className="inside-container inside-section"
          id="further-reading"
        >
          <SectionIntro
            label="FURTHER READING"
            title={
              <>
                Find the right
                <br />
                <em>source for your question.</em>
              </>
            }
          />
          <div className="reading-destinations">
            <a href="/governance/notes">
              <span className="inside-label">RESEARCH INTO GOVERNANCE</span>
              <h3>Evidence governance notes</h3>
              <p>
                Follow the implications of a finding for scope, testing,
                surveillance, and claims.
              </p>
              <span className="inside-row-link">
                Explore the register <b aria-hidden="true">↗</b>
              </span>
            </a>
            <a href="https://heavymetalcertified.com/journal-of-food-metallomics">
              <span className="inside-label">SCHOLARLY SYNTHESIS</span>
              <h3>Journal of Food Metallomics</h3>
              <p>
                Formal research and synthesis, with its own identifiers and
                publication-status record.
              </p>
              <span className="inside-row-link">
                Visit the journal <b aria-hidden="true">↗</b>
              </span>
            </a>
            <a href="https://heavymetalindex.com">
              <span className="inside-label">SOURCE LITERATURE</span>
              <h3>Heavy Metal Index</h3>
              <p>
                The independent literature index. Current standards and
                certification requirements live on the program site.
              </p>
              <span className="inside-row-link">
                Explore the index <b aria-hidden="true">↗</b>
              </span>
            </a>
          </div>
        </section>
      </main>
    </SiteFrame>
  );
}
