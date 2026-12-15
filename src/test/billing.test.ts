import { createHmac } from "node:crypto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LANGS } from "@/lib/i18n";
import { handlePolarWebhook, verifyWebhook } from "@/lib/polar-webhook.server";
import { polarConfig, redeem, validateKey } from "@/lib/polar.server";
import { proWelcomeEmail } from "@/lib/pro-email";
import { useAllowedGoal, useHasPro } from "@/lib/pro";
import { setLicense, setSalesFlag } from "@/lib/storage";

vi.mock("@/lib/billing.functions", () => ({ getBillingStatus: () => new Promise(() => {}) }));

const env = {
  POLAR_ACCESS_TOKEN: "token",
  POLAR_ORGANIZATION_ID: "org",
  POLAR_PRODUCT_ID: "prod",
};
const config = polarConfig(env)!;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** Answers each request by the first matching URL fragment and records what was sent. */
function fakeFetch(routes: Record<string, () => Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    const match = Object.keys(routes).find((part) => url.includes(part));
    return match ? routes[match]!() : json({}, 500);
  });
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  window.localStorage.clear();
});

describe("Polar configuration", () => {
  it("stays off until all three values are set", () => {
    expect(polarConfig({})).toBeNull();
    expect(polarConfig({ ...env, POLAR_PRODUCT_ID: " " })).toBeNull();
    expect(config.base).toBe("https://api.polar.sh");
    expect(polarConfig({ ...env, POLAR_SERVER: "sandbox" })!.base).toBe(
      "https://sandbox-api.polar.sh",
    );
  });
});

describe("Fetching and checking the license key", () => {
  const checkout = {
    status: "succeeded",
    product_id: "prod",
    customer_id: "cus",
    created_at: new Date().toISOString(),
  };
  const routes = (over: Partial<typeof checkout> = {}) => ({
    "/v1/checkouts/": () => json({ ...checkout, ...over }),
    "/v1/benefit-grants/": () => json({ items: [{ properties: { license_key_id: "lk" } }] }),
    "/v1/license-keys/lk": () => json({ key: "KEY-1234" }),
  });

  it("hands out the key for a paid checkout", async () => {
    fakeFetch(routes());
    await expect(redeem(config, "c1")).resolves.toEqual({ status: "ok", key: "KEY-1234" });
  });

  it("refuses unpaid, foreign and old checkouts", async () => {
    for (const over of [
      { status: "open" },
      { product_id: "other" },
      { created_at: "2020-01-01T00:00:00Z" },
    ]) {
      fakeFetch(routes(over));
      await expect(redeem(config, "c1")).resolves.toEqual({ status: "invalid" });
    }
  });

  it("tells a revoked key apart from an unreachable Polar", async () => {
    fakeFetch({ validate: () => json({ status: "granted" }) });
    await expect(validateKey(config, "KEY")).resolves.toBe("valid");
    fakeFetch({ validate: () => json({}, 404) });
    await expect(validateKey(config, "KEY")).resolves.toBe("invalid");
    fakeFetch({ validate: () => json({}, 503) });
    await expect(validateKey(config, "KEY")).resolves.toBe("unknown");
  });
});

