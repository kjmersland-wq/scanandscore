import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ProductPage } from "@/components/ProductPage";
import { ProductNotFound, RouteError } from "@/components/route-states";
import { loadProductRoute, productHead } from "@/lib/product-route";

export const Route = createFileRoute("/product/$ean")({
  validateSearch: z.object({ goal: z.string().optional() }),
  loaderDeps: ({ search }) => ({ goal: search.goal }),
  loader: (args) => loadProductRoute(args, "en"),
  head: ({ loaderData }) => productHead("en", loaderData),
  component: ProductPage,
  errorComponent: RouteError,
  notFoundComponent: ProductNotFound,
});
