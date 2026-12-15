import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { canUnlockPro } from "./pro";

function sameText(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return diff === 0;
}

/** Family login for the Norwegian edition. Only Kjell and Erik can sign in; passwords live in env variables. */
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
    if (data.lang !== "no" || !canUnlockPro(data.lang)) return { ok: false };

    const allowed = [
      {
        email: process.env["FAMILY_EMAIL_KJELL"] || "kjmersland@gmail.com",
        password: process.env["FAMILY_PASSWORD_KJELL"],
      },
      {
        email: process.env["FAMILY_EMAIL_ERIK"] || "erik_mersland@hotmail.com",
        password: process.env["FAMILY_PASSWORD_ERIK"],
      },
    ];

    const email = data.email.trim().toLowerCase();
    let ok = false;
    for (const a of allowed) {
      const expected = a.password?.trim();
      if (
        a.email.trim().toLowerCase() === email &&
        expected &&
        sameText(data.password.trim(), expected)
      ) {
        ok = true;
      }
    }
    return { ok };
  });
