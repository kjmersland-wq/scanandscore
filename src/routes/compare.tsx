import { createFileRoute } from "@tanstack/react-router";
import { ComparePage } from "@/components/ComparePage";
import { RouteError } from "@/components/route-states";
import { isLang, t } from "@/lib/i18n";
import { localizedHead, originQueryOptions } from "@/lib/seo";
import { breadcrumbs } from "@/lib/structured-data";

export const Route = createFileRoute("/compare")({
  loader: ({ context }) => context.queryClient.ensureQueryData(originQueryOptions),
  head: ({ loaderData }) => {
    const lang = "en";
    return localizedHead({
      lang,
      path: "/compare",
      title: t(lang, "seo_compare_title"),
      description: t(lang, "seo_compare_desc"),
      origin: loaderData,
      jsonLd: [breadcrumbs(lang, [{ name: t(lang, "compare_title"), path: "/compare" }])],
    });
  },
  component: ComparePage,
  errorComponent: RouteError,
  notFoundComponent: () => null,
});

