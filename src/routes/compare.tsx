import { createFileRoute } from "@tanstack/react-router";
import { ComparePage } from "@/components/ComparePage";
import { RouteError } from "@/components/route-states";
import { isLang, t } from "@/lib/i18n";
import { localizedHead, originQueryOptions } from "@/lib/seo";

export const Route = createFileRoute("/compare")({
  loader: ({ context }) => context.queryClient.ensureQueryData(originQueryOptions),
  head: ({ loaderData }) => {
    const lang = "en";
    return localizedHead({
      lang,
      path: "/compare",
      title: `${t(lang, "compare_title")} | Scan & Score`,
      description: t(lang, "compare_intro"),
      origin: loaderData,
    });
  },
  component: ComparePage,
  errorComponent: RouteError,
  notFoundComponent: () => null,
});

