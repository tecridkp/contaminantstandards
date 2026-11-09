# Production report validation

This checkout uses Next.js. The report checks do not import a Vinext worker, create a server or replace the existing publication guards.

## Source and artifact checks

After canonical report packages and generated articles, figures, PDFs and manifests are present:

```sh
node tools/report-checks.mjs
node --test tests/report-events.test.mjs tests/reports.test.mjs
```

The source/artifact checker verifies the five canonical packages, public source IDs and required APA fields, first-use reference order, generated Cite literals, registry metadata, SVG availability, independently recomputed package checksums, PDF hashes, corporate PDF authorship and page ranges. It parses the production `publications` array with the TypeScript AST. Flat object literals with unquoted keys and scalar arrays are accepted; nested objects, executable values, spread/shorthand properties, computed keys, duplicate keys and duplicate slugs fail closed.

Python standard-library JSON serialization reproduces the generator checksum, including numeric formatting. The default executable is `python3`; use `REPORT_CHECKS_PYTHON` to select another Python runtime. No ReportLab dependency is needed for this check.

The four event tests exercise the actual route and delegated listener after TypeScript transpilation. They cover approved payloads, field minimization, origin/destination/slug rejection, malformed and oversized requests, URL-detail stripping, cleanup and navigation preservation. The registry's real people-data dependency is resolved locally. The tests do not send live analytics events.

Without `REPORTS_TEST_BASE_URL`, the report test file runs its five source/guard/parser tests and explicitly skips seven HTTP checks. That result is not an HTTP pass.

## Real Next.js HTTP checks

Use an already-running server, preferably serving the production build. The test suite does not start or stop it:

```sh
REPORTS_TEST_BASE_URL=http://127.0.0.1:4174 node --test tests/reports.test.mjs
```

Supply an HTTP(S) origin without credentials, path, query or fragment. HTTP checks request all five article routes, the actual `/articles` library and `/reports` hub cards and each versioned PDF. They verify status and content type, corporate byline/metadata/Article JSON-LD/suggested citation, version and package checksum, first-use citation markers, matching reference and section anchors, source URLs and PDF download links. Fetched PDF bytes must match the canonical public artifacts. Unlike the earlier worker harness, there is no mocked asset binding hiding packaging or serving errors. These read-only HTTP assertions do not replace responsive visual review, accessibility evaluation, deployment protection checks or cross-browser testing.

## Keep the existing gates

The existing prebuild firewall, cross-link and automatically discovered article-citation checks remain required. The report checker invokes the existing firewall and verifies those prebuild gates remain wired; it does not weaken or replace them.

```sh
npm run lint:firewall
npm run lint:crosslink
npm run lint:article-citations
npm test
```

The firewall inventory test now expects exactly the legacy baby-wipes review plus the three new ICS-ER audience reports. Its fixture-based fail-closed tests are unchanged. The existing citation checker still discovers all article pages, including pages missing bibliographies, and retains its recorded baby-wipes bibliography exception.

The six pre-existing articles are outside the new program's corporate-authorship and canonical-report assertions. They remain subject to all existing citation, firewall and cross-link rules; this is not a blanket measurement exemption. New occurrence measurements belong in ICS-ER, while the two new ICS-IA companions remain subject to the program's measurement guard.

## Generator drift and limitations

Run the generator's independent byte-for-byte check with the Python environment containing ReportLab and pypdf:

```sh
python tools/build_reports.py --check
```

Do not substitute a successful source/artifact check for regeneration. Full JSX/body drift remains covered by that separate step. PDF page counting in the Node checker reads the uncompressed page dictionaries emitted by the current ReportLab generator; it is not a parser for arbitrary object-stream PDFs.

Private-data checks inspect explicit access/provenance flags, sensitive field names and credential-bearing source URLs. Every exported measurement must have resolved public sources, and its export must equal canonical public research. These structural controls do not prove semantic source truth or establish a security audit. The measurement guard recognizes structured results, the cinnamon measurement figure and explicit measurement-result tables; it does not classify arbitrary prose semantically. Discussions of private evidence, draft regulatory guidance and clearly hypothetical examples remain permitted.
