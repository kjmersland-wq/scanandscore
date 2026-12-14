// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [
      // Offline support. Registration lives only in src/lib/pwa-register.ts, which refuses
      // dev and Lovable previews; the manifest is the hand-written public/manifest.webmanifest.
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: null,
        devOptions: { enabled: false },
        // Vercel publishes its own static folder; elsewhere the files stay where they were.
        outDir: process.env["VERCEL"] ? ".vercel/output/static" : "dist/client",
        filename: "sw.js",
        manifest: false,
        workbox: {
          navigateFallback: null,
          globPatterns: ["**/*.{js,css,svg,png,webmanifest,woff2}"],
          runtimeCaching: [
            {
              // Pages: always try the network first, fall back to the last copy when offline.
              urlPattern: ({ request, url }) =>
                request.mode === "navigate" && !url.pathname.startsWith("/~oauth"),
              handler: "NetworkFirst",
            },
            {
              urlPattern: ({ url }) => url.hostname === "images.openfoodfacts.org",
              handler: "StaleWhileRevalidate",
              options: { cacheName: "product-images", expiration: { maxEntries: 80 } },
            },
            {
              urlPattern: ({ url }) =>
                url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com",
              handler: "StaleWhileRevalidate",
              options: { cacheName: "fonts", expiration: { maxEntries: 20 } },
            },
          ],
        },
      }),
    ],
  },
});
