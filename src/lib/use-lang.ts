import { useParams } from "@tanstack/react-router";
import { isLang, type Lang } from "./i18n";

/** Language from the URL prefix (/pl, /no, /de, /en). */
export function useLang(): Lang {
  const params = useParams({ strict: false });
  return isLang(params.lang) ? params.lang : "en";
}
