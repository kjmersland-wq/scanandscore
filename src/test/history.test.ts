import { beforeEach, describe, expect, it } from "vitest";
import {
  addRecent,
  RECENT_FREE,
  RECENT_PRO,
  recentLimit,
  setHistoryPro,
  toggleFilter,
  type RecentItem,
} from "@/lib/storage";

const item = (n: number): RecentItem => ({
  ean: String(n),
  name: `Vare ${n}`,
  brand: "",
  image: null,
  score: 50,
  grade: "ok",
});
const stored = () => JSON.parse(localStorage.getItem("ps:recent") ?? "[]") as RecentItem[];

describe("history length", () => {
  beforeEach(() => localStorage.clear());

  it("keeps 12 scans without Pro and 60 with Pro", () => {
    setHistoryPro(false);
    for (let n = 0; n < 80; n++) addRecent(item(n));
    expect(stored()).toHaveLength(RECENT_FREE);
    localStorage.clear();
    setHistoryPro(true);
    for (let n = 0; n < 80; n++) addRecent(item(n));
    expect(stored()).toHaveLength(RECENT_PRO);
    expect(stored()[0]?.ean).toBe("79");
  });
  it("shows only the free length when Pro has ended", () => {
    expect(recentLimit(false)).toBe(RECENT_FREE);
    expect(recentLimit(true)).toBe(RECENT_PRO);
  });
  it("toggles a filter on and off", () => {
    toggleFilter("gluten");
    toggleFilter("milk");
    toggleFilter("gluten");
    expect(JSON.parse(localStorage.getItem("ps:filters") ?? "[]")).toEqual(["milk"]);
  });
});
