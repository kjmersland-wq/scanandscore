import { describe, expect, it } from "vitest";
import { canUnlockPro, hasProAccess } from "@/lib/pro";
import { setProUnlocked } from "@/lib/storage";

describe("Pro unlock with a code", () => {
  it("works only in the Norwegian edition", () => {
    expect(canUnlockPro("no")).toBe(true);
    expect(canUnlockPro("en")).toBe(false);
    expect(canUnlockPro("pl")).toBe(false);
    expect(canUnlockPro("de")).toBe(false);
  });

  it("stores the flag as pro_unlocked = \"true\" in this browser", () => {
    setProUnlocked();
    expect(window.localStorage.getItem("pro_unlocked")).toBe("true");
  });

  it("gives Pro access when the flag is set, even once Pro is no longer open to all", () => {
    expect(hasProAccess(true, false)).toBe(true);
    expect(hasProAccess(false, false)).toBe(false);
  });
});
