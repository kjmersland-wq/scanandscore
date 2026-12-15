import { createFileRoute } from "@tanstack/react-router";
import { HelpPage } from "@/components/HelpPage";
import { RouteError } from "@/components/route-states";
import { isLang, t } from "@/lib/i18n";
import { localizedHead, originQueryOptions } from "@/lib/seo";
import { breadcrumbs, faqPage } from "@/lib/structured-data";

export const Route = createFileRoute("/$lang/help")({
  loader: ({ context }) => context.queryClient.ensureQueryData(originQueryOptions),
  head: ({ params, loaderData }) => {
    const lang = isLang(params.lang) ? params.lang : "en";
    return localizedHead({
      lang,
      path: "/help",
      title: t(lang, "seo_help_title"),
      description: t(lang, "seo_help_desc"),
      origin: loaderData,
      jsonLd: [breadcrumbs(lang, [{ name: t(lang, "help_title"), path: "/help" }]), faqPage(lang)],
    });
  },
  component: HelpPage,
  errorComponent: RouteError,
  notFoundComponent: () => null,
});
