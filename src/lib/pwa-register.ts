// The only place the offline service worker (/sw.js) is registered. It never registers in dev,
// in an iframe or on a Lovable preview host, and removes a stale worker there instead.
const SW_URL = "/sw.js";

function isPreviewHost(hostname: string): boolean {
  const label = hostname.split(".")[0] ?? "";
  const lovableHost = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"].some((d) =>
    hostname.endsWith(d),
  );
  if (lovableHost && /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label)) return true;
  if (lovableHost && /^project--.+-dev$/.test(label)) return true;
  return ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"].some(
    (d) => hostname === d || hostname.endsWith(`.${d}`),
  );
}

async function unregisterAppWorkers() {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    registrations
      .filter((r) => (r.active ?? r.waiting ?? r.installing)?.scriptURL.endsWith(SW_URL))
      .map((r) => r.unregister()),
  );
}

export async function registerOfflineSupport() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  const hostname = window.location.hostname.toLowerCase();
  const inIframe = window.self !== window.top;
  const off = new URLSearchParams(window.location.search).get("sw") === "off";
  try {
    if (!import.meta.env.PROD || inIframe || isPreviewHost(hostname) || off) {
      await unregisterAppWorkers();
      return;
    }
    const registration = await navigator.serviceWorker.register(SW_URL);
    // The worker only caches pages loaded after it took control: add the current one.
    const cache = await caches.open(`workbox-runtime-${registration.scope}`);
    const path = window.location.pathname;
    if (!(await cache.match(path))) await cache.add(path);
  } catch {
    // Offline support is best-effort; the app works without it.
  }
}
