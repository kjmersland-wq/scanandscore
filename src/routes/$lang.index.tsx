import { createFileRoute } from "@tanstack/react-router";
import { Home } from "@/components/HomePage";
import { RouteError } from "@/components/route-states";
import { isLang, t } from "@/lib/i18n";
import { localizedHead, originQueryOptions } from "@/lib/seo";
import { siteGraph } from "@/lib/structured-data";

export const Route = createFileRoute("/$lang/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(originQueryOptions),
  head: ({ params, loaderData }) => {
    const lang = isLang(params.lang) ? params.lang : "en";
    return localizedHead({
      lang,
      path: "",
      title: t(lang, "meta_title"),
      description: t(lang, "meta_description"),
      origin: loaderData,
      jsonLd: [siteGraph(lang)],
    });
  },
  component: Home,
  errorComponent: RouteError,
  notFoundComponent: () => null,
});

