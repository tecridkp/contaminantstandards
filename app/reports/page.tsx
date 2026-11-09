import type { Metadata } from "next";
import { InteriorClosing, InteriorHero, PageNav, SectionIntro } from "../interior";
import { JsonLd } from "../json-ld";
import { ReportTracking } from "../report-tracking";
import { SiteFrame } from "../site-chrome";
import { canonical, ORGANIZATION_ID, publications } from "../site-data";
import { PublicationLibrary } from "../articles/publication-library";

const description = "Free ICS heavy metals reports for brands, retailers and ingredient suppliers, with practical VLE and TECRID companions, cited sources and complete PDF editions.";

export const metadata: Metadata = {
  title: "Heavy Metals Special Reports | Institute of Contaminant Standards",
  description,
  alternates: { canonical: canonical("/reports"), types: { "application/rss+xml": canonical("/articles/feed.xml") } },
  openGraph: { title: "ICS Heavy Metals Special Reports", description, type: "website", url: canonical("/reports"), images: [] },
  twitter: { card: "summary", title: "ICS Heavy Metals Special Reports", description, images: [] },
};

export default function ReportsPage() {
  const reports = publications.filter((publication) => publication.reportVersion);
  const cutoffs = [...new Set(reports.map((report) => report.evidenceCutoff).filter(Boolean))];
  return (
    <SiteFrame>
      <main className="interior publications-interior">
        <ReportTracking />
        <JsonLd data={{ "@context": "https://schema.org", "@type": "CollectionPage", "@id": canonical("/reports#series"), url: canonical("/reports"), name: "ICS Heavy Metals Special Reports", description, publisher: { "@id": ORGANIZATION_ID }, mainEntity: { "@type": "ItemList", numberOfItems: reports.length, itemListElement: reports.map((report, index) => ({ "@type": "ListItem", position: index + 1, url: canonical(`/articles/${report.slug}`), name: report.title })) } }} />
        <InteriorHero label="HEAVY METALS SPECIAL REPORTS" title={<>Evidence for your<br /><em>next decision.</em></>} description="Heavy-metal questions cross purchasing, testing, quality and public communication. Start with the report for your role, inspect its sources, and use the proposed tools with their limits in view.">
          <div className="publications-hero-detail"><span>{String(reports.length).padStart(2, "0")}</span><div><b>Free complete reports</b><p>Read online or download the PDF.<br />{cutoffs.length === 1 ? `Evidence checked through ${cutoffs[0]}.` : "Version and evidence cutoff stated in each report."}</p></div></div>
        </InteriorHero>
        <PageNav items={[{ href: "#reports", label: "Choose a report" }, { href: "#using-the-series", label: "Using the series" }, { href: "#disclosure", label: "Authorship & scope" }]} />
        <section className="inside-band" id="reports">
          <div className="inside-container inside-section">
            <SectionIntro label="AUDIENCE REPORTS & PRACTICAL COMPANIONS" title={<>A starting point<br /><em>for your role.</em></>}><p>Brand, retailer and ingredient-supplier reports examine evidence pressures and practical responses. VLE and TECRID companions describe proposed sourcing and laboratory-evidence workflows, while stating what is currently available.</p></SectionIntro>
            <PublicationLibrary publications={reports} reportMode />
          </div>
        </section>
        <section className="inside-container inside-section" id="using-the-series">
          <SectionIntro label="FROM READING TO A REVIEWABLE RECORD" title={<>Use the tools.<br /><em>Keep the context.</em></>}><p>These reports offer a way to structure a question and test a response. They do not replace the original sources or the decisions of your technical, quality and legal teams.</p></SectionIntro>
          <div className="role-trio">
            <article><p className="inside-label">01 / START WITH YOUR DECISION</p><h3>Read for your role.</h3><p>Choose the relevant audience report, then use a companion for a closer look at sourcing or laboratory records. Begin with one product, category or report stream.</p></article>
            <article><p className="inside-label">02 / INSPECT THE EVIDENCE</p><h3>Check the scope.</h3><p>Read the methods, dates, limitations and cited sources. Occurrence, exposure, allegations, legal findings and program requirements answer different questions.</p></article>
            <article><p className="inside-label">03 / TEST THE PROPOSAL</p><h3>Measure what changes.</h3><p>Suggested workflows and examples are labeled as ICS proposals. Use an authorized pilot and a documented baseline before claiming an operational benefit.</p></article>
          </div>
          <aside className="inside-note"><p className="inside-label">ONE REPORT SOURCE · TWO READING FORMATS</p><p>The web edition and complete PDF are generated from the same report package. Keep the version and evidence cutoff with any copy you circulate. Each report includes its sources and institutional disclosure.</p><a className="inside-row-link" href="/articles/feed.xml">Follow publication updates with RSS<b aria-hidden="true">↗</b></a></aside>
        </section>
        <section className="inside-dark" id="disclosure"><div className="inside-container inside-section">
          <SectionIntro label="AUTHORSHIP & ACCOUNTABILITY" title={<>Published by ICS.<br /><em>Relationships disclosed.</em></>}><p>Institute of Contaminant Standards is the publisher and corporate author. The reports discuss an affiliated ecosystem and are not independent third-party endorsements.</p></SectionIntro>
          <div className="role-trio"><article><h3>Evidence keeps its source.</h3><p>HMI is a public literature reference. Private reports and recipient permissions belong in their authorized evidence workflows.</p></article><article><h3>Decisions keep their scope.</h3><p>Authentication, certification and purchasing are separate decisions. A record or mark does not establish universal product safety.</p></article><article><h3>Availability is dated.</h3><p>Reports distinguish observed public capabilities from pilots and proposals. Read the current service requirements before relying on an integration.</p></article></div>
          <a className="inside-button" href="/governance" style={{ marginTop: 36 }}>Read the governance framework<span aria-hidden="true">↗</span></a>
        </div></section>
        <InteriorClosing label="THE COMPLETE PUBLICATION LIBRARY" title={<>Follow the research.<br /><em>Explore the record.</em></>} href="/articles" link="Browse every publication" />
      </main>
    </SiteFrame>
  );
}
