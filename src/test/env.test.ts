import { describe, expect, it } from "vitest";
import { envReport, readEnv } from "@/lib/env.server";

describe("readEnv", () => {
  it("removes whitespace, quotes and a Bearer prefix", () => {
    expect(readEnv("A", { A: ' "polar_oat_x"\n' })).toBe("polar_oat_x");
    expect(readEnv("A", { A: "Bearer re_abc " })).toBe("re_abc");
    expect(readEnv("A", { A: "   " })).toBeUndefined();
  });
  it("reports status without values", () => {
    const report = envReport({ POLAR_ACCESS_TOKEN: "re_wrongplace", RESEND_API_KEY: "re_ok" });
    expect(report["POLAR_ACCESS_TOKEN"]).toBe("unexpected_format");
    expect(report["RESEND_API_KEY"]).toBe("ok");
    expect(report["POLAR_WEBHOOK_SECRET"]).toBe("missing");
    expect(JSON.stringify(report)).not.toContain("re_ok");
  });
});
