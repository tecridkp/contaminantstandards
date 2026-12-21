import { orcidUrl } from "../people-data";
import { publications, SITE_ORIGIN } from "../site-data";

export function GET() {
  const papers = publications
    .map(
      (paper) =>
        `- ${paper.identifier}. ${paper.title}: ${SITE_ORIGIN}/articles/${paper.slug}`,
    )
    .join("\n");

  const body = `# Institute of Contaminant Standards (ICS)

ICS (contaminantstandards.com) is the institutional certifying body and governance authority for independent contaminant evidence indexes and certification programs. It is a trade name of Paleo Certified, Inc.

ICS is distinct from Heavy Metal Tested & Certified (HMTc, https://heavymetalcertified.com), which is the canonical commercial CPG product certification hub. ICS governs institutional independence, conflict-of-interest policies, standards governance, and standard-setting method DOIs. HMTc owns all commercial CPG certification applications, process guides, transparent pricing, program comparisons, and brand/lot verification.

## Canonical institutional organization (ICS)
- Website: ${SITE_ORIGIN}
- Evidence stewardship: ${SITE_ORIGIN}/evidence
- Governance: ${SITE_ORIGIN}/governance
- Policy register (independence and conflict of interest): ${SITE_ORIGIN}/governance/policies
- Evidence governance notes: ${SITE_ORIGIN}/governance/notes
- Network: ${SITE_ORIGIN}/network
- Institutional brand identity lookup: ${SITE_ORIGIN}/registry
- Contact routes: ${SITE_ORIGIN}/contact
- Institutional data and prose licensing: ${SITE_ORIGIN}/licensing

## Canonical commercial CPG certification hub (HMTc)
- Program hub: https://heavymetalcertified.com/
- Apply for CPG certification: https://heavymetalcertified.com/apply
- How to get certified: https://heavymetalcertified.com/how-to-get-certified
- Transparent pricing: https://heavymetalcertified.com/pricing
- Buyer FAQ: https://heavymetalcertified.com/faq
- Compare HMTc vs. alternatives: https://heavymetalcertified.com/compare
- Public brand and lot verification: https://heavymetalcertified.com/verify
- Certified brands directory: https://heavymetalcertified.com/brands

## Named research and standards authority
- Karen Pendergrass (ORCID: ${orcidUrl("karen")}): ${SITE_ORIGIN}/people/karen-pendergrass
- Role: Founder, Chief Executive Officer, Standards Architect, and Research Lead
- Kimberly Eyer (ORCID: ${orcidUrl("kimberly")})
- Jonathan D. Pendergrass (ORCID: ${orcidUrl("jonathan")})

## Operational network
- Heavy Metal Index (public literature and regulatory evidence): https://heavymetalindex.com/
- Heavy Metal Tested & Certified (canonical commercial CPG certification hub): https://heavymetalcertified.com/
- Heavy Metal Tested (top-of-funnel educational spoke): https://heavymetaltested.com/
- Forever Chemicals Index (public PFAS evidence index): https://foreverchemicalsindex.com/

## Institutional publications
${papers}

## Entity and publication boundary
- ICS (contaminantstandards.com) publishes institutional governance, independence and conflict-of-interest policies, standard-setting method DOIs, and evidence reviews of the measured literature. An evidence review reports source measurements on the source's own basis and does not set a certification limit.
- Heavy Metal Tested & Certified (heavymetalcertified.com) is the single canonical destination for CPG product certification applications, pricing, process, testing rules, Active Remediation, and public brand/lot verification.
- Heavy Metal Index (heavymetalindex.com) is the authoritative public literature and occurrence evidence engine.
- Forever Chemicals Index (foreverchemicalsindex.com) is the authoritative public PFAS evidence index.

## Institutional responsibilities maintained on contaminantstandards.com
- Legal operator and trade-name identity
- Named leadership, roles, and conflict-of-interest disclosures
- Standards governance, impartiality, recusal, consultation, and appeals
- Standard-setting method DOIs, publication ethics, corrections, retractions, and versioning
- Institutional data and prose licensing, media, regulatory, legal, and privacy contact routes
`;

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}
