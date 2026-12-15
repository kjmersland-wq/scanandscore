import { createFileRoute } from "@tanstack/react-router";
import { handlePolarWebhook } from "@/lib/polar-webhook.server";

export const Route = createFileRoute("/api/polar/webhook")({
  server: {
    handlers: {
      // A plain 200 for checks that the address is alive. Nothing secret is returned.
      GET: () => new Response("ok", { status: 200 }),
      POST: ({ request }) => handlePolarWebhook(request),
    },
  },
});
