import "server-only";
import { getAtlas } from "@/features/geography/queries";
import { ogImage, quietGlobe, subjectGlobe } from "@/features/seo/og-image";
import { getVisualHtml } from "@/features/visuals/html-query";
import { getExplainer } from "./queries";
import { placeMap, shareMapFrom, shareSeatsFrom } from "./share-map";

/**
 * Share picture of an explainer: its question beside the seat chart or the
 * map of its infographic — what the infographic declares (share-map.ts) — or,
 * without either, its country (else region) on a flat map.
 * With no place at all, the globe as on other pages.
 */
export const explainerOgImage = ogImage<{ slug: string }>(async ({ slug, locale }, { og: t }) => {
  const [item, atlas] = await Promise.all([getExplainer(slug), getAtlas(locale)]);
  if (!item) return { kicker: t.explainer, title: t.site, globe: quietGlobe };
  const region = item.region_slug ? atlas.regionBySlug.get(item.region_slug) : undefined;
  const country = item.country_iso3 ? atlas.countryByIso3.get(item.country_iso3) : undefined;
  const accent = region?.fill;
  const html = item.visual ? await getVisualHtml(item.visual.id) : null;
  const subject = country
    ? [country]
    : (region?.countries ?? []).flatMap((iso3) => atlas.countryByIso3.get(iso3) ?? []);
  const seats = html ? shareSeatsFrom(html.html, { total: t.seats, majority: t.majority }) : null;
  const map = (html && shareMapFrom(html.html, accent)) ?? placeMap(subject, accent ?? "#7f97ff");
  return {
    kicker: region ? `${t.explainer} · ${region.name}` : t.explainer,
    title: item.question,
    accent,
    globe: region ? subjectGlobe(region.center, region.countries, region.fill) : quietGlobe,
    map: map ?? undefined,
    seats: seats ?? undefined,
  };
});