describe("Polar webhook", () => {
  const secret = "polar_whs_test";
  const signed = (body: string, seconds = Math.floor(Date.now() / 1000)) =>
    new Headers({
      "webhook-id": "evt_1",
      "webhook-timestamp": String(seconds),
      "webhook-signature": `v1,${createHmac("sha256", secret).update(`evt_1.${seconds}.${body}`).digest("base64")}`,
    });
  const order = (over: object = {}) =>
    JSON.stringify({
      type: "order.paid",
      data: {
        id: "ord_1",
        billing_reason: "subscription_create",
        product_id: "prod",
        customer_id: "cus",
        customer: { email: "kunde@example.com" },
        metadata: { reference_id: "pl" },
        ...over,
      },
    });
  const send = (body: string, headers = signed(body)) =>
    handlePolarWebhook(
      new Request("https://x/api/polar/webhook", { method: "POST", body, headers }),
    );

  it.each(["checkout.created", "checkout.updated", "benefit_grant.created", "order.created"])(
    "acknowledges %s with 200 without doing anything",
    async (type) => {
      const body = JSON.stringify({ type, data: { id: "x" } });
      expect((await send(body)).status).toBe(200);
    },
  );

  it("refuses a delivery with a wrong signature", async () => {
    const body = order();
    const forged = signed(body);
    forged.set("webhook-signature", "v1,AAAA");
    expect((await send(body, forged)).status).toBe(403);
  });

  beforeEach(() => {
    for (const [name, value] of Object.entries({
      ...env,
      POLAR_WEBHOOK_SECRET: secret,
      RESEND_API_KEY: "re_test",
      RESEND_FROM: "Scan & Score <hei@example.com>",
    })) {
      vi.stubEnv(name, value);
    }
  });

  it("rejects a changed body and an old timestamp", async () => {
    const body = order();
    await expect(verifyWebhook(body, signed(body), secret)).resolves.toBe(true);
    await expect(verifyWebhook(`${body} `, signed(body), secret)).resolves.toBe(false);
    await expect(verifyWebhook(body, signed(body, 1_000), secret)).resolves.toBe(false);
    expect((await send(body, signed("something else"))).status).toBe(403);
  });

  it("accepts a whsec_ secret, signed with the whole text or with its decoded bytes", async () => {
    const bytes = Buffer.from("a dummy key used only by this test");
    const whsec = `whsec_${bytes.toString("base64")}`;
    const body = order();
    const seconds = Math.floor(Date.now() / 1000);
    for (const key of [whsec, bytes]) {
      const signature = createHmac("sha256", key).update(`evt_1.${seconds}.${body}`);
      const headers = new Headers({
        "webhook-id": "evt_1",
        "webhook-timestamp": String(seconds),
        "webhook-signature": `v1,${signature.digest("base64")}`,
      });
      await expect(verifyWebhook(body, headers, whsec)).resolves.toBe(true);
    }
  });

  const happy = {
    "/v1/benefit-grants/": () => json({ items: [{ properties: { license_key_id: "lk" } }] }),
    "/v1/license-keys/lk": () => json({ key: "KEY-1234" }),
    "api.resend.com": () => json({ id: "m1" }),
  };

  it("mails the key once per order, in the buyer's language", async () => {
    const calls = fakeFetch(happy);
    expect((await send(order())).status).toBe(200);
    const mail = calls.find((c) => c.url.includes("resend"))!;
    expect((mail.init.headers as Record<string, string>)["Idempotency-Key"]).toBe(
      "pro-welcome-ord_1",
    );
    const body = JSON.parse(mail.init.body as string);
    expect(body.to).toBe("kunde@example.com");
    expect(body.subject).toBe("Witaj w Scan & Score Pro");
    expect(body.text).toContain("https://www.scanandscore.com/pl#license=KEY-1234");
  });

  it("ignores renewals and other products", async () => {
    const calls = fakeFetch(happy);
    expect((await send(order({ billing_reason: "subscription_cycle" }))).status).toBe(200);
    expect((await send(order({ product_id: "other" }))).status).toBe(200);
    expect(calls).toHaveLength(0);
  });

  it("asks Polar to retry and alerts the owner when the key is missing", async () => {
    vi.stubEnv("ALERT_EMAIL", "eier@example.com");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const calls = fakeFetch({ ...happy, "/v1/benefit-grants/": () => json({ items: [] }) });
    expect((await send(order())).status).toBe(500);
    const mail = calls.find((c) => c.url.includes("resend"))!;
    expect(JSON.parse(mail.init.body as string).to).toBe("eier@example.com");
  });
});

describe("Welcome mail", () => {
  it("has a subject and the key in every language", () => {
    for (const lang of LANGS) {
      const mail = proWelcomeEmail(lang, "KEY-1234");
      expect(mail.subject).toContain("Scan & Score Pro");
      expect(mail.text).toContain("KEY-1234");
    }
  });
});

describe("The Pro lock", () => {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: new QueryClient() }, children);
  const state = () =>
    renderHook(() => ({ pro: useHasPro(), goal: useAllowedGoal("lowcarb") }), { wrapper }).result
      .current;

  it("locks nothing while Pro is not for sale", () => {
    expect(state()).toEqual({ pro: true, goal: "lowcarb" });
  });

  it("locks the Pro goals once sales are open, until a key is activated", () => {
    setSalesFlag(true);
    expect(state()).toEqual({ pro: false, goal: "clean" });
    setLicense({ key: "KEY-1234", checkedAt: Date.now() });
    expect(state()).toEqual({ pro: true, goal: "lowcarb" });
  });
});
