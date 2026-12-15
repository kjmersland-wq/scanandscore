// A signed, expiring proof that this device logged in with the family login. Server only.
// The scoring API (worker/contrib.py) checks it with the same FAMILY_TOKEN_SECRET.
import { createHmac } from "node:crypto";

const LIFETIME_SECONDS = 180 * 24 * 3600;

export function signFamilyToken(email: string): string | null {
  const secret = process.env["FAMILY_TOKEN_SECRET"]?.trim();
  if (!secret) return null;
  const payload = `${email.trim().toLowerCase()}|${Math.floor(Date.now() / 1000) + LIFETIME_SECONDS}`;
  const signature = createHmac("sha256", secret).update(payload).digest("hex");
  return `${Buffer.from(payload).toString("base64url")}.${signature}`;
}
