// The welcome mail for a new Pro subscriber, in the language they bought in.
import { t, type Lang } from "./i18n";
import { languagePath } from "./paths";
import { BRAND_ORIGIN } from "./seo";

const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function proWelcomeEmail(lang: Lang, key: string) {
  // The key sits after "#", which browsers never send to a server or its logs.
  const link = `${BRAND_ORIGIN}${languagePath(lang)}#license=${encodeURIComponent(key)}`;
  const intro = t(lang, "mail_intro");
  const activate = t(lang, "mail_activate");
  const other = t(lang, "mail_other_device");
  const help = t(lang, "mail_help");
  return {
    subject: t(lang, "mail_subject"),
    text: [intro, `${activate}:\n${link}`, `${other}\n${key}`, help].join("\n\n"),
    html: [
      `<p>${escape(intro)}</p>`,
      `<p><a href="${escape(link)}">${escape(activate)}</a></p>`,
      `<p>${escape(other)}<br><code>${escape(key)}</code></p>`,
      `<p>${escape(help)}</p>`,
    ].join(""),
  };
}
