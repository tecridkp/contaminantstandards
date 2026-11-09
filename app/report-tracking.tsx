"use client";

import { useEffect } from "react";
import { publications } from "./site-data";

const reportSlugs = new Set(publications.filter((publication) => publication.reportVersion).map((publication) => publication.slug));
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

      const pdfMatch = destination.pathname.match(/^\/reports\/([^/]+)\/1\.0\.pdf$/);
      const sameOrigin = destination.origin === window.location.origin;
      let payload: { event: "pdf_click" | "ecosystem_click"; reportSlug: string | null; destinationHost: string };
      if (sameOrigin && pdfMatch && reportSlugs.has(pdfMatch[1])) {
        payload = { event: "pdf_click", reportSlug: pdfMatch[1], destinationHost: destination.hostname };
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
