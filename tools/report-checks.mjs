#!/usr/bin/env node
/** Source/artifact checks for the five canonical special reports. No build or network. */
import assert from 'node:assert/strict';
import ts from 'typescript';
import { runFirewall } from './firewall-parent-lint.mjs';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

export const PROJECT_ROOT = fileURLToPath(new URL('../', import.meta.url));
export const REPORT_SLUGS = Object.freeze([
  'retailers-contaminant-assurance',
  'brands-heavy-metals-competitive-proof',
  'ingredient-suppliers-evidence-ready',
  'vle-ingredient-sourcing',
  'tecrid-verifiable-laboratory-evidence',
]);
export const LEGACY_PAPER_EXEMPTIONS = Object.freeze([
  'why-heavy-metal-evidence-requires-an-independent-public-index',
  'from-evidence-to-threshold',
  'standards-as-living-records',
  'a-number-without-a-basis-is-not-a-comparable-result',
  'analyte-identity-is-not-a-footnote',
  'contaminants-in-baby-wipes',
]);
const COMPANIONS = new Set(REPORT_SLUGS.slice(3));
const AUDIENCES = new Set(['retailers', 'brands', 'ingredient suppliers', 'laboratories']);
const BLOCK_TYPES = new Set(['paragraph', 'callout', 'list', 'table', 'figure', 'link']);
const EXCLUDED_COMPARATOR = new RegExp('\\b' + ['clean', 'label'].join('[\\s_-]*') + '\\b', 'i');
const UNRELEASED_COPY = /\b(?:TODO|TBD|lorem ipsum|working draft|draft report|not for publication|internal only|unpublished draft)\b/i;
const PRIVATE_SOURCE = /(?:^|[_ -])(?:private|confidential|internal|proprietary)(?:$|[_ -])/i;
const SECRET_KEYS = /^(?:patientName|patientId|customerEmail|apiKey|accessToken|rawPrivateData|privateSamples)$/i;
const STRUCTURAL_ACCESS_KEYS = /^(?:visibility|accessLevel|confidentiality|sourceAccess|sourceType)$/i;
export const REPORT_VERSION_PATTERN = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*))?$/;
// Published 1.0 bytes, independently checked against the committed artifacts.
// A corrected edition gets a new URL; updating its history must not permit an overwrite.
export const INITIAL_PDF_SHA256 = Object.freeze({
  'retailers-contaminant-assurance': 'f2bd7e7e48bd652c7efb0920e827f9ea9ba1f54996759eea056108bf4e5bba97',
  'brands-heavy-metals-competitive-proof': 'a7ef7f03633c3c569c62b1a45395dfb5ac25b794348d137538dcbf7ee8912f24',
  'ingredient-suppliers-evidence-ready': 'cacf2d4f9511adab452f971769e34e29644363b59eece8817d060d6acb3772a5',
  'vle-ingredient-sourcing': 'e47bee7d1d8a1ee16fdadcf25e3b4b6812a455e3dc7feae5b8ee2070425896f8',
  'tecrid-verifiable-laboratory-evidence': '18053bae565f8d544f1e70a7e25de3346ac435b5cf44420495c3b705da5d876b',
});
const execFileAsync = promisify(execFile);

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
export const allBlocks = (report) => [...report.abstract, ...report.sections.flatMap((s) => s.blocks)];
export const citationOrder = (report) => [...new Set(allBlocks(report).flatMap((b) => b.citations ?? []))];
export const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));

function nonempty(value, message) {
  assert.equal(typeof value, 'string', message);
  assert.ok(value.trim(), message);
}

export function assertPublicStructure(value, location = 'public record') {
  if (Array.isArray(value)) {
    value.forEach((item, i) => assertPublicStructure(item, `${location}[${i}]`));
  } else if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      assert.ok(!SECRET_KEYS.test(key), `${location}: private/secret field ${key}`);
      assert.ok(!(key === 'public' && entry === false), `${location}: nonpublic record`);
      if (STRUCTURAL_ACCESS_KEYS.test(key) && typeof entry === 'string') {
        assert.ok(!PRIVATE_SOURCE.test(entry), `${location}: nonpublic ${key}=${entry}`);
      }
      assertPublicStructure(entry, `${location}.${key}`);
    }
  }
}

