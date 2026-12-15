import { describe, expect, it } from "vitest";
import { claimableTier, nextTier, type Rewards } from "@/lib/contribute";
import { proSource } from "@/lib/pro-source";
import { formatDuration } from "@/lib/reward-format";

const NOW = 1_800_000_000_000;

describe("proSource", () => {
  it("is null without any Pro", () => {
    expect(proSource({ licensed: false, family: false, contribUntil: 0, now: NOW })).toBeNull();
  });
  it("lets a payment win over the others, so the page shows what does not run out", () => {
    expect(proSource({ licensed: true, family: true, contribUntil: NOW + 1000, now: NOW })).toBe(
      "paid",
    );
    expect(proSource({ licensed: false, family: true, contribUntil: NOW + 1000, now: NOW })).toBe(
      "family",
    );
  });
  it("counts free time from contributions only until it ends", () => {
    expect(proSource({ licensed: false, family: false, contribUntil: NOW + 1, now: NOW })).toBe(
      "contribution",
    );
    expect(proSource({ licensed: false, family: false, contribUntil: NOW, now: NOW })).toBeNull();
  });
});

describe("formatDuration", () => {
  it.each([
    ["en", 30, "1 month"],
    ["en", 90, "3 months"],
    ["en", 365, "1 year"],
    ["no", 30, "1 måned"],
    ["no", 365, "1 år"],
    ["de", 90, "3 Monate"],
    ["pl", 30, "1 miesiąc"],
    ["pl", 90, "3 miesiące"],
    ["pl", 365, "1 rok"],
    ["en", 120, "4 months"],
  ] as const)("%s %i days", (lang, days, text) => {
    expect(formatDuration(lang, days)).toBe(text);
  });
});

describe("tiers", () => {
  const rewards = (count: number, claimed: number[]): Rewards => ({
    count,
    proUntil: null,
    tiers: [5, 15, 50].map((need, i) => ({
      need,
      days: [30, 90, 365][i] ?? 0,
      claimed: claimed.includes(need),
      reached: count >= need,
    })),
  });
  it("offers the highest reached tier and points at the next one", () => {
    expect(claimableTier(rewards(16, []))?.need).toBe(15);
    expect(nextTier(rewards(16, []))?.need).toBe(50);
  });
  it("offers nothing when everything reached is claimed", () => {
    expect(claimableTier(rewards(16, [5, 15]))).toBeNull();
    expect(nextTier(rewards(60, [5, 15, 50]))).toBeNull();
  });
});
