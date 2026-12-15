import { describe, expect, it } from "vitest";
import { wrapLines } from "@/lib/share-card";

const measure = (text: string) => text.length * 10;

describe("wrapLines", () => {
  it("wraps on words", () => {
    expect(wrapLines(measure, "aaa bbb ccc", 70, 3)).toEqual(["aaa bbb", "ccc"]);
  });
  it("ends with an ellipsis when cut", () => {
    const lines = wrapLines(measure, "aaa bbb ccc ddd eee", 70, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1]?.endsWith("…")).toBe(true);
  });
  it("keeps a single long word", () => {
    expect(wrapLines(measure, "abcdefghijkl", 50, 2)[0]?.length).toBeGreaterThan(0);
  });
});
