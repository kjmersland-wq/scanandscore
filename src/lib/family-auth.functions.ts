import { createServerFn } from "@tanstack/react-start";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { canUnlockPro } from "./pro";

// A valid bcrypt hash that matches nothing, so a wrong e-mail costs the same time as a wrong password.
const DUMMY_HASH = "$2a$10$CwTycUXWue0Thq9StjUM0uJ8.UQzXwE2k1m0b0kqM4oYQ1b1u6C6e";

/** Family login for the Norwegian edition. Only Kjell and Erik can sign in; hashes live in env variables. */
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
  .handler(async ({ data }) => {
    if (data.lang !== "no" || !canUnlockPro(data.lang)) return { ok: false };

    const family = [
      {
        email: process.env["FAMILY_EMAIL_KJELL"] || "kjmersland@gmail.com",
        hash: process.env["FAMILY_PASSWORD_HASH_KJELL"],
      },
      {
        email: process.env["FAMILY_EMAIL_ERIK"] || "erik_mersland@hotmail.com",
        hash: process.env["FAMILY_PASSWORD_HASH_ERIK"],
      },
    ];

    const email = data.email.trim().toLowerCase();
    const person = family.find((p) => p.email.trim().toLowerCase() === email);
    const hash = person?.hash?.trim();
    if (!person || !hash || data.password.length === 0) {
      await bcrypt.compare(data.password, DUMMY_HASH).catch(() => false);
      return { ok: false };
    }
    const ok = await bcrypt.compare(data.password, hash).catch(() => false);
    return { ok };
  });
