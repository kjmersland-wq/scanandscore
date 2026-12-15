import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ProductPage } from "@/components/ProductPage";
import { ProductNotFound, RouteError } from "@/components/route-states";
import { isLang } from "@/lib/i18n";
import { loadProductRoute, productHead } from "@/lib/product-route";

export const Route = createFileRoute("/$lang/product/$ean")({
  validateSearch: z.object({ goal: z.string().optional() }),
  loaderDeps: ({ search }) => ({ goal: search.goal }),
  loader: (args) => loadProductRoute(args, isLang(args.params.lang) ? args.params.lang : "en"),
  head: ({ params, loaderData }) =>
    productHead(isLang(params.lang) ? params.lang : "en", loaderData),
  component: ProductPage,
  errorComponent: RouteError,
  notFoundComponent: ProductNotFound,
});
