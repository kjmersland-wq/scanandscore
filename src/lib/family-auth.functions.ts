import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { signFamilyToken } from "./family-token.server";
import { canUnlockPro } from "./pro";
import { sendMail } from "./resend.server";

function sameText(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return diff === 0;
}

/** The two people who may sign in. Passwords live in Vercel environment variables. */
function familyMembers() {
  return [
    {
      email: process.env["FAMILY_EMAIL_KJELL"] || "kjmersland@gmail.com",
      password: process.env["FAMILY_PASSWORD_KJELL"]?.trim(),
    },
    {
      email: process.env["FAMILY_EMAIL_ERIK"] || "erik_mersland@hotmail.com",
      password: process.env["FAMILY_PASSWORD_ERIK"]?.trim(),
    },
  ].map((m) => ({ ...m, email: m.email.trim().toLowerCase() }));
}

/** Family login for the Norwegian edition. Only Kjell and Erik can sign in. */
export const checkFamilyLogin = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        email: z.string().max(200),
        password: z.string().max(200),
        lang: z.string().max(5),
      })
      .parse(d),
  )
  .handler(({ data }) => {
    if (data.lang !== "no" || !canUnlockPro(data.lang)) return { ok: false, token: null };

    const email = data.email.trim().toLowerCase();
    let ok = false;
    for (const member of familyMembers()) {
      if (
        member.email === email &&
        member.password &&
        sameText(data.password.trim(), member.password)
      ) {
        ok = true;
      }
    }
    // The token lets the product database mark contributions from this device as family-verified.
    return { ok, token: ok ? signFamilyToken(email) : null };
  });

const lastSent = new Map<string, number>();

/**
 * "Forgot password": mails the current password to the registered address. The answer never says
 * whether the address is known, and one address gets at most one mail a minute.
 */
export const sendFamilyPassword = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ email: z.string().max(200), lang: z.string().max(5) }).parse(d))
  .handler(async ({ data }) => {
    if (data.lang !== "no" || !canUnlockPro(data.lang)) return { ok: false };

    const email = data.email.trim().toLowerCase();
    const member = familyMembers().find((m) => m.email === email);
    if (!member?.password) return { ok: true };

    const now = Date.now();
    if (now - (lastSent.get(email) ?? 0) < 60_000) return { ok: true };
    lastSent.set(email, now);

    try {
      await sendMail(
        {
          to: member.email,
          subject: "Scan & Score: passordet ditt",
          text: `Passordet ditt for Pro-innlogging på Scan & Score er:\n\n${member.password}\n\nHvis du ikke ba om dette, kan du se bort fra e-posten.`,
        },
        `family-password-${email}-${Math.floor(now / 60_000)}`,
      );
    } catch (error) {
      console.error(error);
      return { ok: false };
    }
    return { ok: true };
  });
