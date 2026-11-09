import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const toModuleUrl = (source) => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } }).outputText).toString("base64")}`;
const peopleSource = await readFile(new URL("../app/people-data.ts", import.meta.url), "utf8");
const peopleModule = toModuleUrl(peopleSource);
const siteSource = await readFile(new URL("../app/site-data.ts", import.meta.url), "utf8");
// Resolve the production registry's real identity dependency, without mocking it
// or importing framework-only Next.js modules into these pure route tests.
const siteModule = toModuleUrl(siteSource.replace('"./people-data"', JSON.stringify(peopleModule)));
const { publications } = await import(siteModule);
const routeSource = await readFile(new URL("../app/api/report-events/route.ts", import.meta.url), "utf8");
const { POST } = await import(toModuleUrl(routeSource.replace('"../../site-data"', JSON.stringify(siteModule))));
const slug = "tecrid-verifiable-laboratory-evidence";
const currentPdfHref = publications.find((publication) => publication.slug === slug).pdfHref;
const base = { event: "pdf_click", reportSlug: slug, destinationHost: "contaminantstandards.com" };
const request = (value, headers = {}) => new Request("https://contaminantstandards.com/api/report-events", { method: "POST", headers: { "content-type": "application/json", origin: "https://contaminantstandards.com", ...headers }, body: JSON.stringify(value) });

async function captureLogs(run) {
  const entries = [];
  const original = console.info;
  console.info = (...args) => entries.push(args);
  try { await run(entries); } finally { console.info = original; }
}

test("accepts bounded click events and logs only the three approved fields", async () => {
  await captureLogs(async (logs) => {
    assert.equal((await POST(request(base))).status, 204);
    assert.equal((await POST(request({ event: "ecosystem_click", reportSlug: null, destinationHost: "tecrid.com" }))).status, 204);
    assert.equal((await POST(request({ event: "ecosystem_click", reportSlug: slug, destinationHost: "app.heavymetalcertified.com" }))).status, 204);
    assert.deepEqual(logs[0], ["ICS_REPORT_EVENT", base]);
    assert.equal(logs.length, 3);
    assert.deepEqual(Object.keys(logs[1][1]).sort(), ["destinationHost", "event", "reportSlug"]);
  });
});

test("rejects cross-origin, unknown destinations, bad slugs and extra personal fields without logging", async () => {
  await captureLogs(async (logs) => {
    const invalid = [
      request(base, { origin: "https://unrelated.example" }),
      request({ ...base, event: "download_complete" }),
      request({ ...base, reportSlug: "unknown-report" }),
      request({ ...base, reportSlug: null }),
      request({ ...base, destinationHost: "unrelated.example" }),
      request({ ...base, destinationHost: "contaminantstandards.com?email=person@example.com" }),
      request({ ...base, email: "person@example.com" }),
      request({ event: "ecosystem_click", reportSlug: slug, destinationHost: "tecrid.com.evil.example" }),
      request({ event: "ecosystem_click", reportSlug: slug, destinationHost: "contaminantstandards.com" }),
      request([]),
      request(null),
    ];
    for (const input of invalid) assert.equal((await POST(input)).status, 400);
    assert.equal(logs.length, 0);
  });
});

test("rejects malformed, non-JSON and oversized streaming bodies", async () => {
  await captureLogs(async (logs) => {
    assert.equal((await POST(new Request("https://contaminantstandards.com/api/report-events", { method: "POST", headers: { "content-type": "application/json" }, body: "{" }))).status, 400);
    assert.equal((await POST(request(base, { "content-type": "text/plain" }))).status, 400);
    const body = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(700)); controller.enqueue(new Uint8Array(700)); controller.close(); } });
    assert.equal((await POST(new Request("https://contaminantstandards.com/api/report-events", { method: "POST", headers: { "content-type": "application/json" }, body, duplex: "half" }))).status, 400);
    assert.equal(logs.length, 0);
  });
});

test("delegated listener sends click-only beacons, strips URL details and leaves navigation alone", async () => {
  const descriptors = new Map(["document", "window", "navigator", "Element"].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const listeners = new Map();
  const beacons = [];
  class FakeElement { constructor(href) { this.href = href; } closest() { return this; } }
  Object.defineProperty(globalThis, "Element", { configurable: true, value: FakeElement });
  Object.defineProperty(globalThis, "window", { configurable: true, value: { location: { href: "https://contaminantstandards.com/reports", origin: "https://contaminantstandards.com" } } });
  Object.defineProperty(globalThis, "document", { configurable: true, value: { addEventListener: (name, handler) => listeners.set(name, handler), removeEventListener: (name, handler) => { if (listeners.get(name) === handler) listeners.delete(name); } } });
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { sendBeacon: (url, data) => { beacons.push({ url, data }); return true; } } });
  const reactMock = `data:text/javascript,${encodeURIComponent("export function useEffect(effect) { globalThis.__reportTrackingCleanup = effect(); }")}`;
  try {
    const source = await readFile(new URL("../app/report-tracking.tsx", import.meta.url), "utf8");
    const { ReportTracking } = await import(toModuleUrl(source.replace('"./site-data"', JSON.stringify(siteModule)).replace('"react"', JSON.stringify(reactMock))));
    ReportTracking({ reportSlug: slug });
    const click = (href, extra = {}) => listeners.get("click")({ target: new FakeElement(href), button: 0, defaultPrevented: false, preventDefault() { throw new Error("Navigation intercepted"); }, ...extra });
    click(`https://contaminantstandards.com${currentPdfHref}?email=private#page=2`);
    click("https://tecrid.com/join?email=private#account");
    click("https://unrelated.example/path");
    click("https://contaminantstandards.com/reports/not-known/1.0.pdf");
    click(`https://contaminantstandards.com/reports/${slug}/9.9.9.pdf?email=private`);
    click(`https://contaminantstandards.com/reports/${slug}/${currentPdfHref.endsWith('/1.0.pdf') ? '1.0.1' : '1.0'}.pdf`);
    click(`https://unrelated.example${currentPdfHref}`);
    click("https://tecrid.com/join", { defaultPrevented: true });
    assert.equal(beacons.length, 2);
    assert.deepEqual(JSON.parse(await beacons[0].data.text()), base);
    assert.deepEqual(JSON.parse(await beacons[1].data.text()), { event: "ecosystem_click", reportSlug: slug, destinationHost: "tecrid.com" });
    assert.equal(beacons[0].url, "/api/report-events");
    assert.equal(beacons[0].data.type, "application/json");
    globalThis.__reportTrackingCleanup();
    assert.equal(listeners.size, 0);
  } finally {
    delete globalThis.__reportTrackingCleanup;
    for (const [name, descriptor] of descriptors) { if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name]; }
  }
});
