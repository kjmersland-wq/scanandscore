import { afterEach, describe, expect, it, vi } from "vitest";

const EAN = "5901234123457";
const OFF = { status: 1, product: { product_name: "Test", nova_group: 3, nutriments: {} } };

async function scanWith(api: () => Promise<Response>) {
  vi.resetModules();
  vi.stubEnv("VITE_SCAN_API_URL", "https://api.example.test");
  const fetchMock = vi.fn((url: string) =>
    url.startsWith("https://api.example.test") ? api() : Promise.resolve(Response.json(OFF)),
  );
  vi.stubGlobal("fetch", fetchMock);
  const { getScan } = await import("@/lib/scan");
  return { scan: () => getScan(EAN, "en", "clean"), fetchMock };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("scan API fallback", () => {
  it.each([429, 502, 503])("scores in the browser when the API answers %i", async (status) => {
    const { scan, fetchMock } = await scanWith(async () => new Response("", { status }));
    expect((await scan())?.product.name).toBe("Test");
    // The API, then our own product database, then Open Food Facts.
    expect(fetchMock.mock.calls.map(([url]) => String(url).replace(/\d{8,13}.*/, "{ean}"))).toEqual(
      [
        "https://api.example.test/api/scan/{ean}",
        "https://api.example.test/api/products/{ean}",
        "https://world.openfoodfacts.org/api/v2/product/{ean}",
      ],
    );
  });

  it("uses a product a visitor added before asking Open Food Facts", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_SCAN_API_URL", "https://api.example.test");
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(
        url.includes("/api/scan/")
          ? new Response("", { status: 429 })
          : url.includes("/api/products/")
            ? Response.json({
                product_name: "Havrekjeks",
                ingredients_text: "Havre, salt",
                x_contributed: { verifiedFamily: false, preliminary: true },
              })
            : Response.json(OFF),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { getScan } = await import("@/lib/scan");
    const result = await getScan(EAN, "en", "clean");
    expect(result?.product.name).toBe("Havrekjeks");
    expect(result?.product.contributed).toEqual({ verifiedFamily: false, preliminary: true });
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("openfoodfacts"))).toBe(false);
  });

  it("scores in the browser when the API is unreachable", async () => {
    const { scan } = await scanWith(() => Promise.reject(new TypeError("offline")));
    expect((await scan())?.product.name).toBe("Test");
  });

  it("trusts a 404 from the API", async () => {
    const { scan, fetchMock } = await scanWith(async () => new Response("", { status: 404 }));
    expect(await scan()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
