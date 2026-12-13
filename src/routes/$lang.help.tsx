import { createFileRoute } from "@tanstack/react-router";
import { HelpPage } from "@/components/HelpPage";
import { RouteError } from "@/components/route-states";
import { isLang, t } from "@/lib/i18n";
import { localizedHead, originQueryOptions } from "@/lib/seo";

export const Route = createFileRoute("/$lang/help")({
  loader: ({ context }) => context.queryClient.ensureQueryData(originQueryOptions),
  head: ({ params, loaderData }) => {
    const lang = isLang(params.lang) ? params.lang : "en";
    return localizedHead({
      lang,
      path: "/help",
      title: `${t(lang, "help_title")} | Scan & Score`,
      description: t(lang, "help_intro"),
      origin: loaderData,
    });
  },
  component: HelpPage,
  errorComponent: RouteError,
  notFoundComponent: () => null,
});
