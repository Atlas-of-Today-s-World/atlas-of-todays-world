import "server-only";
import type { Metadata } from "next";
import { CookieSettings } from "@/components/CookieNotice";
import { localeFrom } from "@/lib/i18n/request";
import { pageMetadata } from "@/features/seo/metadata";
import { SITE_PAGE_PATH, type SitePageSlug } from "../pages";
import { getSitePage } from "../queries";
import { SitePageView } from "./SitePageView";

type Params = Promise<{ locale: string }>;

/** Metadata of a site page from its row (title, description), or the built-in text. */
export async function sitePageMetadata(slug: SitePageSlug, params: Params): Promise<Metadata> {
  const page = await getSitePage(slug);
  return pageMetadata({
    locale: await localeFrom(params),
    path: SITE_PAGE_PATH[slug],
    title: page.title,
    description: page.description,
  });
}

/** A whole site page without parts in code (Privacy, Terms, Accessibility). */
export async function SitePage({ slug, params }: { slug: SitePageSlug; params: Params }) {
  const locale = await localeFrom(params);
  const page = await getSitePage(slug);
  if (slug !== "privacy") return <SitePageView page={page} locale={locale} />;

  // Older published policies and the seeded fallback describe the pre-consent setup.
  const body_html = page.body_html.replace(
    "<li>We do not use advertising or tracking cookies, and we do not build profiles of readers.</li>",
    "",
  );
  return (
    <SitePageView page={{ ...page, body_html }} locale={locale}>
      <CookieSettings />
    </SitePageView>
  );
}
