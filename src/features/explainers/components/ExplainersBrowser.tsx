"use client";

import { ArrowRight, PenLine } from "lucide-react";
import { FilterHeader } from "@/components/atlas/FilterHeader";
import { kickerVariants } from "@/components/atlas/kicker";
import { EmptyNote } from "@/components/atlas/Note";
import { activeFilter, useUrlParams } from "@/components/atlas/url-filters";
import Link from "@/components/i18n/Link";
import { useMessages } from "@/components/i18n/LocaleProvider";
import { fold, queryWords } from "@/features/topics/text-search";
import { routes, VOLUNTEER_ID } from "@/config/routes";
import { isExplainerKind, type ExplainerKind } from "../model";

interface ExplainerCardData {
  slug: string;
  question: string;
  summary: string;
  kind: string;
  /** Region slug (the filter) and name (the card's kicker). */
  region: string | null;
  regionName: string | null;
  planned: boolean;
}

const FILTERS = ["region", "kind"] as const;
type Filter = (typeof FILTERS)[number];

/** Does the card hold every word of the query (question, summary or region; case and accents ignored)? */
const matches = (card: ExplainerCardData, words: string[]) => {
  const haystack = fold(`${card.question} ${card.summary} ${card.regionName ?? ""}`);
  return words.every((word) => haystack.includes(word));
};

/**
 * The explainers list: the newest explainer in the news as a large card,
 * the others as cards, then the questions still looking for an author. One
 * filter (region or kind) and a search in the questions, both in the URL
 * (url-filters.ts): the static page lists everything, the browser narrows it.
 */
