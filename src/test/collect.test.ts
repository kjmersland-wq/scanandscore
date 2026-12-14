import { describe, expect, it } from "vitest";
import { collectEndpoint, scanReport, sharesScans } from "@/lib/collect";
import type { ScanResult } from "@/lib/scoring";

describe("Shared scan database", () => {
  it("sends nothing until the owner's service address is set", () => {
    expect(collectEndpoint(undefined, undefined)).toBeNull();
    expect(collectEndpoint("  ", undefined)).toBeNull();
  });

  it("posts to /api/scans on the owner's service", () => {
    expect(collectEndpoint("https://api.example.com/", undefined)).toBe(
      "https://api.example.com/api/scans",
    );
  });

  it("does not post twice when the scoring backend already receives every scan", () => {
    expect(collectEndpoint("https://api.example.com", "https://api.example.com")).toBeNull();
  });

  it("shares only the scan result and the time, nothing about the visitor", () => {
    const result = { score: 72 } as ScanResult;
    expect(scanReport(result, "2026-12-13T09:45:00.000Z")).toEqual({
      scannedAt: "2026-12-13T09:45:00.000Z",
      result,
    });
  });
});

describe("sharesScans", () => {
  it("is true when this app or the scoring API saves scans", () => {
    expect(sharesScans("https://collect.example.com", undefined)).toBe(true);
    expect(sharesScans(undefined, "https://api.example.com")).toBe(true);
    expect(sharesScans(undefined, "  ")).toBe(false);
    expect(sharesScans(undefined, undefined)).toBe(false);
  });
});
