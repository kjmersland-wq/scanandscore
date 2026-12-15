// Reading secrets from the environment. A value pasted into Vercel often arrives with a trailing
// newline, surrounding quotes or a "Bearer " prefix; all of that is removed so it cannot cause a
// confusing 401/403 later.
export function readEnv(
  name: string,
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  let value = env[name]?.trim();
  if (!value) return undefined;
  value = value.replace(/^(["'])(.*)\1$/s, "$2").trim();
  value = value.replace(/^Bearer\s+/i, "").trim();
  return value || undefined;
}

/** What each secret should look like, so a mix-up (key in the wrong variable) is caught early. */
const EXPECTED_PREFIX: Record<string, string> = {
  POLAR_ACCESS_TOKEN: "polar_oat_",
  POLAR_WEBHOOK_SECRET: "whsec_",
  RESEND_API_KEY: "re_",
};

export type EnvStatus = "ok" | "missing" | "unexpected_format";

export const CHECKED_ENV = [
  "POLAR_ACCESS_TOKEN",
  "POLAR_ORGANIZATION_ID",
  "POLAR_PRODUCT_ID",
  "POLAR_WEBHOOK_SECRET",
  "RESEND_API_KEY",
  "RESEND_FROM",
  "AI_GATEWAY_API_KEY",
  "VITE_SCAN_API_URL",
] as const;

/** Status per variable, never the value. */
export function envReport(
  env: Record<string, string | undefined> = process.env,
): Record<string, EnvStatus> {
  return Object.fromEntries(
    CHECKED_ENV.map((name) => {
      const value = readEnv(name, env);
      const prefix = EXPECTED_PREFIX[name];
      const status: EnvStatus = !value
        ? "missing"
        : prefix && !value.startsWith(prefix)
          ? "unexpected_format"
          : "ok";
      return [name, status];
    }),
  );
}
