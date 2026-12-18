import { getSiteSettings } from "@/features/site/queries";
import type { Metadata } from "next";
import { EncyclopediaArticle } from "@/features/topics/components/EncyclopediaArticle";
import { getEncyclopediaEntries } from "@/features/entries/queries";
import { getEncyclopediaEntry } from "@/features/entries/topic-queries";
import type { EntryAuthor } from "@/features/entries/types";
import { redirectOrNotFound } from "@/features/redirects/queries";
import { countriesOf } from "@/features/geography/model";
import { getAtlas } from "@/features/geography/queries";
import { localeFrom } from "@/lib/i18n/request";
import { articleMetaOf } from "@/features/entries/article-meta";
import { clampText, DESCRIPTION_MAX, pageMetadata, pageTitle } from "@/features/seo/metadata";
import {
  articleNode,
  breadcrumbNode,
  faqNode,
  graph,
  pageUrl,
  webPageNode,
} from "@/features/seo/jsonld";
import { wordCount } from "@/lib/text/html";
import { JsonLd } from "@/components/JsonLd";
import { routes } from "@/config/routes";

// true, so an entry published in the admin shows up immediately, without a new build.
export const dynamicParams = true;

export async function generateStaticParams() {
  const entries = await getEncyclopediaEntries();
  return entries.map((item) => ({ slug: item.slug }));
}

/** An author profile as structured data names it. */
const authorInfo = (author: EntryAuthor) => ({
  name: author.name,
  slug: author.slug,
  description: author.bio,
  image: author.photo,
});

/** Default meta description: the summary, else the summary bullets, cut to what search engines show. */
const seoDescription = (item: { summary: string; summaryPoints: string[] }) =>
  clampText(item.summary || item.summaryPoints.join(" "), DESCRIPTION_MAX);

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/entries/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const locale = await localeFrom(params);
  const item = await getEncyclopediaEntry(slug, locale);
  if (!item) return {};
  // The writer's SEO fields win; otherwise defaults derived from the article.
  return pageMetadata({
    locale,
    path: routes.entry(item.slug),
    title: pageTitle(item.seo.title ?? item.title),
    description: item.seo.description ?? seoDescription(item),
    authoredDescription: Boolean(item.seo.description),
    // Without a translation the page shows the original — the canonical URL is the original's.
    contentLocale: item.locale,
    languages: item.languages,
    image: item.seo.image,
    ownImage: !item.seo.image,
    noindex: item.seo.noindex,
    type: "article",
    markdown: true,
    keywords: item.seo.keywords,
    article: {
      ...(await articleMetaOf(item)),
      authors: item.author ? [item.author] : undefined,
      tags: item.seo.keywords,
    },
  });
}

export default async function EntryPage({ params }: PageProps<"/[locale]/entries/[slug]">) {
  const { slug } = await params;
  const locale = await localeFrom(params);
  const [item, atlas] = await Promise.all([getEncyclopediaEntry(slug, locale), getAtlas(locale)]);
  const site = await getSiteSettings();
  // Unknown URL: redirect (changed slug), otherwise 404.
  if (!item) return redirectOrNotFound(routes.entry(slug), locale);

  const region = item.region ? atlas.regionBySlug.get(item.region) : undefined;
  // Canonical URL: the language the text is in (an untranslated original points to it).
  const url = pageUrl(routes.entry(item.slug), item.locale);
  const meta = await articleMetaOf(item);
  const words = wordCount([item.html, ...item.chapters.map((chapter) => chapter.html)].join(" "));

  return (
    <>
      <EncyclopediaArticle item={item} atlas={atlas} share />

      <JsonLd
        data={graph(
          webPageNode({
            url,
            name: item.seo.title ?? item.title,
            description: item.seo.description ?? seoDescription(item),
            locale: item.locale,
            image: item.seo.image ?? item.hero,
            modified: meta.modified,
            about: `${url}#article`,
            // GEO: the answer-first summary and key points are what an assistant should read out.
            speakable: ["#in-short", "#key-points"],
            breadcrumb: breadcrumbNode(
              site,
              [
                ...(region ? [{ name: region.name, path: routes.region(region.slug) }] : []),
                { name: item.title, path: routes.entry(item.slug) },
              ],
              locale,
            ),
          }),
          articleNode({
            kind: "entry",
            url,
            headline: item.seo.title ?? item.title,
            description: item.seo.description ?? seoDescription(item),
            // GEO: a self-contained answer engines can quote, else the summary bullets.
            abstract:
              item.seo.geoSummary ??
              (item.summaryPoints.length ? item.summaryPoints.join(" ") : undefined),
            images: [
              item.seo.image,
              item.hero,
              ...(item.seo.image || item.hero ? [] : [site.ogImage]),
            ],
            published: meta.published,
            modified: meta.modified,
            locale: item.locale,
            author: item.authorProfile
              ? authorInfo(item.authorProfile)
              : item.author
                ? { name: item.author, slug: item.authorSlug }
                : null,
            coauthors: item.coauthors.map(authorInfo),
            section: meta.section,
            keywords: item.seo.keywords,
            wordCount: words,
            about: countriesOf(atlas, item.countries),
            location: region ?? null,
            citations: item.tiles.flatMap((tile) =>
              tile.resources.map((resource) => ({
                title: resource.title,
                url: resource.url,
                source: resource.source,
              })),
            ),
            parts: item.chapters.map((chapter, index) => ({
              name: chapter.title,
              url: `${url}#topic-${index + 1}`,
              audio: chapter.audio,
            })),
          }),
          faqNode(url, item.faq),
        )}
      />
    </>
  );
}
