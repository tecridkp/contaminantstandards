import { publications } from "../../site-data";

const MAX_BODY_BYTES = 1024;
const reportSlugs = new Set(publications.filter((publication) => publication.reportVersion).map((publication) => publication.slug));
const ecosystemHosts = new Set([
  "contaminantstandards.com",
  "heavymetalindex.com",
  "heavymetalcertified.com",
  "app.heavymetalcertified.com",
  "tecrid.com",
  "vle.exchange",
]);

type ReportEvent = { event: "pdf_click" | "ecosystem_click"; reportSlug: string | null; destinationHost: string };

async function readBoundedBody(request: Request) {
  if (!request.body) throw new Error("Missing body");
  const length = request.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_BODY_BYTES)) throw new Error("Body limit");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) { await reader.cancel(); throw new Error("Body limit"); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
}

function isReportEvent(value: unknown, siteHost: string): value is ReportEvent {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const event = value as Record<string, unknown>;
  const keys = Object.keys(event);
  if (keys.length !== 3 || keys.some((key) => !["event", "reportSlug", "destinationHost"].includes(key))) return false;
  if (typeof event.destinationHost !== "string") return false;
  if (event.reportSlug !== null && (typeof event.reportSlug !== "string" || !reportSlugs.has(event.reportSlug))) return false;
  if (event.event === "pdf_click") return typeof event.reportSlug === "string" && event.destinationHost === siteHost;
  if (event.event === "ecosystem_click") return ecosystemHosts.has(event.destinationHost) && event.destinationHost !== siteHost;
  return false;
}

/** Worker logs contain click events only; no request headers or raw bodies are logged. */
export async function POST(request: Request) {
  const reject = () => new Response("Invalid report event", { status: 400, headers: { "cache-control": "no-store" } });
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== url.origin) return reject();
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return reject();

  let body: unknown;
  try { body = await readBoundedBody(request); } catch { return reject(); }
  if (!isReportEvent(body, url.hostname)) return reject();

  console.info("ICS_REPORT_EVENT", { event: body.event, reportSlug: body.reportSlug, destinationHost: body.destinationHost });
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
