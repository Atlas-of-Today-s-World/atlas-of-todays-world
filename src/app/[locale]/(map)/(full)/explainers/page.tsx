import { JsonLd } from "@/components/JsonLd";
import { ExplainersBrowser } from "@/features/explainers/components/ExplainersBrowser";
import { getPublicExplainers } from "@/features/explainers/queries";
import { getAtlas } from "@/features/geography/queries";
import { collectionPageGraph } from "@/features/seo/jsonld";
import { staticPageMetadata } from "@/features/seo/metadata";
import { getSiteSettings } from "@/features/site/queries";
import { getMessagesFor, localeFrom } from "@/lib/i18n/request";
import { routes } from "@/config/routes";

export const generateMetadata = staticPageMetadata("explainersPage", routes.explainers);

/**
 * Explainers: questions in the news answered around one map, full width over
 * the globe like Entries. The published ones as cards (the newest in the news
 * first and large), then the planned questions still looking for an author.
 */
export default async function ExplainersPage({ params }: PageProps<"/[locale]/explainers">) {
  const locale = await localeFrom(params);
  const t = (await getMessagesFor(locale)).explainersPage;
  const [items, atlas, site] = await Promise.all([
    getPublicExplainers(),
    getAtlas(locale),
    getSiteSettings(),
  ]);
  const published = items.filter((item) => item.status === "published");

  return (
    <>
      <ExplainersBrowser
        items={items.map((item) => ({
          slug: item.slug,
          question: item.question,
          summary: item.summary,
          kind: item.kind,
          region: item.region_slug,
          regionName: item.region_slug
            ? (atlas.regionBySlug.get(item.region_slug)?.name ?? null)
            : null,
          planned: item.status !== "published",
        }))}
      />
      <JsonLd
        data={collectionPageGraph({
          path: routes.explainers,
          name: t.title,
          description: t.description,
          locale,
          site,
          items: published.map((item) => ({
            name: item.question,
            path: routes.explainer(item.slug),
          })),
        })}
      />
    </>
  );
}
