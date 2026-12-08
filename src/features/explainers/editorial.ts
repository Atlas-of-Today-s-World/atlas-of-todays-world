import "server-only";
import { can } from "@/features/auth/access";
import type { Action, Permissions } from "@/config/sections";
import { must, rowsOf } from "@/lib/db/result";
import { createServerClient } from "@/lib/supabase/server";

/**
 * Explainers — admin reads (layer: features/<domain>/editorial.ts, ARCHITEKTURA
 * 4.1), under the user's session, no cache. Section `news`, as the entries.
 */

/** May the user do `action` with explainers? The rule of the RLS policies. */
export const explainerRight = (permissions: Permissions, action: Action) =>
  can(permissions, "news", action);

/** Every explainer, newest change first. */
export async function listExplainers() {
  const supabase = await createServerClient();
  return rowsOf(
    await supabase
      .from("explainers")
      .select("id, slug, question, kind, region_slug, status, published_at, updated_at")
      .order("updated_at", { ascending: false }),
    "explainers",
  );
}

export async function getExplainerById(id: string) {
  const supabase = await createServerClient();
  return must(
    await supabase
      .from("explainers")
      .select(
        "id, slug, question, short_answer, summary, key_facts, body_html, sources, method_note, kind, region_slug, country_iso3, visual_id, reading_minutes, status, published_at",
      )
      .eq("id", id)
      .maybeSingle(),
    "explainers",
  );
}

export type ExplainerRow = NonNullable<Awaited<ReturnType<typeof getExplainerById>>>;

/** What the form's selects offer: regions, countries and the custom-code visuals. */
export async function getExplainerChoices() {
  const supabase = await createServerClient();
  const [regions, countries, visuals] = await Promise.all([
    supabase.from("regions").select("slug, name").order("name"),
    supabase.from("countries").select("iso3, name").order("name"),
    supabase.from("visuals").select("id, title").eq("kind", "html").order("title"),
  ]);
  return {
    regions: rowsOf(regions, "explainers"),
    countries: rowsOf(countries, "explainers"),
    visuals: rowsOf(visuals, "explainers"),
  };
}

export type ExplainerChoices = Awaited<ReturnType<typeof getExplainerChoices>>;
