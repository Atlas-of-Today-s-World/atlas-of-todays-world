import "server-only";
import { unstable_cache } from "next/cache";
import { PUBLIC_REVALIDATE_SECONDS, tags } from "@/lib/cache/tags";
import { must, rowsOf } from "@/lib/db/result";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * Explainers for the public /explainers pages — cached under `explainers`,
 * refreshed by every save in the admin. Only `published` and `planned` rows
 * reach anon (RLS); a planned one is only a question on the list.
 */

/**
 * The table isn't there yet: a database one migration behind the app (the CI
 * build reads atlas-dev, which gets 20261208000100 only once it is merged).
 * Then there are simply no explainers; every other error still throws.
 */
const tableMissing = (error: { code?: string } | null) =>
  error?.code === "PGRST205" || error?.code === "42P01";

/** Columns of an explainer on the list (anon has no grant on the others). */
const CARD_COLUMNS =
  "slug, question, summary, kind, region_slug, country_iso3, status, published_at, updated_at";

/** The visual an explainer shows (Maps & charts, custom code only). */
const VISUAL_COLUMNS = "id, kind, title, caption, source_label, source_url, height, updated_at";

/** Every published explainer and every planned question, newest first. */
export const getPublicExplainers = unstable_cache(
  async () => {
    const result = await createPublicClient()
      .from("explainers")
      .select(CARD_COLUMNS)
      .in("status", ["published", "planned"])
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("question");
    return tableMissing(result.error) ? [] : rowsOf(result, "explainers");
  },
  ["explainers-public"],
  { tags: [tags.explainers], revalidate: PUBLIC_REVALIDATE_SECONDS },
);

/** Only the published ones (sitemap, static params). */
export async function getPublishedExplainers() {
  return (await getPublicExplainers()).filter((item) => item.status === "published");
}

/**
 * One published explainer with its visual; null when there is none by that
 * slug (or it isn't published). A visual that is gone, not custom code or not
 * public leaves the explainer without one.
 */
export const getExplainer = unstable_cache(
  async (slug: string) => {
    const supabase = createPublicClient();
    const result = await supabase
      .from("explainers")
      .select(
        `id, short_answer, key_facts, body_html, sources, method_note, reading_minutes, visual_id, ${CARD_COLUMNS}`,
      )
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle();
    if (tableMissing(result.error)) return null;
    const row = must(result, "explainers");
    if (!row) return null;
    const visual = row.visual_id
      ? must(
          await supabase
            .from("visuals")
            .select(VISUAL_COLUMNS)
            .eq("id", row.visual_id)
            .maybeSingle(),
          "explainers",
        )
      : null;
    return { ...row, visual: visual?.kind === "html" ? visual : null };
  },
  ["explainers-one"],
  { tags: [tags.explainers], revalidate: PUBLIC_REVALIDATE_SECONDS },
);
