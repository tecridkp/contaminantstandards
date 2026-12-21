import type { Metadata } from "next";
import { PageHero, SiteFrame } from "../site-chrome";
import { canonical } from "../site-data";
import { siblingLinkAttrs } from "../../lib/site-registry";

export const metadata: Metadata = {
  title: "Licensing & Reuse | Institute of Contaminant Standards",
  description:
    "Institutional licensing route for Heavy Metal Index prose, structured data, and commercial integrations.",
  alternates: { canonical: canonical("/licensing") },
};

const layers = [
  {
    code: "01",
    title: "Published prose",
    status: "CC BY 4.0",
    body:
      "Narrative Heavy Metal Index pages may be quoted, translated, and reused with attribution to the page and persistent identifier where one is assigned.",
  },
  {
    code: "02",
    title: "Structured evidence database",
    status: "Database rights reserved",
    body:
      "Reading and citing individual records is permitted. Systematic extraction, substantial republication, and commercial products built on the curated database require a license from Paleo Certified, Inc.",
  },
  {
    code: "03",
    title: "Underlying source documents",
    status: "Source terms apply",
    body:
      "Papers, agency reports, and third-party datasets remain governed by their own rights holders. The Institute does not relicense those works.",
  },
  {
    code: "04",
    title: "Certification marks & standards",
    status: "Program-governed",
    body:
      "Certification marks, standards editions, and program materials are governed separately by Heavy Metal Tested & Certified and are not included in the Index license.",
  },
];

export default function LicensingPage() {
  return (
    <SiteFrame>
      <main>
        <PageHero
          index="06 / LICENSING"
          eyebrow="Reuse and database rights"
          title={<>Open to read.<br /><em>Structured to license.</em></>}
          description="The Institute separates public reading and citation from substantial commercial reuse of the curated evidence database."
          aside={
            <div className="page-register">
              <span>RIGHTS HOLDER</span>
              <dl>
                <div><dt>Legal entity</dt><dd>Paleo Certified, Inc.</dd></div>
                <div><dt>Public prose</dt><dd>CC BY 4.0</dd></div>
                <div><dt>Structured database</dt><dd>Rights reserved</dd></div>
              </dl>
            </div>
          }
        />

        <section className="licensing-register" aria-label="Licensing layers">
          {layers.map((layer) => (
            <article key={layer.code}>
              <span>{layer.code}</span>
              <div>
                <p className="section-kicker">{layer.status}</p>
                <h2>{layer.title}</h2>
                <p>{layer.body}</p>
              </div>
            </article>
          ))}
        </section>

        <section className="utility-section" aria-label="Canonical CPG certification routing">
          <div className="result-card">
            <p className="section-kicker">CPG PRODUCT CERTIFICATION ROUTING</p>
            <h2>Looking to certify a CPG product or verify a certified brand?</h2>
            <p>
              This page covers institutional licensing for Heavy Metal Index prose
              and structured evidence data. For CPG product certification
              applications, step-by-step process guidance, and transparent license
              pricing, visit the canonical Heavy Metal Tested &amp; Certified hub at{" "}
              <a
                href="https://heavymetalcertified.com/apply"
                {...siblingLinkAttrs("Apply for Heavy Metal Tested & Certified")}
              >
                heavymetalcertified.com/apply
              </a>
              ,{" "}
              <a
                href="https://heavymetalcertified.com/how-to-get-certified"
                {...siblingLinkAttrs("How to get Heavy Metal Tested & Certified")}
              >
                /how-to-get-certified
              </a>
              , and{" "}
              <a
                href="https://heavymetalcertified.com/pricing"
                {...siblingLinkAttrs("Heavy Metal Tested & Certified pricing")}
              >
                /pricing
              </a>
              .
            </p>
            <p className="utility-note">
              For consumer or retailer brand and lot verification, use{" "}
              <a
                href="https://heavymetalcertified.com/verify"
                {...siblingLinkAttrs("Verify an HMTc certified brand or lot")}
              >
                heavymetalcertified.com/verify
              </a>{" "}
              or{" "}
              <a
                href="https://heavymetalcertified.com/brands"
                {...siblingLinkAttrs("HMTc certified brands directory")}
              >
                heavymetalcertified.com/brands
              </a>
              .
            </p>
          </div>
        </section>

        <section className="page-closing">
          <p>COMMERCIAL AND RESEARCH USE</p>
          <h2>Describe the intended use,<br />scope, and distribution.</h2>
          <a className="button button-paper" href="mailto:karen@paleofoundation.com?subject=ICS%20licensing%20inquiry">
            Request licensing guidance <span aria-hidden="true">→</span>
          </a>
          <a className="text-link-light" href="https://heavymetalindex.com/licensing/" target="_blank" rel="noopener">
            Read the complete Heavy Metal Index license posture ↗
          </a>
          <a className="text-link-light" href="https://heavymetalcertified.com/" target="_blank" rel="noopener">
            Certification program terms ↗
          </a>
        </section>
      </main>
    </SiteFrame>
  );
}
