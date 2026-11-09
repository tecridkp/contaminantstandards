"use client";

import { useEffect } from "react";
import { publications } from "./site-data";

// Only exact, current registry PDF paths qualify; no guessed version or URL data
// is included in the beacon. Historical PDFs remain directly downloadable.
const reportPdfs = new Map<string, string>();
for (const publication of publications) {
  const version = publication.reportVersion;
  if (version && /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*))?$/.test(version)
    && /^[a-z0-9-]+$/.test(publication.slug)
    && publication.pdfHref === `/reports/${publication.slug}/${version}.pdf`) {
    reportPdfs.set(publication.pdfHref, publication.slug);
  }
}
const reportSlugs = new Set(reportPdfs.values());
const ecosystemHosts = new Set([
  "contaminantstandards.com",
  "heavymetalindex.com",
  "heavymetalcertified.com",
  "app.heavymetalcertified.com",
  "tecrid.com",
  "vle.exchange",
]);

/** Click intent only: no navigation interception, identity, cookies or conversion inference. */
export function ReportTracking({ reportSlug }: { reportSlug?: string }) {
  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || typeof navigator.sendBeacon !== "function") return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!anchor) return;

      let destination: URL;
      try { destination = new URL(anchor.href, window.location.href); } catch { return; }

      const pdfSlug = reportPdfs.get(destination.pathname);
      const sameOrigin = destination.origin === window.location.origin;
      let payload: { event: "pdf_click" | "ecosystem_click"; reportSlug: string | null; destinationHost: string };
      if (sameOrigin && pdfSlug) {
        payload = { event: "pdf_click", reportSlug: pdfSlug, destinationHost: destination.hostname };
      } else if (!sameOrigin && destination.protocol === "https:" && ecosystemHosts.has(destination.hostname)) {
        payload = { event: "ecosystem_click", reportSlug: reportSlug && reportSlugs.has(reportSlug) ? reportSlug : null, destinationHost: destination.hostname };
      } else {
        return;
      }

      // A rejected or unavailable beacon must never delay the destination.
      try { navigator.sendBeacon("/api/report-events", new Blob([JSON.stringify(payload)], { type: "application/json" })); } catch { /* Best effort only. */ }
    }
    document.addEventListener("click", handleClick, { passive: true });
    return () => document.removeEventListener("click", handleClick);
  }, [reportSlug]);

  return null;
}
