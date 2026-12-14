// Polar (merchant of record) over its REST API. Server only: the access token never leaves here.
import type { Lang } from "./i18n";

const API_VERSION = "2026-04";
// Polar's checkout has no Norwegian; it then picks the language from the browser.
const CHECKOUT_LOCALE: Partial<Record<Lang, string>> = { en: "en", de: "de", pl: "pl" };
/** How long after checkout the return link may still fetch the key. The email covers later use. */
const REDEEM_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface PolarConfig {
  token: string;
  organizationId: string;
  productId: string;
  base: string;
}

/** Null until all three values are set; sales and the Pro lock stay off until then. */
export function polarConfig(
  env: Record<string, string | undefined> = process.env,
): PolarConfig | null {
  const token = env["POLAR_ACCESS_TOKEN"]?.trim();
  const organizationId = env["POLAR_ORGANIZATION_ID"]?.trim();
  const productId = env["POLAR_PRODUCT_ID"]?.trim();
  if (!token || !organizationId || !productId) return null;
  const sandbox = env["POLAR_SERVER"]?.trim() === "sandbox";
  return {
    token,
    organizationId,
    productId,
    base: sandbox ? "https://sandbox-api.polar.sh" : "https://api.polar.sh",
  };
}

async function api<T>(config: PolarConfig, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${config.base}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Polar-Version": API_VERSION,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw new Error(`Polar responded ${response.status} for ${path.split("?")[0]}`);
  return (await response.json()) as T;
}

export async function createCheckout(
  config: PolarConfig,
  opts: { lang: Lang; returnUrl: string },
): Promise<string> {
  const locale = CHECKOUT_LOCALE[opts.lang];
  const checkout = await api<{ url: string }>(config, "/v1/checkouts/", {
    products: [config.productId],
    success_url: `${opts.returnUrl}?checkout_id={CHECKOUT_ID}`,
    return_url: opts.returnUrl,
    metadata: { lang: opts.lang },
    ...(locale ? { locale } : {}),
  });
  return checkout.url;
}

/** The customer's newest granted license key, or null while Polar is still creating it. */
export async function findLicenseKey(
  config: PolarConfig,
  customerId: string,
): Promise<string | null> {
  const query = new URLSearchParams({ customer_id: customerId, is_granted: "true", limit: "100" });
  const grants = await api<{ items: { properties?: { license_key_id?: string } }[] }>(
    config,
    `/v1/benefit-grants/?${query}`,
  );
  const id = grants.items.find((g) => g.properties?.license_key_id)?.properties?.license_key_id;
  if (!id) return null;
  return (await api<{ key: string }>(config, `/v1/license-keys/${encodeURIComponent(id)}`)).key;
}

export type Redeemed = { status: "ok"; key: string } | { status: "pending" | "invalid" };

export async function redeem(
  config: PolarConfig,
  checkoutId: string,
  now = Date.now(),
): Promise<Redeemed> {
  const checkout = await api<{
    status: string;
    product_id: string | null;
    customer_id: string | null;
    created_at: string;
  }>(config, `/v1/checkouts/${encodeURIComponent(checkoutId)}`);
  if (checkout.product_id !== config.productId) return { status: "invalid" };
  if (now - Date.parse(checkout.created_at) > REDEEM_WINDOW_MS) return { status: "invalid" };
  if (checkout.status === "confirmed") return { status: "pending" };
  if (checkout.status !== "succeeded") return { status: "invalid" };
  const key = checkout.customer_id ? await findLicenseKey(config, checkout.customer_id) : null;
  return key ? { status: "ok", key } : { status: "pending" };
}

export type LicenseState = "valid" | "invalid" | "unknown";

/** "unknown" means Polar could not answer, so an already activated device keeps its access. */
export async function validateKey(config: PolarConfig, key: string): Promise<LicenseState> {
  try {
    const response = await fetch(`${config.base}/v1/customer-portal/license-keys/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Polar-Version": API_VERSION },
      body: JSON.stringify({ key, organization_id: config.organizationId }),
    });
    // Revoked, disabled, expired and made-up keys all answer 404.
    if (response.status === 404) return "invalid";
    if (!response.ok) return "unknown";
    const body = (await response.json()) as { status?: string };
    return body.status === "granted" ? "valid" : "invalid";
  } catch {
    return "unknown";
  }
}
