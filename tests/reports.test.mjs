import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  PROJECT_ROOT,
  REPORT_SLUGS,
  LEGACY_PAPER_EXEMPTIONS,
  assertMeasurementFirewall,
  assertPublicStructure,
  checkReportProgram,
  citationOrder,
  sha256,
  parsePublicationRegistry,
  parseGeneratedRegistry,
  INITIAL_PDF_SHA256,
  packageChecksum,
  validateRevisionHistory,
} from '../tools/report-checks.mjs';

const programPromise = checkReportProgram();
const suppliedBase = process.env.REPORTS_TEST_BASE_URL;
const httpOptions = suppliedBase ? {} : { skip: 'Set REPORTS_TEST_BASE_URL to an already-running Next.js server for HTTP checks' };
let baseUrl;
if (suppliedBase) {
  baseUrl = new URL(suppliedBase);
  assert.ok(['http:', 'https:'].includes(baseUrl.protocol), 'REPORTS_TEST_BASE_URL must use HTTP(S)');
  assert.ok(!baseUrl.username && !baseUrl.password, 'Do not put credentials in REPORTS_TEST_BASE_URL');
  assert.equal(baseUrl.pathname, '/', 'REPORTS_TEST_BASE_URL must be an origin, without a path');
  assert.ok(!baseUrl.search && !baseUrl.hash, 'REPORTS_TEST_BASE_URL must not contain a query/fragment');
}

async function render(route, accept = 'text/html') {
  assert.ok(baseUrl, 'HTTP checks require REPORTS_TEST_BASE_URL');
  return fetch(new URL(route, baseUrl), {
    headers: { accept },
    redirect: 'manual',
    signal: AbortSignal.timeout(30_000),
  });
}

function articleJsonLd(html) {
  const nodes = [];
  function visit(value) {
    if (!value || typeof value !== 'object') return;
    if (value['@type'] === 'Article') nodes.push(value);
    for (const child of Object.values(value)) {
      if (Array.isArray(child)) child.forEach(visit);
      else if (child && typeof child === 'object') visit(child);
    }
  }
  for (const script of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) visit(JSON.parse(script[1]));
  return nodes;
}

