import type { Metadata } from "next";
import { ArrowRight, Lightbulb, Mail } from "lucide-react";
import { ARTICLE_BODY, ArticleEnd, ArticleHero, heroWash } from "@/components/atlas/ArticleHero";
import { kickerVariants } from "@/components/atlas/kicker";
import { SafeHtml } from "@/components/atlas/SafeHtml";
import { SourceLink } from "@/components/atlas/ui";
import Link from "@/components/i18n/Link";
import { JsonLd } from "@/components/JsonLd";
import RegionFocus from "@/components/map/RegionFocus";
import { HtmlFrame } from "@/components/visuals/HtmlFrame";
import {
  citeHtml,
  citesSources,
  parseKeyFacts,
  parseSources,
  sourceAnchor,
  splitCitations,
  stripCitations,
} from "@/features/explainers/model";
import { getExplainer, getPublishedExplainers } from "@/features/explainers/queries";
import { getFlags } from "@/features/flags/queries";
import { countriesOf } from "@/features/geography/model";
import { getAtlas } from "@/features/geography/queries";
import { redirectOrNotFound } from "@/features/redirects/queries";
import { articleNode, breadcrumbNode, graph, pageUrl, webPageNode } from "@/features/seo/jsonld";
import { clampText, DESCRIPTION_MAX, pageMetadata, pageTitle } from "@/features/seo/metadata";
import { getSiteSettings } from "@/features/site/queries";
import { formatLongDate } from "@/lib/format";
import { format } from "@/lib/i18n/messages";
import { getMessagesFor, localeFrom } from "@/lib/i18n/request";
import { wordCount } from "@/lib/text/html";
import { routes } from "@/config/routes";

// true, so an explainer published in the admin shows up immediately, without a new build.
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await getPublishedExplainers()).map((item) => ({ slug: item.slug }));
}

/** Meta description: the card summary, else the short answer, cut to what search engines show. */
const seoDescription = (item: { summary: string; short_answer: string }) =>
  clampText(item.summary || stripCitations(item.short_answer), DESCRIPTION_MAX);

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/explainers/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const locale = await localeFrom(params);
  const item = await getExplainer(slug);
  if (!item) return {};
  return pageMetadata({
    locale,
    path: routes.explainer(slug),
    title: pageTitle(item.question),
    description: seoDescription(item),
    // The picture is the explainer's own map (opengraph-image.tsx), not the site's default.
    ownImage: true,
    type: "article",
    article: {
      published: item.published_at ?? undefined,
      modified: item.updated_at,
      section: (await getMessagesFor(locale)).explainersPage.title,
    },
  });
}

/** Anchors of the answer-first parts (GEO: what a voice assistant may read out). */
const SHORT_ANSWER_ID = "in-short";
const KEY_FACTS_ID = "key-facts";

/**
 * One explainer, full width over the globe like an entry: the question as the
 * title, the short answer first, the map large under it, the key facts, the
 * rest of the text, sources, and then the way on — the country profile and
 * the region portrait ("Want the full picture?") and the newsletter. The
 * globe window turns to the country. Unknown or unpublished → 404 (or the
 * redirect an editor set for it).
 */