function assertPublicUrl(value, location) {
  const url = new URL(value);
  assert.equal(url.protocol, 'https:', `${location}: source must use HTTPS`);
  assert.ok(!url.username && !url.password, `${location}: URL credentials`);
  assert.ok(!/^(?:localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|\[?::1\]?$)/i.test(url.hostname), `${location}: local/private source URL`);
  assert.ok(!/^(?:172\.(?:1[6-9]|2\d|3[01])\.)/.test(url.hostname), `${location}: private source URL`);
  for (const key of url.searchParams.keys()) {
    assert.ok(!/^(?:token|access_token|api_key|secret|signature|x-amz-signature|x-amz-credential)$/i.test(key), `${location}: credential-bearing URL`);
  }
}

export function validateReference(ref, location = ref.id ?? 'reference') {
  for (const key of ['id', 'label', 'href']) nonempty(ref[key], `${location}: missing ${key}`);
  assertPublicUrl(ref.href, location);
  assert.ok(ref.apa && typeof ref.apa === 'object', `${location}: missing APA record`);
  for (const key of ['authors', 'date', 'title']) nonempty(ref.apa[key], `${location}: missing APA ${key}`);
  assert.equal(typeof ref.apa.italicTitle, 'boolean', `${location}: APA italicTitle must be boolean`);
  assertPublicStructure(ref, location);
}

export function assertMeasurementFirewall(report) {
  // Scope is deliberately the five new reports. Legacy papers predate this program.
  const structured = [
    ...(Array.isArray(report.measurements) ? report.measurements : []),
    ...allBlocks(report).filter((b) => b.type === 'measurement' || Array.isArray(b.measurements) && b.measurements.length),
  ];
  const measuredFigures = allBlocks(report).filter((b) => b.type === 'figure' && b.figureId === 'cinnamon-lead');
  const measuredTables = allBlocks(report).filter((b) => {
    if (b.type !== 'table') return false;
    const label = [...b.columns, b.caption ?? ''].join(' ');
    const hasUnits = /(?:\bppm\b|\bppb\b|mg\/kg|µg\/kg|μg\/kg|micrograms? per)/i.test(label);
    const resultLabel = /(?:measured|measurement|concentration|test results|observed|sample results)/i.test(label);
    const hasValues = b.rows.some((row) => row.some((cell) => /^\s*(?:[<>≤≥]\s*)?\d+(?:\.\d+)?(?:\s|$)/.test(String(cell))));
    return hasUnits && resultLabel && hasValues;
  });
  if (structured.length || measuredFigures.length || measuredTables.length) {
    assert.equal(report.series, 'ICS-ER', `${report.slug}: measured occurrence belongs only in ICS-ER`);
  }
}

