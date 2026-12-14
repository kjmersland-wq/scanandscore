import type { ScanResult } from "./scoring";

// The owner's shared product database lives in his own Cloudflare service.
// Set VITE_SCAN_COLLECT_URL to that service's origin to send every scan the in-app engine
// scores to POST {origin}/api/scans. When VITE_SCAN_API_URL is set, the scoring backend
// already sees every scan through GET /api/scan/{ean} and saves it there instead.
const env = import.meta.env as Record<string, string | undefined>;

export function collectEndpoint(collectUrl: string | undefined, apiUrl: string | undefined) {
  const base = collectUrl?.trim().replace(/\/$/, "");
  if (!base || apiUrl?.trim()) return null;
  return `${base}/api/scans`;
}

const ENDPOINT = collectEndpoint(env["VITE_SCAN_COLLECT_URL"], env["VITE_SCAN_API_URL"]);

/**
 * True when scans are sent to the owner's shared database. The scoring API in worker/ only
 * caches Open Food Facts data, so using it does not count.
 */
export const SHARES_SCANS = !!ENDPOINT;

/** What is shared: the product and its result. Nothing identifies the visitor or the device. */
export function scanReport(result: ScanResult, scannedAt: string) {
  return { scannedAt, result };
}

/** Best effort and silent: a scan never fails or waits because the database is unreachable. */
export function reportScan(result: ScanResult) {
  if (!ENDPOINT || typeof window === "undefined") return;
  void fetch(ENDPOINT, {
    method: "POST",
    // text/plain keeps this a simple request, so the service needs no CORS preflight handler.
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    body: JSON.stringify(scanReport(result, new Date().toISOString())),
    keepalive: true,
    credentials: "omit",
  }).catch(() => undefined);
}
