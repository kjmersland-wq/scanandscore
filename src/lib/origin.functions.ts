import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { pickLang } from "./i18n";

export const getRequestOrigin = createServerFn({ method: "GET" }).handler(() => {
  const req = getRequest();
  const url = new URL(req.url);
  // x-forwarded-host is proxy-sanitized only behind the sandbox's localhost rewrite.
  const sandboxHost = url.hostname === "localhost" ? req.headers.get("x-forwarded-host") : null;
  return sandboxHost ? `https://${sandboxHost}` : url.origin;
});

/** Best supported language for the visitor's Accept-Language header. */
export const getPreferredLang = createServerFn({ method: "GET" }).handler(() => {
  const header = getRequest().headers.get("accept-language") ?? "";
  return pickLang(header.split(","));
});
