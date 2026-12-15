import { readEnv } from "./env.server";
// Outgoing email through Resend. Server only.
export interface Mail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/** Throws when the mail is not accepted, so a webhook can ask to be retried. */
export async function sendMail(mail: Mail, idempotencyKey: string) {
  const apiKey = readEnv("RESEND_API_KEY");
  const from = readEnv("RESEND_FROM");
  if (!apiKey || !from) throw new Error("Resend is not configured");
  const replyTo = process.env["RESEND_REPLY_TO"]?.trim();
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      // Resend drops a second send with the same key, so webhook retries do not mail twice.
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({ from, ...mail, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  if (!response.ok) throw new Error(`Resend responded ${response.status}`);
}

/** Tells the owner that a paid order needs attention. Never throws. */
export async function alertOwner(orderId: string, problem: string) {
  console.error(`Pro order ${orderId}: ${problem}`);
  const to = process.env["ALERT_EMAIL"]?.trim();
  if (!to) return;
  try {
    await sendMail(
      {
        to,
        subject: "Scan & Score: et Pro-kjøp trenger oppfølging",
        text: `Ordre ${orderId} i Polar: ${problem}\n\nPolar prøver varselet på nytt automatisk.`,
      },
      `pro-alert-${orderId}`,
    );
  } catch (error) {
    console.error(error);
  }
}