function decodeHtml(value) {
  return value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

test('canonical report sources and generated artifacts agree before rendering', async () => {
  const program = await programPromise;
  assert.equal(program.reports.length, 5);
  assert.equal(program.registry.length, 5);
});

test('measurement firewall rejects occurrence blocks in new institutional analyses', () => {
  const fixture = { slug: 'test-report', series: 'ICS-IA', abstract: [], sections: [{ blocks: [{ type: 'figure', figureId: 'cinnamon-lead' }] }] };
  assert.throws(() => assertMeasurementFirewall(fixture), /only in ICS-ER/);
  assert.doesNotThrow(() => assertMeasurementFirewall({ ...fixture, series: 'ICS-ER' }));
  assert.ok(LEGACY_PAPER_EXEMPTIONS.includes('contaminants-in-baby-wipes'));
  assert.equal(LEGACY_PAPER_EXEMPTIONS.length, 6);
});

test('flat production registrations support unquoted keys and preserve existing articles', () => {
  const source = `export const publications = [
    { slug: "old-analysis", series: "ICS-IA", title: "Existing article" },
    { slug: "brands-heavy-metals-competitive-proof", series: "ICS-ER", reportVersion: "1.0", audiences: ["brands"], author: "ics" },
  ];`;
  assert.equal(parsePublicationRegistry(source).length, 2);
  assert.deepEqual(parseGeneratedRegistry(source).map((record) => record.slug), ['brands-heavy-metals-competitive-proof']);
});

test('registry parser fails closed on nested, dynamic, duplicate and spread registrations', () => {
  for (const registration of [
    '{slug:"brands-heavy-metals-competitive-proof",series:"ICS-ER",metadata:{author:"ics"}}',
    '{slug:getSlug(),series:"ICS-ER"}',
    '{slug:"first",slug:"second",series:"ICS-ER"}',
    '{...other,slug:"brands-heavy-metals-competitive-proof",series:"ICS-ER"}',
  ]) assert.throws(() => parsePublicationRegistry(`export const publications=[${registration}];`));
  assert.throws(() => parseGeneratedRegistry('export const publications=[{slug:"unreleased-report",series:"ICS-ER",reportVersion:"1.0"}];'), /Unexpected stale/);
});

test('public-data guard rejects private provenance without rejecting privacy discussions', () => {
  assert.throws(() => assertPublicStructure({ measurements: [{ visibility: 'private' }] }), /nonpublic/);
  assert.throws(() => assertPublicStructure({ accessToken: 'example' }), /private\/secret/);
  assert.doesNotThrow(() => assertPublicStructure({ text: 'Private COAs require permission; hypothetical examples are labeled.' }));
});

test('presentation revisions retain immutable 1.0 PDFs and reject unsafe version paths', () => {
  const slug = 'brands-heavy-metals-competitive-proof';
  const report = { slug, version: '1.0.1', datePublished: '2026-11-09', evidenceCutoff: '2026-11-09', revisionDescription: 'Presentation correction.' };
  const build = { pdfSha256: 'b'.repeat(64), sourceChecksum: 'c'.repeat(64) };
  const history = [
    { version: '1.0', published: report.datePublished, evidenceCutoff: report.evidenceCutoff, description: 'Initial public edition.', sourceChecksum: 'a'.repeat(64), pdfSha256: INITIAL_PDF_SHA256[slug], pdfHref: `/reports/${slug}/1.0.pdf` },
    { version: report.version, published: report.datePublished, evidenceCutoff: report.evidenceCutoff, description: report.revisionDescription, ...build, pdfHref: `/reports/${slug}/${report.version}.pdf` },
  ];
  assert.doesNotThrow(() => validateRevisionHistory(report, build, history, structuredClone(history)));
  assert.doesNotThrow(() => validateRevisionHistory({ ...report, version: '1.0', revisionDescription: undefined }, history[0], history.slice(0, 1), history.slice(0, 1)));
  assert.throws(() => validateRevisionHistory(report, build, history.slice(1), history.slice(1)), /1.0 must be retained/);
  const overwritten = structuredClone(history);
  overwritten[0].pdfSha256 = 'd'.repeat(64);
  assert.throws(() => validateRevisionHistory(report, build, overwritten, overwritten), /1.0 hash changed/);
  for (const version of ['../1.0', '1.0/other', '1.0?email=x', '01.0', '1.00.1', '1.0.1-extra', '1.0.1.pdf']) {
    const unsafe = structuredClone(history);
    unsafe[1].version = version;
    unsafe[1].pdfHref = `/reports/${slug}/${version}.pdf`;
    assert.throws(() => validateRevisionHistory({ ...report, version }, build, unsafe, unsafe), /invalid historical version/);
  }
  const redirected = structuredClone(history);
  redirected[1].pdfHref = 'https://unrelated.example/report.pdf';
  assert.throws(() => validateRevisionHistory(report, build, redirected, redirected), /unsafe historical PDF path/);
  assert.throws(() => validateRevisionHistory(report, build, history, history.slice(1)), /public\/canonical revision history drift/);
});

test('independent package fingerprint changes when only the render profile changes', async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'ics-profile-check-'));
  try {
    const files = ['report.json', 'references.json', 'chartdata.json', 'design.json'].map((name) => path.join(folder, name));
    await Promise.all(files.map((file, index) => writeFile(file, JSON.stringify([{}, [], {}, { colors: { navy: '#182a3c' } }][index]))));
    const first = await packageChecksum(files[0], files[1], files[2], 'ICS-TEST', files[3]);
    await writeFile(files[3], JSON.stringify({ colors: { navy: '#16232f' } }));
    const second = await packageChecksum(files[0], files[1], files[2], 'ICS-TEST', files[3]);
    assert.match(first, /^[a-f0-9]{64}$/);
    assert.notEqual(first, second, 'A presentation-only correction must change the package fingerprint');
  } finally { await rm(folder, { recursive: true, force: true }); }
});

