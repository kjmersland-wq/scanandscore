import { createFileRoute } from "@tanstack/react-router";
import { envReport } from "@/lib/env.server";

/** Which settings are in place (never their values), so a wrong or missing key is visible in seconds. */
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: () => {
        const env = envReport();
        const problems = Object.entries(env).filter(([, status]) => status !== "ok");
        return Response.json(
          { ok: problems.length === 0, env },
          { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } },
        );
      },
    },
  },
});
