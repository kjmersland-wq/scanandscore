import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { LANGS } from "./i18n";
import { languagePath } from "./paths";
import { createCheckout, polarConfig, redeem, validateKey } from "./polar.server";

function requireConfig() {
  const config = polarConfig();
  if (!config) throw new Error("Payments are not set up");
  return config;
}

/** Tells the browser whether Pro is for sale; while it is not, nothing is locked. */
export const getBillingStatus = createServerFn({ method: "GET" }).handler(() => ({
  enabled: polarConfig() !== null,
}));

export const startCheckout = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ lang: z.enum(LANGS) }).parse(d))
  .handler(async ({ data }) => {
    // Return to the address the visitor is on: the activated key is stored per origin.
    const origin = new URL(getRequest().url).origin;
    const returnUrl = `${origin}${languagePath(data.lang)}`;
    return { url: await createCheckout(requireConfig(), { lang: data.lang, returnUrl }) };
  });

export const redeemCheckout = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ checkoutId: z.string().uuid() }).parse(d))
  .handler(({ data }) => redeem(requireConfig(), data.checkoutId));

export const checkLicense = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ key: z.string().min(8).max(100) }).parse(d))
  .handler(async ({ data }) => ({ state: await validateKey(requireConfig(), data.key) }));