export function ExplainersBrowser({ items }: { items: ExplainerCardData[] }) {
  const t = useMessages().explainersPage;
  const params = useUrlParams();
  const filter = activeFilter(params, FILTERS);
  const query = params.get("q") ?? "";
  const words = queryWords(query);

  const kindLabel = (kind: string) => (isExplainerKind(kind) ? t.kinds[kind] : "");
  const shown = items.filter(
    (item) =>
      (!filter ||
        (filter.kind === "region" ? item.region === filter.key : item.kind === filter.key)) &&
      (!words.length || matches(item, words)),
  );
  const published = shown.filter((item) => !item.planned);
  const planned = shown.filter((item) => item.planned);
  // The lead card: the newest explainer in the news (the list comes newest first).
  const lead = published.find((item) => item.kind === "news") ?? published[0];
  const rest = published.filter((item) => item !== lead);

  const regions = new Map<string, string>();
  for (const item of items) {
    if (item.region && item.regionName) regions.set(item.region, item.regionName);
  }
  const options: Record<Filter, [string, string][]> = {
    region: [...regions].sort(([, a], [, b]) => a.localeCompare(b)),
    kind: (["news", "lasting"] as ExplainerKind[]).map((kind) => [kind, t.kinds[kind]]),
  };

  return (
    <div className="pl-clear-globe-7xl mx-auto max-w-7xl px-4 pt-12 pb-6 sm:pt-16 sm:pr-8">
      <FilterHeader
        id="explainers"
        title={t.title}
        intro={t.intro}
        query={query}
        filter={filter}
        selects={[
          {
            kind: "region",
            label: t.filterRegion,
            allLabel: t.allRegions,
            options: options.region,
          },
          { kind: "kind", label: t.filterKind, allLabel: t.allKinds, options: options.kind },
        ]}
        texts={{
          legend: t.filters,
          search: t.search,
          searchPlaceholder: t.searchPlaceholder,
          clear: t.clearFilter,
          hint: t.filterHint,
        }}
      />

      {!published.length && !planned.length ? (
        <EmptyNote tone="muted" className="mt-8">
          {filter || words.length ? t.noResults : t.empty}
        </EmptyNote>
      ) : null}

      {lead ? (
        <Link
          href={routes.explainer(lead.slug)}
          className="group relative isolate mt-10 block overflow-hidden rounded-3xl bg-[var(--color-space)] p-7 text-white transition hover:shadow-xl focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 focus-visible:outline-none sm:p-10"
        >
          {/* Faint rings of a globe behind the text, as on the careers page. */}
          <span
            aria-hidden
            className="absolute -top-24 -right-24 -z-10 size-80 rounded-full border border-white/10 shadow-[0_0_0_40px_rgba(255,255,255,0.03),0_0_0_80px_rgba(255,255,255,0.02)]"
          />
          <span className="inline-flex items-center gap-2 text-[12px] font-semibold tracking-[0.14em] text-white/70 uppercase">
            {lead.kind === "news" ? (
              <span className="rounded-full bg-[var(--color-patron)] px-2.5 py-0.5 text-[10.5px] tracking-[0.12em] text-white">
                {t.featured}
              </span>
            ) : null}
            {lead.regionName}
          </span>
          <span className="font-display mt-3 block max-w-3xl text-[28px] leading-tight font-bold text-balance sm:text-[38px]">
            {lead.question}
          </span>
          {lead.summary ? (
            <span className="mt-3 block max-w-2xl text-[15px] leading-relaxed text-white/80">
              {lead.summary}
            </span>
          ) : null}
          <span className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-semibold">
            {t.read}
            <ArrowRight aria-hidden className="size-4 transition group-hover:translate-x-0.5" />
          </span>
        </Link>
      ) : null}

      {rest.length ? (
        <section aria-labelledby="explainers-latest" className="mt-12">
          <h2 id="explainers-latest" className="font-display text-[22px] font-bold">
            {t.latest}
          </h2>
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((item) => (
              <li key={item.slug}>
                <Link
                  href={routes.explainer(item.slug)}
                  className="group flex h-full flex-col rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:outline-none"
                >
                  <span className={kickerVariants()}>
                    {[item.regionName, kindLabel(item.kind)].filter(Boolean).join(" · ")}
                  </span>
                  <span className="font-display mt-2 text-[19px] leading-snug font-bold text-[var(--color-ink)] group-hover:text-[var(--color-accent)]">
                    {item.question}
                  </span>
                  {item.summary ? (
                    <span className="mt-2 text-[14px] leading-relaxed text-[var(--color-ink-soft)]">
                      {item.summary}
                    </span>
                  ) : null}
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-[13.5px] font-semibold text-[var(--color-accent)]">
                    {t.read}
                    <ArrowRight
                      aria-hidden
                      className="size-4 transition group-hover:translate-x-0.5"
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {planned.length ? (
        <section aria-labelledby="explainers-seeking" className="mt-14">
          <h2 id="explainers-seeking" className="font-display text-[22px] font-bold">
            {t.seekingTitle}
          </h2>
          <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-[var(--color-ink-soft)]">
            {t.seekingLead}
          </p>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {planned.map((item) => (
              <li
                key={item.slug}
                className="flex h-full flex-col rounded-2xl border border-dashed border-[var(--color-line)] bg-[var(--color-surface-muted)] p-5"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-ink-soft)] ring-1 ring-black/5">
                    {t.seekingBadge}
                  </span>
                  <span className={kickerVariants()}>
                    {[item.regionName, kindLabel(item.kind)].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="font-display mt-3 text-[17px] leading-snug font-bold text-[var(--color-ink-soft)]">
                  {item.question}
                </span>
              </li>
            ))}
          </ul>
          <Link
            href={`${routes.membership}#${VOLUNTEER_ID}`}
            className="mt-6 inline-flex min-h-(--touch-min) items-center gap-2 rounded-full bg-[var(--color-ink)] px-5 text-[14px] font-medium text-white transition hover:bg-[var(--color-accent)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <PenLine aria-hidden className="size-4" />
            {t.seekingCta}
          </Link>
        </section>
      ) : null}
    </div>
  );
}
