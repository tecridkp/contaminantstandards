# Heavy Metals Special Reports

Canonical content is in `reports/<slug>/report.json`; shared source evidence is in `reports/research/`. Each narrative block uses stable source IDs. Figures are calculated from the checked-in datasets; their limitations travel with the chart. `reports/EDITORIAL-CONTRACT.md` records the owner's scope and exclusions.

## Regenerate

Run `npm run reports:build`, then `npm run reports:check`, `npm run reports:drift`, `npm run build`, and `npm run test:reports`. The generator uses Python with ReportLab and pypdf. Set `ICS_REPORT_PYTHON` if the bundled runtime is unavailable. Set `ICS_REPORT_FONT_DIR` to a directory containing licensed Georgia and Arial regular/bold/italic TrueType fonts when not running on macOS. Fonts are embedded in the PDFs; font files are not distributed in this repository.

The canonical packages generate article JSX with literal citation IDs, ordered APA reference arrays, versioned PDFs, SVG figures, build manifests and flat publication records. Edit source packages, never generated outputs. The drift check recreates outputs in memory and rejects mismatches. Bibliography order follows first citation, including abstract, captions and tables. HTML and PDF share a package SHA-256; an unchanged source state regenerates identical PDFs. Page counts, table rendering and every final page must be reviewed after substantive edits.

## Publication and revisions

Version 1.0 comprises three ICS-ER audience reports and two ICS-IA companions. The audience reports include measured and regulatory evidence; companions focus on institutional capabilities and adoption. IDs deliberately reserve existing publication-series numbers rather than reassigning older records. Production publication uses the GitHub repository paleofoundation/contaminantstandards and its Vercel project prj_mwmzt0fsoLyYZT9x6KZzA8OYbXdw. The verified baseline c11637c9fd969721ae04a9d56bc96abb2a695dfd serves contaminantstandards.com. The Sites project retained stale domain metadata; its separately published copy is not the custom-domain production source. Local unrelated edits in the older ICS/production checkout were left untouched.

Create drafts outside `app/` and `public/`. Generation is a release preparation step: generated pages become routable. Do not place a draft in the register or rely on `noindex` for privacy. Prepare changes in an isolated checkout, complete review, and deploy the exact verified source archive. Retain older versioned PDFs when a new version is released, update the current `pdfHref`, and document corrections in the report package and a revision note. The current generator supports v1.0 patch revisions and the first five slugs; extend the explicit identity mapping for additional reports and test stable IDs rather than silently assigning numbers.

## Review scope and limitations

The source-support review is an AI editorial review, not a claim of external peer review, legal approval, clinical evaluation or an independently audited platform. The review record logs inaccessible sources and boundaries. Public-source evidence is used; no private brand COAs or applicant data enter this repository. Current system capabilities are time-specific observations. The event register is selected and does not establish prevalence or a global growth rate of scrutiny. Sample counts and collection dates remain null when unavailable. Original government tables, exact chemical species, native bases, legal status and effective dates govern use of the data.

## Expansion queue

Next bounded reports: HMI evidence methods; HMTc scope/readiness/certification; baby-food retailer evidence; protein-product procurement; cocoa lot comparability; rice and cassava sourcing; nickel implementation across markets; PFAS buyer questions; microplastics method limits; mycotoxin evidence. Each needs a distinct decision question, source update, audience tool and review record. Do not multiply reports by paraphrasing the same narrative.

## Adoption evaluation

Measure downloads and outbound interest separately from actual enrollment, laboratory authorization, retailer pilot start or certification. A click cannot establish any of these outcomes. Pilot teams should keep an aggregate cohort log of invited/participating organizations, evidence turnaround, complete decision trails, exceptions and comparable follow-up results. Use observed denominators and preserve negative results. No conversion rate, time saving or contamination reduction is claimed by the publication itself.

The publication logs best-effort PDF-click and ecosystem-link-click intent through `/api/report-events`. Logs contain event type, report slug and destination host only. They do not collect cookies or reader identifiers, and they do not measure unique people, completed downloads or enrollment. Structured `ICS_REPORT_EVENT` runtime logs are not a durable analytics database. Record qualified inquiries, laboratory onboarding and retailer pilots separately with the responsible teams. Public per-report `history.json` records the initial version and its fingerprints; preserve prior entries and PDFs when publishing revisions.

Version 1.0.1 corrects the publication identity to the canonical live ICS navy/marigold palette, supplied transparent logo and shared Arial/Georgia typography. The render profile participates in the package fingerprint. The five immutable 1.0 downloads remain recorded in history. Live-domain documentation was rechecked; TECRID issuance order/pricing citations and VLE public-observation scope were clarified where applicable. Deploy the verified source to the linked Vercel project, then verify the actual custom-domain HTML and PDF hashes.
