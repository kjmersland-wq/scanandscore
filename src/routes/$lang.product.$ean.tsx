import { createFileRoute, notFound } from "@tanstack/react-router";
import { z } from "zod";
import { ProductPage } from "@/components/ProductPage";
import { ProductNotFound, RouteError } from "@/components/route-states";
import { normalizeEan } from "@/lib/ean";
import { isLang, t } from "@/lib/i18n";
import { scanQueryOptions } from "@/lib/scan";
import { parseGoal } from "@/lib/scoring";
import { localizedHead, originQueryOptions } from "@/lib/seo";
import { breadcrumbs, productData } from "@/lib/structured-data";

export const Route = createFileRoute("/$lang/product/$ean")({
  validateSearch: z.object({ goal: z.string().optional() }),
  loaderDeps: ({ search }) => ({ goal: search.goal }),
  loader: async ({ params, deps, context }) => {
    const lang = isLang(params.lang) ? params.lang : "en";
    const ean = normalizeEan(params.ean);
    if (!ean) throw notFound();
    const [scan, origin] = await Promise.all([
      context.queryClient.ensureQueryData(scanQueryOptions(ean, lang, parseGoal(deps.goal))),
      context.queryClient.ensureQueryData(originQueryOptions),
    ]);
    if (!scan) throw notFound();
    const { name, brand, image } = scan.product;
    return { origin, ean, name, brand, image, score: scan.score };
  },
  head: ({ params, loaderData }) => {
    const lang = isLang(params.lang) ? params.lang : "en";
    if (!loaderData) {
      return { meta: [{ title: "Scan & Score" }, { name: "robots", content: "noindex" }] };
    }
    const product = [loaderData.brand, loaderData.name].filter(Boolean).join(" ");
    return localizedHead({
      lang,
      path: `/product/${params.ean}`,
      title: `${product} – ${t(lang, "score")} ${loaderData.score}/100 | Scan & Score`,
      description: `${product}: ${loaderData.score}/100. ${t(lang, "seo_product_desc")}`,
      origin: loaderData.origin,
      image: loaderData.image,
      jsonLd: [
        productData(lang, loaderData),
        breadcrumbs(lang, [{ name: product, path: `/product/${loaderData.ean}` }]),
      ],
    });
  },
  component: ProductPage,
  errorComponent: RouteError,
  notFoundComponent: ProductNotFound,
});