export function validateReport(report, references) {
  assert.ok(REPORT_SLUGS.includes(report.slug), `Unexpected public report: ${report.slug}`);
  for (const field of ['title', 'subtitle', 'version', 'datePublished', 'evidenceCutoff']) nonempty(report[field], `${report.slug}: missing ${field}`);
  assert.match(report.version, REPORT_VERSION_PATTERN, `${report.slug}: invalid version`);
  assert.match(report.datePublished, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(report.evidenceCutoff, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(['ICS-ER', 'ICS-IA'].includes(report.series), `${report.slug}: invalid series`);
  assert.equal(report.series, COMPANIONS.has(report.slug) ? 'ICS-IA' : 'ICS-ER', `${report.slug}: program series changed`);
  assert.ok(Array.isArray(report.audiences) && report.audiences.length, `${report.slug}: audiences required`);
  report.audiences.forEach((audience) => assert.ok(AUDIENCES.has(audience), `${report.slug}: unknown audience ${audience}`));
  assert.ok(Array.isArray(report.abstract) && report.abstract.length, `${report.slug}: empty abstract`);
  assert.ok(Array.isArray(report.sections) && report.sections.length >= 8, `${report.slug}: incomplete sections`);
  assert.equal(new Set(report.sections.map((s) => s.id)).size, report.sections.length, `${report.slug}: duplicate section IDs`);
  if (report.status !== undefined) assert.equal(report.status, 'published', `${report.slug}: unpublished status`);
  const serialized = JSON.stringify(report);
  assert.ok(!EXCLUDED_COMPARATOR.test(serialized), `${report.slug}: excluded comparator`);
  assert.ok(!UNRELEASED_COPY.test(serialized), `${report.slug}: unfinished/internal copy`);
  assertPublicStructure(report, report.slug);
  for (const section of report.sections) {
    assert.match(section.id, /^[a-z0-9-]+$/, `${report.slug}: invalid section anchor`);
    nonempty(section.title, `${report.slug}: section title required`);
  }
  for (const [index, block] of allBlocks(report).entries()) {
    assert.ok(BLOCK_TYPES.has(block.type ?? 'paragraph'), `${report.slug}: invalid block ${index}`);
    const citations = block.citations ?? [];
    assert.ok(Array.isArray(citations), `${report.slug}: invalid citations array at block ${index}`);
    assert.equal(new Set(citations).size, citations.length, `${report.slug}: duplicate citation in block ${index}`);
    for (const id of citations) assert.ok(references.has(id), `${report.slug}: unresolved citation ${id}`);
    if (block.type === 'table') {
      assert.ok(block.columns.length > 0, `${report.slug}: table has no columns`);
      block.rows.forEach((row) => assert.equal(row.length, block.columns.length, `${report.slug}: uneven table row`));
    }
    if (block.type === 'figure') assert.match(block.figureId, /^[a-z0-9-]+$/);
  }
  const order = citationOrder(report);
  assert.ok(order.length > 0, `${report.slug}: no references cited`);
  assert.deepEqual(report.referenceIds, order, `${report.slug}: referenceIds must match first-use citation order`);
  assertMeasurementFirewall(report);
  return order;
}

/** Parse the existing flat Publication[] literals without evaluating source code.
 * Unsupported expressions, nested objects and duplicate keys fail closed. */
export function parsePublicationRegistry(source) {
  const file = ts.createSourceFile('site-data.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  assert.equal(file.parseDiagnostics.length, 0, 'Publication registry has TypeScript syntax errors');
  const declarations = file.statements.filter(ts.isVariableStatement)
    .flatMap((statement) => [...statement.declarationList.declarations])
    .filter((declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === 'publications');
  assert.equal(declarations.length, 1, 'Exactly one top-level publications declaration is required');
  const array = declarations[0].initializer;
  assert.ok(array && ts.isArrayLiteralExpression(array), 'publications must be a literal array');
  function scalar(node) {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
    if (ts.isNumericLiteral(node)) return Number(node.text);
    if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
    if (node.kind === ts.SyntaxKind.NullKeyword) return null;
    if (ts.isArrayLiteralExpression(node)) return node.elements.map((element) => {
      assert.ok(!ts.isArrayLiteralExpression(element), 'Publication fields must not contain nested arrays');
      return scalar(element);
    });
    assert.fail('Publication fields must be static scalars or arrays of scalars; nested objects and executable expressions are rejected');
  }
  const records = array.elements.map((element) => {
    assert.ok(ts.isObjectLiteralExpression(element), 'Every publication must be a flat object literal');
    const result = {};
    for (const property of element.properties) {
      assert.ok(ts.isPropertyAssignment(property), 'Publication spread/shorthand/method properties are rejected');
      assert.ok(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name), 'Computed publication keys are rejected');
      const key = property.name.text;
      assert.ok(!Object.hasOwn(result, key), `Duplicate publication key: ${key}`);
      result[key] = scalar(property.initializer);
    }
    nonempty(result.slug, 'Publication slug is required');
    assert.match(result.slug, /^[a-z0-9-]+$/, 'Invalid publication slug');
    assert.ok(['ICS-ER', 'ICS-IA'].includes(result.series), `${result.slug}: explicit publication series required`);
    return result;
  });
  assert.equal(new Set(records.map((record) => record.slug)).size, records.length, 'Duplicate publication slugs');
  return records;
}

export function parseGeneratedRegistry(source) {
  const records = parsePublicationRegistry(source);
  for (const record of records.filter((record) => record.reportVersion !== undefined)) {
    assert.ok(REPORT_SLUGS.includes(record.slug), `Unexpected stale/draft report registration: ${record.slug}`);
  }
  return records.filter((record) => REPORT_SLUGS.includes(record.slug));
}

export async function packageChecksum(reportPath, referencePath, chartPath, identifier, profilePath) {
  // Match the generator's documented serialization exactly, including Python's
  // float formatting; JS JSON.stringify would change e.g. 3.0 into 3.
  const script = [
    'import hashlib,json,pathlib,sys',
    'r=json.loads(pathlib.Path(sys.argv[1]).read_text());r["identifier"]=sys.argv[4]',
    'refs=json.loads(pathlib.Path(sys.argv[2]).read_text())',
    'data=json.loads(pathlib.Path(sys.argv[3]).read_text())',
    'profile=json.loads(pathlib.Path(sys.argv[5]).read_text())',
    's=json.dumps({"report":r,"references":refs,"chartdata":data,"renderProfile":profile},ensure_ascii=False,sort_keys=True,indent=2)+"\\n"',
    'print(hashlib.sha256(s.encode()).hexdigest())',
  ].join('\n');
  const { stdout } = await execFileAsync(process.env.REPORT_CHECKS_PYTHON || 'python3', ['-c', script, reportPath, referencePath, chartPath, identifier, profilePath], { maxBuffer: 1024 * 1024 });
  return stdout.trim();
}

export function validateRevisionHistory(report, build, revisions, publicHistory) {
  const { slug } = report;
  assert.ok(Array.isArray(revisions) && revisions.length, `${slug}: revision history required`);
  assert.deepEqual(publicHistory, revisions, `${slug}: public/canonical revision history drift`);
  assert.equal(new Set(revisions.map((entry) => entry.version)).size, revisions.length, `${slug}: duplicate revision version`);
  assertPublicStructure(revisions, `${slug}: revision history`);
  for (const entry of revisions) {
    assert.match(entry.version, REPORT_VERSION_PATTERN, `${slug}: invalid historical version`);
    assert.equal(entry.pdfHref, `/reports/${slug}/${entry.version}.pdf`, `${slug}: unsafe historical PDF path`);
    assert.match(entry.pdfSha256, /^[a-f0-9]{64}$/, `${slug}: invalid historical PDF hash`);
    assert.match(entry.sourceChecksum, /^[a-f0-9]{64}$/, `${slug}: invalid historical source checksum`);
    assert.match(entry.published, /^\d{4}-\d{2}-\d{2}$/, `${slug}: missing historical publication date`);
    assert.match(entry.evidenceCutoff, /^\d{4}-\d{2}-\d{2}$/, `${slug}: missing historical evidence cutoff`);
    nonempty(entry.description, `${slug}: missing revision description`);
  }
  const initial = revisions.find((entry) => entry.version === '1.0');
  assert.ok(initial, `${slug}: published 1.0 must be retained`);
  assert.equal(initial.pdfSha256, INITIAL_PDF_SHA256[slug], `${slug}: published 1.0 hash changed`);
  const current = revisions.find((entry) => entry.version === report.version);
  assert.ok(current, `${slug}: current version missing from revision history`);
  assert.equal(current.pdfSha256, build.pdfSha256, `${slug}: current revision PDF hash mismatch`);
  assert.equal(current.sourceChecksum, build.sourceChecksum, `${slug}: current revision source checksum mismatch`);
  assert.equal(current.published, report.datePublished, `${slug}: current revision date mismatch`);
  assert.equal(current.evidenceCutoff, report.evidenceCutoff, `${slug}: current revision cutoff mismatch`);
  assert.equal(current.description, report.revisionDescription ?? 'Initial public edition.', `${slug}: current revision description mismatch`);
  return revisions;
}

export async function loadProgram(root = PROJECT_ROOT) {
  const reportsDir = path.join(root, 'reports');
  const packs = [];
  const references = new Map();
  for (const name of (await readdir(path.join(reportsDir, 'research'))).filter((name) => name.endsWith('.json')).sort()) {
    const pack = await readJson(path.join(reportsDir, 'research', name));
    assertPublicStructure(pack, `research/${name}`);
    for (const ref of pack.references ?? []) {
      validateReference(ref);
      nonempty(ref.checkedDate, `${ref.id}: missing verification date`);
      nonempty(ref.sourceType, `${ref.id}: missing sourceType`);
      if (references.has(ref.id)) assert.deepEqual(references.get(ref.id), ref, `Conflicting source identity: ${ref.id}`);
      references.set(ref.id, ref);
    }
    packs.push(pack);
  }
  assert.ok(references.size, 'No public research references loaded');
  const reports = await Promise.all(REPORT_SLUGS.map((slug) => readJson(path.join(reportsDir, slug, 'report.json'))));
  const found = [];
  for (const entry of await readdir(reportsDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === 'research') continue;
    try { await stat(path.join(reportsDir, entry.name, 'report.json')); found.push(entry.name); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  assert.deepEqual(found.sort(), [...REPORT_SLUGS].sort(), 'Unexpected draft/report package in public canonical set');
  for (const report of reports) validateReport(report, references);
  for (const pack of packs) {
    for (const field of ['claims', 'events', 'measurements']) {
      for (const record of pack[field] ?? []) {
        assert.ok(Array.isArray(record.sourceIds) && record.sourceIds.length, `${field}/${record.id}: public source IDs required`);
        record.sourceIds.forEach((id) => assert.ok(references.has(id), `${field}/${record.id}: unresolved source ${id}`));
      }
    }
  }
  return { root, reports, packs, references };
}

export async function checkArtifacts(program) {
  const { root, reports, packs, references } = program;
  const firewall = runFirewall(root);
  assert.deepEqual(firewall.errors, [], 'Existing production parent firewall rejected the workspace');
  const packageJson = await readJson(path.join(root, 'package.json'));
  const prebuild = packageJson.scripts?.prebuild ?? '';
  for (const [label, pattern] of [
    ['firewall', /firewall-parent-lint\.mjs|lint:firewall/],
    ['cross-link', /crosslink-lint\.mjs|lint:crosslink/],
    ['article citation', /lint:article-citations/],
  ]) assert.ok(pattern.test(prebuild), `Existing ${label} prebuild gate must remain enabled`);

  const generatedRoutes = [];
  for (const entry of await readdir(path.join(root, 'app/articles'), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    try {
      const source = await readFile(path.join(root, 'app/articles', entry.name, 'page.tsx'), 'utf8');
      if (source.startsWith('// Generated from reports/')) generatedRoutes.push(entry.name);
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  assert.deepEqual(generatedRoutes.sort(), [...REPORT_SLUGS].sort(), 'Unexpected stale/draft generated report route');
  const registry = parseGeneratedRegistry(await readFile(path.join(root, 'app/site-data.ts'), 'utf8'));
  assert.deepEqual(registry.map((r) => r.slug).sort(), [...REPORT_SLUGS].sort(), 'Registry must contain all five reports exactly once');
  const registryBySlug = new Map(registry.map((record) => [record.slug, record]));
  const chartPath = path.join(root, 'public/reports/data/selected-evidence-register.json');
  const profilePath = path.join(root, 'reports/design.json');
  const renderProfile = await readJson(profilePath);
  assertPublicStructure(renderProfile, 'render profile');
  const chartData = await readJson(chartPath);
  assertPublicStructure(chartData, 'public chart data');
  assert.deepEqual(chartData.measurements, packs.flatMap((pack) => pack.measurements ?? []), 'Public measurement export differs from canonical public research');
  for (const report of reports) {
    const slug = report.slug;
    const record = registryBySlug.get(slug);
    const folder = path.join(root, 'app/articles', slug);
    const referencePath = path.join(folder, 'references.json');
    const generatedRefs = await readJson(referencePath);
    const expectedRefs = citationOrder(report).map((id) => {
      const { label, href, apa } = references.get(id);
      return { id, label, href, apa };
    });
    assert.deepEqual(generatedRefs, expectedRefs, `${slug}: generated references/order drift`);
    generatedRefs.forEach((ref) => validateReference(ref));
    const jsx = await readFile(path.join(folder, 'page.tsx'), 'utf8');
    assert.ok(jsx.startsWith(`// Generated from reports/${slug}/report.json.`), `${slug}: missing canonical source marker`);
    assert.ok(!EXCLUDED_COMPARATOR.test(jsx) && !UNRELEASED_COPY.test(jsx), `${slug}: prohibited public copy`);
    assert.ok(!/\b(?:fetch|useEffect)\s*\(|dangerouslySetInnerHTML|from\s+["'][^"']*(?:reports\/research|\/(?:drafts?|private)\/)/i.test(jsx), `${slug}: dynamic/private source leakage`);
    const literalCitations = [...jsx.matchAll(/<Cite\s+ids=\{(\[[^\n]*?\])\}\s*\/>/g)].map((match) => JSON.parse(match[1]));
    const expectedCitations = allBlocks(report).filter((block) => block.citations?.length).map((block) => block.citations);
    assert.deepEqual(literalCitations, expectedCitations, `${slug}: generated literal citations differ from canonical blocks`);
    for (const field of ['slug', 'title', 'series', 'datePublished', 'evidenceCutoff']) assert.equal(record[field], report[field], `${slug}: registry ${field} differs`);
    assert.equal(record.reportVersion, report.version, `${slug}: version mismatch`);
    assert.equal(record.author, 'ics', `${slug}: corporate authorship required`);
    assert.deepEqual(record.audiences, report.audiences, `${slug}: audience mismatch`);
    assert.equal(record.pdfHref, `/reports/${slug}/${report.version}.pdf`, `${slug}: PDF route mismatch`);
    const build = await readJson(path.join(root, 'reports', slug, 'build.json'));
    assert.equal(build.slug, slug);
    assert.equal(build.references, expectedRefs.length, `${slug}: reference count mismatch`);
    assert.match(build.sourceChecksum, /^[a-f0-9]{64}$/);
    assert.equal(record.sourceChecksum, build.sourceChecksum, `${slug}: registry/build checksum mismatch`);
    assert.equal(await packageChecksum(path.join(root, 'reports', slug, 'report.json'), referencePath, chartPath, record.identifier, profilePath), build.sourceChecksum, `${slug}: canonical publication checksum drift`);
    const revisions = validateRevisionHistory(report, build,
      await readJson(path.join(root, 'reports', slug, 'revisions.json')),
      await readJson(path.join(root, 'public/reports', slug, 'history.json')));
    for (const revision of revisions) {
      const retained = await readFile(path.join(root, 'public', revision.pdfHref));
      assert.equal(retained.subarray(0, 5).toString(), '%PDF-', `${slug}: invalid retained ${revision.version} PDF`);
      assert.equal(sha256(retained), revision.pdfSha256, `${slug}: retained ${revision.version} PDF changed`);
    }
    const pdf = await readFile(path.join(root, 'public', record.pdfHref));
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-', `${slug}: invalid PDF signature`);
    assert.equal(sha256(pdf), build.pdfSha256, `${slug}: PDF hash differs from build record`);
    const pdfText = pdf.toString('latin1');
    const actualPages = (pdfText.match(/\/Type\s*\/Page\b/g) ?? []).length;
    assert.equal(actualPages, build.pages, `${slug}: PDF page dictionaries differ from build count`);
    const [minimum, maximum] = COMPANIONS.has(slug) ? [10, 14] : [18, 24];
    assert.ok(build.pages >= minimum && build.pages <= maximum, `${slug}: ${build.pages} PDF pages outside ${minimum}–${maximum}`);
    assert.match(pdfText, /\/Author\s*\(Institute of Contaminant Standards\)/, `${slug}: PDF corporate author missing`);
    assert.ok(pdfText.includes(build.sourceChecksum), `${slug}: PDF package checksum missing`);
    for (const block of allBlocks(report).filter((block) => block.type === 'figure')) {
      const figure = await readFile(path.join(root, 'public/reports/figures', `${block.figureId}.svg`), 'utf8');
      assert.match(figure, /<svg\b/, `${slug}: missing/invalid ${block.figureId} SVG`);
    }
  }
  return { ...program, registry, chartData, renderProfile };
}

export async function checkReportProgram({ root = PROJECT_ROOT } = {}) {
  return checkArtifacts(await loadProgram(root));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const program = await checkReportProgram();
    process.stdout.write(`Report source/artifact checks passed: ${program.reports.length} reports, ${program.references.size} public sources.\n`);
    process.stdout.write('Existing citation/cross-link prebuild gates are retained; generator --check and live HTTP verification remain separate steps.\n');
  } catch (error) {
    process.stderr.write(`Report validation failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
