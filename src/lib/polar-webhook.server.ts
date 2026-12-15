import { readEnv } from "./env.server";
// Polar webhooks follow Standard Webhooks: HMAC-SHA256 over "id.timestamp.body".
import { isLang } from "./i18n";
import { findLicenseKey, polarConfig } from "./polar.server";
import { proWelcomeEmail } from "./pro-email";
import { alertOwner, sendMail } from "./resend.server";

const TOLERANCE_SECONDS = 5 * 60;

function fromBase64(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

export async function verifyWebhook(
  body: string,
  headers: Headers,
  secret: string,
  now = Date.now(),
) {
  const id = headers.get("webhook-id");
  const timestamp = Number(headers.get("webhook-timestamp"));
  const signatures = headers.get("webhook-signature");
  if (!secret || !id || !signatures || !Number.isFinite(timestamp)) return false;
  if (Math.abs(now / 1000 - timestamp) > TOLERANCE_SECONDS) return false;

  const encoder = new TextEncoder();
  const content = encoder.encode(`${id}.${timestamp}.${body}`);
  // Polar signs with the secret as text; "whsec_" secrets use the decoded bytes. Accept both.
  const decoded = fromBase64(secret.replace(/^whsec_/, ""));
  const keys = [encoder.encode(secret), ...(decoded?.length ? [decoded] : [])];

  for (const raw of keys) {
    const key = await crypto.subtle.importKey(
      "raw",
      raw,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    for (const entry of signatures.split(" ")) {
      const [version, signature] = entry.split(",", 2);
      const bytes = version === "v1" && signature ? fromBase64(signature) : null;
      if (bytes && (await crypto.subtle.verify("HMAC", key, bytes, content))) return true;
    }
  }
  return false;
}

interface PaidOrder {
  id: string;
  billing_reason: string;
  product_id: string | null;
  customer_id: string;
  customer: { email: string | null };
  metadata?: Record<string, unknown>;
}

const reply = (status: number) => new Response(null, { status });

// Pro itself is switched on by the licence key (the buyer enters it on the site), so only
// order.paid does work. Every other verified event, such as checkout.created or
// benefit_grant.created, is acknowledged with 200: a non-2xx answer counts as a failed delivery
// and makes Polar disable the endpoint.

/** Any status from 500 up makes Polar deliver the event again. */
export async function handlePolarWebhook(request: Request): Promise<Response> {
  const config = polarConfig();
  const secret = readEnv("POLAR_WEBHOOK_SECRET");
  if (!config || !secret) return reply(503);

  const body = await request.text();
  if (!(await verifyWebhook(body, request.headers, secret))) return reply(403);

  let event: { type?: string; data?: PaidOrder };
  try {
    event = JSON.parse(body) as typeof event;
  } catch {
    return reply(400);
  }
  const order = event.data;
  // Only the first payment gets a welcome; renewals are covered by Polar's receipts.
  if (
    event.type !== "order.paid" ||
    !order ||
    order.product_id !== config.productId ||
    !["purchase", "subscription_create"].includes(order.billing_reason)
  ) {
    return reply(200);
  }

  try {
    const email = order.customer.email;
    if (!email) {
      await alertOwner(
        order.id,
        "kunden har ingen e-postadresse, så velkomstmailen ble ikke sendt.",
      );
      return reply(200);
    }
    const key = await findLicenseKey(config, order.customer_id);
    if (!key)
      throw new Error("fant ingen lisensnøkkel. Sjekk at produktet har License Keys-fordelen.");
    // Set by the checkout link (?reference_id=).
    const lang = order.metadata?.["reference_id"];
    await sendMail(
      { to: email, ...proWelcomeEmail(isLang(lang) ? lang : "en", key) },
      `pro-welcome-${order.id}`,
    );
    return reply(200);
  } catch (error) {
    await alertOwner(order.id, error instanceof Error ? error.message : String(error));
    return reply(500);
  }
}
