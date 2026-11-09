# ICS Heavy Metals Special Report Program

Evidence cutoff: 2026-11-09. US foods, ingredients and supplements first; Canada, EU and UK comparison. Publisher and corporate author: Institute of Contaminant Standards. Institutional relationships must be disclosed. No claim of independent third-party endorsement.

## Non-negotiable editorial rules

- Exclude Clean Label entirely by default. The owner's only permitted exception concerns whether its heavy-metal testing/certification message reaches worried consumers; assertions about continuing questions or reassurance would require evidence. This release uses no exception.
- Separate measured occurrence, exposure, hazard, scrutiny, allegations, legal findings, guidance, enacted limits and proposals. No composite danger score or brand-wide safety ranking.
- Source each consequential claim. Deduplicate underlying scrutiny events. Coverage is a documented selected-event register, not an exhaustive census unless a systematic search supports that assertion.
- Named entities require date, product/sample scope, legal/testing status, limitations and relevant available response. No causal sales attribution from coincident sales movement.
- Palmquist: jurisdiction decision, not a Supreme Court finding on causation or liability. A possible evidence-control intervention is an ICS inference, never a proven prevention claim.
- TECRiD: cryptographically signed, versioned evidence exchange. Authentication is not proof of sampling quality, safety or compliance. Private access does not mean public release. Revocation does not erase copies already received.
- VLE capability and onboarding descriptions must reflect current verified public availability, with pilot/proposed integrations labeled. Never present demonstration credentials as production evidence.
- HMTc statements use the applicable current standard and scope. Finished-product certification does not transfer automatically to ingredients, suppliers or every brand product.
- Confidential improvement supports corrective action and follow-up; it does not override required reporting, withdrawal, recall or lawful disclosure.
- Page targets must be met through substance and readable layout, never filler or artificially large type.

## Canonical report schema

Each report is JSON: {slug,title,subtitle,audiences,series,version,datePublished,evidenceCutoff,abstract:[{text,citations:[]}],sections:[{id,title,blocks:[]}],referenceIds:[],relatedSlugs:[]}.

Allowed blocks:
- {type:"paragraph",text:"...",citations:["source-id"]}
- {type:"callout",title:"...",text:"...",citations:[]}
- {type:"list",items:["plain text",...],citations:[]}
- {type:"table",columns:["..."],rows:[["..."]],caption:"...",citations:[]}
- {type:"figure",figureId:"...",caption:"...",citations:[]}
- {type:"link",text:"...",href:"https://..."}

Plain text fields, no Markdown formatting, no hardcoded citation numbers. Citation IDs resolve against research reference packs. Citation ordering derives from first use, including abstract/tables/captions. Suggested methods and templates are explicitly ICS proposals. Practical checklists and worked scenarios must be audience-specific. Every report includes useful findings, limitations, methods, affiliation disclosure and concrete next steps.

Audience reports target 5,500-7,000 substantive words with 3-5 meaningful figures/tables and 18-24 rendered pages including references. Companions target 3,000-4,000 words and 10-14 pages. Final pagination is verified, not assumed.

## Research provenance

Reference fields use the existing PublicationReference schema plus checkedDate, sourceType and notes. Claims retain source IDs and limitations; events retain date, type, category and underlying-event identity; measurements retain units, analyte form, basis, sample population and uncertainty. Public-source evidence only in publication packages; private records stay out of the public repository.

## Production and acceptance

One canonical package generates explicit JSX, ordered references, figures and PDF. Existing citation/firewall checks remain effective. Institutional authorship must match visible byline, metadata, structured data and suggested citation. Source and PDF share a package checksum. Publish only after source-support review, numerical checks, HTML/PDF parity, citation/firewall/build checks and visual page review. Do not imply human/counsel approval that did not occur.
