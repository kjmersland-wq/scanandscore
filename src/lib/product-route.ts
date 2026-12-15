// What the product routes share: /product/…, /produkt/… and the older /$lang/product/… all show the
// same page. The address ends in the barcode, optionally followed by a readable name
// (5900123456789-havrekjeks); the canonical address always has the name.
import type { QueryClient } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { normalizeEan } from "./ean";
import { eanFromParam, productSubPath } from "./paths";
import { t, type Lang } from "./i18n";
import { scanQueryOptions } from "./scan";
import { parseGoal } from "./scoring";
import { localizedHead, originQueryOptions } from "./seo";
import { breadcrumbs, productData } from "./structured-data";

interface LoaderArgs {
  params: { ean: string };
  deps: { goal?: string | undefined };
  context: { queryClient: QueryClient };
}

export async function loadProductRoute({ params, deps, context }: LoaderArgs, lang: Lang) {
  const ean = normalizeEan(eanFromParam(params.ean) ?? "");
  if (!ean) throw notFound();
  const [scan, origin] = await Promise.all([
    context.queryClient.ensureQueryData(scanQueryOptions(ean, lang, parseGoal(deps.goal))),
    context.queryClient.ensureQueryData(originQueryOptions),
  ]);
  if (!scan) throw notFound();
  const { name, brand, image, nova, ingredientsText } = scan.product;
  return {
    origin,
    ean,
    name,
    brand,
    image,
    score: scan.score,
    nova,
    ingredients: ingredientsText,
    additives: scan.additives.map((a) => a.name ?? a.code),
  };
}

type Loaded = Awaited<ReturnType<typeof loadProductRoute>>;

export function productHead(lang: Lang, loaded: Loaded | undefined) {
  if (!loaded) {
    return { meta: [{ title: "Scan & Score" }, { name: "robots", content: "noindex" }] };
  }
  const product = [loaded.brand, loaded.name].filter(Boolean).join(" ");
  const pathFor = (l: Lang) => productSubPath(l, loaded.ean, loaded.name);
  return localizedHead({
    lang,
    path: pathFor,
    title: `${product} – ${t(lang, "score")} ${loaded.score}/100 | Scan & Score`,
    description: `${product}: ${loaded.score}/100. ${t(lang, "seo_product_desc")}`,
    origin: loaded.origin,
    image: loaded.image,
    jsonLd: [
      productData(lang, loaded),
      breadcrumbs(lang, [{ name: product, path: pathFor(lang) }]),
    ],
  });
}
