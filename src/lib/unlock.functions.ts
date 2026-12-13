import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { canUnlockPro } from "./pro";

function sameText(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return diff === 0;
}

/** Checks the owner's Pro code without sending it to the browser. Nothing is stored. */
export const checkUnlockCode = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().max(200), lang: z.string().max(5) }).parse(d))
  .handler(({ data }) => {
    // One personal code each for the owner and his son; either one unlocks.
    const codes = [process.env["PRO_UNLOCK_CODE"], process.env["PRO_UNLOCK_CODE_SON"]];
    const code = data.code.trim();
    let match = false;
    for (const value of codes) {
      const expected = value?.trim();
      if (expected && sameText(code, expected)) match = true;
    }
    const ok = canUnlockPro(data.lang) && code.length > 0 && match;
    return { ok };
  });
