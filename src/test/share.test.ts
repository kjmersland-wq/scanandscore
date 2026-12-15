import { describe, expect, it } from "vitest";
import { shareLink, sharePageUrl } from "@/lib/share";

describe("Share links", () => {
  it("always point at the brand domain and leave out the visitor's goal", () => {
    expect(sharePageUrl("/")).toBe("https://www.scanandscore.com/");
    expect(sharePageUrl("/no/product/7622210449283")).toBe(
      "https://www.scanandscore.com/no/product/7622210449283",
    );
  });

  it("carry the page address to each network", () => {
    const url = "https://www.scanandscore.com/no";
    expect(shareLink("Facebook", url, "Hei")).toContain(encodeURIComponent(url));
    expect(shareLink("X", url, "Hei")).toContain(encodeURIComponent(url));
    expect(shareLink("LinkedIn", url, "Hei")).toContain(encodeURIComponent(url));
    expect(shareLink("WhatsApp", url, "Hei")).toBe(
      "https://wa.me/?text=" + encodeURIComponent("Hei " + url),
    );
  });
});