for (const slug of REPORT_SLUGS) {
  test(`HTTP report renders with corporate metadata and matching citations: ${slug}`, httpOptions, async () => {
    const program = await programPromise;
    const report = program.reports.find((report) => report.slug === slug);
    const record = program.registry.find((record) => record.slug === slug);
    const response = await render(`/articles/${slug}`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /^text\/html\b/i);
    const html = await response.text();
    assert.equal((html.match(/<h1(?:\s|>)/g) ?? []).length, 1);
    assert.ok(decodeHtml(html).includes(report.title), `${slug}: title missing`);
    assert.ok(html.includes(`data-report-version="${report.version}"`));
    const byline = html.match(/<div class="publication-byline">([\s\S]*?)<\/div>/)?.[1];
    assert.ok(byline, `${slug}: missing byline`);
    assert.match(byline, /Institute of Contaminant Standards/);
    assert.doesNotMatch(byline, /Karen Pendergrass/);
    assert.match(html, /<meta name="author" content="Institute of Contaminant Standards"/);
    const nodes = articleJsonLd(html);
    assert.equal(nodes.length, 1, `${slug}: exactly one Article JSON-LD expected`);
    const article = nodes[0];
    assert.deepEqual(article.author, { '@id': 'https://contaminantstandards.com/#organization' });
    assert.equal(article.identifier, record.identifier);
    assert.equal(article.version, report.version);
    assert.equal(article.datePublished, report.datePublished);
    assert.equal(article.encoding?.encodingFormat, 'application/pdf');
    assert.equal(new URL(article.encoding.contentUrl).pathname, record.pdfHref);
    assert.equal(article.articleSection, report.series === 'ICS-ER' ? 'Evidence Review' : 'Institutional Analysis');
    const suggested = html.match(/<section class="citation-box">([\s\S]*?)<\/section>/)?.[1];
    assert.ok(suggested, `${slug}: suggested citation missing`);
    assert.match(suggested, /Institute of Contaminant Standards/);
    assert.doesNotMatch(suggested, /Pendergrass, K\./);
    assert.ok(suggested.includes(record.sourceChecksum), `${slug}: HTML checksum missing`);
    assert.ok(html.includes(`href="${record.pdfHref}"`), `${slug}: PDF download link missing`);

    const numbers = new Map(citationOrder(report).map((id, index) => [id, index + 1]));
    const markerNumbers = [...html.matchAll(/<sup class="cite-marker">([\s\S]*?)<\/sup>/g)].map((marker) => [...marker[1].matchAll(/href="#ref-(\d+)"/g)].map((match) => Number(match[1])));
    const expectedNumbers = [...report.abstract, ...report.sections.flatMap((section) => section.blocks)].filter((block) => block.citations?.length).map((block) => block.citations.map((id) => numbers.get(id)).sort((a, b) => a - b));
    assert.deepEqual(markerNumbers, expectedNumbers, `${slug}: citation numbers/order do not match canonical first use`);
    const anchors = [...html.matchAll(/<li\b[^>]*id="ref-(\d+)"/g)].map((match) => Number(match[1]));
    assert.deepEqual(anchors, [...numbers.values()], `${slug}: missing/extra reference anchors`);
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(ids.length, new Set(ids).size, `${slug}: duplicate HTML anchors`);
    for (const section of report.sections) assert.ok(ids.includes(section.id), `${slug}: missing section anchor ${section.id}`);
    for (const ref of citationOrder(report).map((id) => program.references.get(id))) {
      assert.ok(decodeHtml(html).includes(ref.href), `${slug}: source URL not rendered: ${ref.id}`);
    }
    assert.doesNotMatch(html, /working draft|draft report|not for publication|lorem ipsum|codex-preview/i);
  });
}

test('HTTP publication library and report hub list all five dated corporate reports', httpOptions, async () => {
  const program = await programPromise;
  for (const route of ['/articles', '/reports']) {
    const response = await render(route);
    assert.equal(response.status, 200, route);
    assert.match(response.headers.get('content-type') ?? '', /^text\/html\b/i);
    const html = await response.text();
    // Inspect actual library cards; the featured article is a different layout
    // and does not carry an unrelated literal publication-status badge.
    const entries = [...html.matchAll(/<article\b[^>]*class="[^"]*\blibrary-card\b[^"]*"[^>]*>([\s\S]*?)<\/article>/g)].map((match) => match[1]);
    for (const record of program.registry) {
      const entry = entries.find((entry) => entry.includes(`href="/articles/${record.slug}"`));
      assert.ok(entry, `${route}: missing report card ${record.slug}`);
      const visible = decodeHtml(entry.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
      assert.ok(visible.includes(record.title), `${route}: missing report title ${record.slug}`);
      assert.ok(visible.includes(record.identifier), `${route}: missing identifier ${record.slug}`);
      assert.ok(visible.includes('Institute of Contaminant Standards'), `${route}: missing corporate author ${record.slug}`);
      assert.ok(visible.includes(`Version ${record.reportVersion}`), `${route}: missing version ${record.slug}`);
      const date = new Date(record.datePublished + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
      assert.ok(visible.includes(date), `${route}: missing visible date ${record.slug}`);
      assert.ok(new RegExp(`\\bdatetime="${record.datePublished}"`, 'i').test(entry), `${route}: missing machine-readable date ${record.slug}`);
      assert.ok(entry.includes(`href="${record.pdfHref}"`), `${route}: missing PDF link ${record.slug}`);
      assert.doesNotMatch(entry, /In preparation|working draft/i);
    }
  }
});

test('HTTP current and retained versioned PDFs match canonical public artifacts', httpOptions, async () => {
  const program = await programPromise;
  for (const record of program.registry) {
    const history = JSON.parse(await readFile(path.join(PROJECT_ROOT, 'reports', record.slug, 'revisions.json'), 'utf8'));
    for (const revision of history) {
      const response = await render(revision.pdfHref, 'application/pdf');
      assert.equal(response.status, 200, revision.pdfHref);
      assert.match(response.headers.get('content-type') ?? '', /^application\/pdf\b/);
      const bytes = Buffer.from(await response.arrayBuffer());
      assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
      const local = await readFile(path.join(PROJECT_ROOT, 'public', revision.pdfHref));
      assert.equal(sha256(bytes), sha256(local), `${record.slug}: HTTP/local ${revision.version} PDF mismatch`);
      assert.equal(sha256(bytes), revision.pdfSha256, `${record.slug}: HTTP ${revision.version} PDF/history mismatch`);
    }
  }
});
