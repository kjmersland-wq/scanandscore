import { createFileRoute, notFound, Outlet, redirect } from "@tanstack/react-router";
import { SiteLayout } from "@/components/SiteLayout";
import { isLang } from "@/lib/i18n";

export const Route = createFileRoute("/$lang")({
  beforeLoad: ({ params, location }) => {
    if (!isLang(params.lang)) throw notFound();
    if (params.lang === "en") {
      throw redirect({ href: (location.pathname.replace(/^\/en(?=\/|$)/, "") || "/") + location.searchStr, statusCode: 301 });
    }
  },
  component: LangLayout,
});

function LangLayout() {
  return <SiteLayout><Outlet /></SiteLayout>;
}
