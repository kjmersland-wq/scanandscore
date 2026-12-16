import { describe, expect, it } from "vitest";
import { mmpScript } from "../lib/analytics";

describe("mmpScript", () => {
  it("adds the MMP Board tag when enabled with a site key", () => {
    expect(mmpScript(" mmp_abc ", undefined, true)).toEqual([
      { src: "https://www.mmpboard.com/t.js", defer: true, "data-site": "mmp_abc" },
    ]);
  });

  it("uses a custom script address", () => {
    expect(mmpScript("mmp_abc", "https://example.com/t.js", true)[0]?.src).toBe(
      "https://example.com/t.js",
    );
  });

  it("adds nothing without a key or outside production", () => {
    expect(mmpScript("", undefined, true)).toEqual([]);
    expect(mmpScript(undefined, undefined, true)).toEqual([]);
    expect(mmpScript("mmp_abc", undefined, false)).toEqual([]);
  });
});