export default async function ExplainerPage({ params }: PageProps<"/[locale]/explainers/[slug]">) {
  const { slug } = await params;
  const locale = await localeFrom(params);
  const [item, atlas, messages, site, flags] = await Promise.all([
    getExplainer(slug),
    getAtlas(locale),
    getMessagesFor(locale),
    getSiteSettings(),
    getFlags(),
  ]);
  if (!item) return redirectOrNotFound(routes.explainer(slug), locale);
  const t = messages.explainersPage;

  const region = item.region_slug ? atlas.regionBySlug.get(item.region_slug) : undefined;
  const country = item.country_iso3 ? atlas.countryByIso3.get(item.country_iso3) : undefined;
  const { facts, notes } = parseKeyFacts(item.key_facts);
  const sources = parseSources(item.sources);
  const titles = sources.map((source) => source.label);
  // Numbered sources, with anchors, once the text cites them as `[n]`.
  const cited = [item.short_answer, item.key_facts, item.body_html].some((text) =>
    citesSources(text, sources.length),
  );
  const cite = (text: string) => <Cited text={text} titles={titles} />;
  const url = pageUrl(routes.explainer(item.slug), locale);
  const kind = item.kind === "news" || item.kind === "lasting" ? t.kinds[item.kind] : null;
  const words = wordCount(
    stripCitations(
      [item.short_answer, ...facts.map((fact) => fact.text), item.body_html].join(" "),
    ),
  );

  return (
    <>
      {/* The corner window turns to the country (else the region); no zoom. */}
      <RegionFocus region={region} zoom={null} activeIso3={country?.iso3 ?? null} />

      <article lang={locale}>
        <ArticleHero
          alt={item.question}
          wash={heroWash(region?.fill)}
          crumbLabel={messages.article.breadcrumb}
          crumbs={[
            { label: messages.article.breadcrumbAtlas, href: "/" },
            {
              label: t.title,
              href: routes.explainers,
              pill: true,
              icon: <Lightbulb aria-hidden className="size-3.5" />,
            },
            ...(region ? [{ label: region.name }] : []),
          ]}
          share={item.question}
          title={item.question}
        >
          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] text-white/75">
            {kind ? (
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-semibold text-white">
                {kind}
              </span>
            ) : null}
            {country ? (
              <Link
                href={routes.country(country.slug)}
                className="font-medium text-white hover:underline"
              >
                {country.name}
              </Link>
            ) : null}
            {region ? (
              <Link
                href={routes.region(region.slug)}
                className="font-medium text-white hover:underline"
              >
                {region.name}
              </Link>
            ) : null}
            {item.reading_minutes ? (
              <span>{format(t.minRead, { minutes: String(item.reading_minutes) })}</span>
            ) : null}
            <span>{format(t.updated, { date: formatLongDate(item.updated_at, locale) })}</span>
            <span>{t.byline}</span>
          </p>
        </ArticleHero>

        <div className={ARTICLE_BODY}>
          {item.short_answer ? (
            <section id={SHORT_ANSWER_ID} aria-label={t.shortAnswer} className="max-w-3xl">
              <p className={kickerVariants()}>{t.shortAnswer}</p>
              <p className="mt-2 text-[17px] leading-relaxed text-[var(--color-ink)] sm:text-[19px]">
                {cite(item.short_answer)}
              </p>
            </section>
          ) : null}

          {item.visual ? (
            <figure className="mt-10">
              <figcaption className="mb-3">
                <span className={kickerVariants({ tone: "pill" })}>{t.mapLabel}</span>
                <span className="font-display mt-3 block text-[22px] leading-snug font-bold sm:text-[26px]">
                  {item.visual.title}
                </span>
                {item.visual.caption ? (
                  <span className="mt-1 block max-w-3xl text-[14px] leading-relaxed text-[var(--color-ink-soft)]">
                    {item.visual.caption}
                  </span>
                ) : null}
              </figcaption>
              <HtmlFrame
                id={item.visual.id}
                title={item.visual.title}
                height={item.visual.height ?? undefined}
                version={item.visual.updated_at}
                className="rounded-2xl shadow-[0_10px_40px_rgba(7,11,22,0.18)] ring-1 ring-black/5"
              />
              {item.visual.source_label ? (
                <p className="mt-2 text-[12px] text-[var(--color-ink-muted)]">
                  {format(t.source, { source: "" })}
                  {item.visual.source_url ? (
                    <a
                      href={item.visual.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--color-link)] hover:underline"
                    >
                      {item.visual.source_label}
                    </a>
                  ) : (
                    item.visual.source_label
                  )}
                </p>
              ) : null}
            </figure>
          ) : null}

          {facts.length || notes.length ? (
            <section id={KEY_FACTS_ID} aria-labelledby="key-facts-title" className="mt-12">
              <h2 id="key-facts-title" className="font-display text-[24px] font-bold">
                {t.keyFacts}
              </h2>
              {facts.length ? (
                <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {facts.map((fact) => (
                    <div
                      key={`${fact.figure}-${fact.text}`}
                      className="flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5"
                    >
                      <dt className="order-2 mt-2 text-[13.5px] leading-snug text-[var(--color-ink-soft)]">
                        {cite(fact.text)}
                      </dt>
                      <dd className="font-display order-1 text-[26px] leading-tight font-bold text-[var(--color-ink)]">
                        {fact.figure}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {notes.map((note) => (
                <p
                  key={note}
                  className="mt-4 max-w-3xl text-[14.5px] leading-relaxed text-[var(--color-ink-soft)]"
                >
                  {cite(note)}
                </p>
              ))}
            </section>
          ) : null}

          {item.body_html ? (
            <SafeHtml
              html={cited ? citeHtml(item.body_html, titles) : item.body_html}
              className="prose-atlas mt-12 max-w-3xl"
            />
          ) : null}

          {sources.length || item.method_note ? (
            <section
              aria-labelledby="sources-title"
              className="mt-12 max-w-3xl border-t border-[var(--color-line)] pt-6"
            >
              <h2 id="sources-title" className={kickerVariants()}>
                {t.sources}
              </h2>
              {sources.length && cited ? (
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] leading-relaxed text-[var(--color-ink-soft)] marker:text-[var(--color-ink-muted)]">
                  {sources.map((source, index) => (
                    <li
                      key={`${source.label}-${index}`}
                      id={sourceAnchor(index + 1)}
                      className="scroll-mt-24 rounded target:bg-[var(--color-link)]/10"
                    >
                      <SourceLink href={source.url}>{source.label}</SourceLink>
                    </li>
                  ))}
                </ol>
              ) : sources.length ? (
                <ul className="mt-2 flex flex-wrap gap-x-1 text-[13px] leading-relaxed text-[var(--color-ink-soft)]">
                  {sources.map((source, index) => (
                    <li key={`${source.label}-${index}`}>
                      <SourceLink href={source.url}>{source.label}</SourceLink>
                      {index < sources.length - 1 ? "," : ""}
                    </li>
                  ))}
                </ul>
              ) : null}
              {item.method_note ? (
                <p className="mt-3 text-[12.5px] text-[var(--color-ink-muted)] italic">
                  {item.method_note}
                </p>
              ) : null}
            </section>
          ) : null}

          {item.visual ? (
            <aside className="mt-8 max-w-3xl rounded-2xl bg-[var(--color-accent-soft)] p-5 sm:p-6">
              <p className="font-semibold text-[var(--color-ink)]">{t.partnerTitle}</p>
              <p className="mt-1 text-[14px] leading-relaxed text-[var(--color-ink-soft)]">
                {t.partnerText}
              </p>
            </aside>
          ) : null}

          {country || region ? (
            <section
              aria-labelledby="full-picture-title"
              className="relative isolate mt-14 overflow-hidden rounded-3xl bg-[var(--color-space)] p-7 text-white sm:p-10"
            >
              <span
                aria-hidden
                className="absolute -top-24 -right-24 -z-10 size-80 rounded-full border border-white/10 shadow-[0_0_0_40px_rgba(255,255,255,0.03),0_0_0_80px_rgba(255,255,255,0.02)]"
              />
              <h2
                id="full-picture-title"
                className="font-display text-[28px] leading-tight font-bold sm:text-[34px]"
              >
                {t.fullTitle}
              </h2>
              <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/80">
                {country
                  ? format(t.fullText, { place: country.name })
                  : format(t.fullTextRegion, { place: region?.name ?? "" })}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {country ? (
                  <Link
                    href={routes.country(country.slug)}
                    className="inline-flex min-h-(--touch-min) items-center gap-2 rounded-full bg-white px-5 text-[14px] font-semibold text-[var(--color-ink)] transition hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-space)] focus-visible:outline-none"
                  >
                    {format(t.countryLink, { name: country.name })}
                    <ArrowRight aria-hidden className="size-4" />
                  </Link>
                ) : null}
                {region ? (
                  <Link
                    href={routes.region(region.slug)}
                    className="inline-flex min-h-(--touch-min) items-center gap-2 rounded-full border border-white/30 px-5 text-[14px] font-semibold text-white transition hover:border-white hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                  >
                    {format(t.regionLink, { name: region.name })}
                    <ArrowRight aria-hidden className="size-4" />
                  </Link>
                ) : null}
              </div>
            </section>
          ) : null}

          {flags.newsletter ? (
            <section
              aria-labelledby="explainer-newsletter-title"
              className="mt-6 flex flex-col gap-5 rounded-3xl bg-[var(--color-surface-muted)] p-7 ring-1 ring-black/5 sm:flex-row sm:items-center sm:justify-between sm:p-10"
            >
              <div>
                <h2
                  id="explainer-newsletter-title"
                  className="font-display text-[22px] leading-snug font-bold sm:text-[26px]"
                >
                  {t.newsletterTitle}
                </h2>
                <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-[var(--color-ink-soft)]">
                  {t.newsletterText}
                </p>
              </div>
              <Link
                href={routes.newsletter}
                className="inline-flex min-h-(--touch-min) shrink-0 items-center gap-2 self-start rounded-full bg-[var(--color-ink)] px-5 text-[14px] font-medium text-white transition hover:bg-[var(--color-accent)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 focus-visible:outline-none sm:self-center"
              >
                <Mail aria-hidden className="size-4" />
                {t.newsletterCta}
              </Link>
            </section>
          ) : null}

          <ArticleEnd href={routes.explainers} label={t.allExplainers} share={item.question} />
        </div>
      </article>

      <JsonLd
        data={graph(
          webPageNode({
            url,
            name: item.question,
            description: seoDescription(item),
            locale,
            modified: item.updated_at,
            about: `${url}#article`,
            speakable: [`#${SHORT_ANSWER_ID}`, `#${KEY_FACTS_ID}`],
            breadcrumb: breadcrumbNode(
              site,
              [
                { name: t.title, path: routes.explainers },
                { name: item.question, path: routes.explainer(item.slug) },
              ],
              locale,
            ),
          }),
          articleNode({
            kind: "entry",
            url,
            headline: item.question,
            description: seoDescription(item),
            abstract: stripCitations(item.short_answer) || undefined,
            images: [`${routes.explainer(item.slug)}/opengraph-image`],
            published: item.published_at ?? undefined,
            modified: item.updated_at,
            locale,
            author: null,
            section: t.title,
            wordCount: words,
            about: country ? countriesOf(atlas, [country.iso3]) : undefined,
            location: region ?? null,
          }),
        )}
      />
    </>
  );
}

/** Plain text with its `[n]` citations as footnotes to the source list. */
function Cited({ text, titles }: { text: string; titles: readonly string[] }) {
  return splitCitations(text, titles.length).map((part, index) =>
    typeof part === "string" ? (
      part
    ) : (
      <sup key={index}>
        <a
          href={`#${sourceAnchor(part)}`}
          title={titles[part - 1]}
          className="text-[var(--color-link)] hover:underline"
        >
          [{part}]
        </a>
      </sup>
    ),
  );
}
