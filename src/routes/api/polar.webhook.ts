import { createFileRoute } from "@tanstack/react-router";
import { handlePolarWebhook } from "@/lib/polar-webhook.server";

export const Route = createFileRoute("/api/polar/webhook")({
  server: {
    handlers: {
      POST: ({ request }) => handlePolarWebhook(request),
    },
  },
});
