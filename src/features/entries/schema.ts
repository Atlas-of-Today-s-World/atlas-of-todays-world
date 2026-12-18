import { z } from "zod";
import { ARTICLE_KINDS, NEWS_CATEGORIES } from "@/lib/content-types";
import {
  blankToUndefined,
  checkbox,
  hexColor as hexColorValue,
  iso3,
  optionalHttpsUrl,
  optionalNumber,
  requiredText,
  slug,
  text,
  uuid,
} from "@/lib/validation/common";
import { COLLECTIONS } from "@/features/portraits/schema";
import {
  CHAPTER_OVERVIEW_MAX,
  COAUTHORS_MAX,
  GEO_SUMMARY_MAX,
  MAP_LAYERS,
  MAX_LINKS,
  MAX_TILES,
  PLANNED_STAGES,
  SEO_DESCRIPTION_MAX,
  SEO_TITLE_MAX,
  TILE_ICONS,
} from "./constants";

/** Tile background colour (DB `is_hex_color`), stored lowercase; empty = none. */
const hexColor = z.preprocess(blankToUndefined, hexColorValue.optional());

/**
 * Longest rich text the DB takes (`entries.body_html`, `entry_chapters.body_html`).
 * The actions check it again after sanitizing: sanitizeRichHtml adds
 * `rel="noopener noreferrer"` to links, so the stored HTML can outgrow what
 * the form sent.
 */
export const BODY_HTML_MAX = 400_000;
export const CHAPTER_HTML_MAX = 200_000;
export const BODY_TOO_LONG = "The text is too long.";
export const CHAPTER_TOO_LONG = "The chapter text is too long.";

/** Section label of a topic ("Chapters", "Learn more"); empty = the template's. */
const sectionLabel = text(40).default("");

/** Text with one item per line → list of non-empty lines (trim removes CR). */
const lines = (value: unknown) =>
  typeof value === "string"
    ? value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
    : value;

/** Summary bullets for entries and chapters: at most 5 of 300 characters (DB `short_items`). */
const summaryPoints = z.preprocess(
  lines,
  z.array(text(300)).max(6, "At most 6 bullet points, one per line."),
);

/** News/entry editor input — limits matching the `entries` table. */
export const EntryInput = z.object({
  id: z.preprocess(blankToUndefined, uuid.optional()),
  slug: slug(120),
  kind: z.enum(ARTICLE_KINDS).default("entry"),
  title: requiredText(200),
  summary: text(600),
  category: z.enum(NEWS_CATEGORIES as [string, ...string[]], {
    message: "Choose a category.",
  }),
  region_slug: z.preprocess(blankToUndefined, slug(120).optional()),
  special_slug: z.preprocess(blankToUndefined, slug(120).optional()),
  cover_url: optionalHttpsUrl,
  cover_credit: text(300),
  author_name: text(120),
  reading_minutes: optionalNumber(z.number().int().min(1).max(180)),
  body_html: z.string().max(BODY_HTML_MAX, BODY_TOO_LONG),
  countries: z.array(iso3).max(60, "At most 60 countries."),
  planned: checkbox,
  // What the planned topic's tile says (kept when the topic leaves `planned`).
  planned_stage: z.enum(PLANNED_STAGES).default("in_preparation"),
  // Encyclopedia entries only (P9); left empty for news.
  summary_points: summaryPoints.default([]),
  author_id: z.preprocess(blankToUndefined, uuid.optional()),
  coauthor_ids: z
    .array(uuid)
    .max(COAUTHORS_MAX, `At most ${COAUTHORS_MAX} co-authors.`)
    .default([]),
  // Topics only (the form marks it with `map_layers_shown`): globe layers it is counted on.
  map_layers: z.array(z.enum(MAP_LAYERS)).optional(),
  // Topics only: header colour without a photo.
  hero_background: hexColor,
});
export type EntryInput = z.infer<typeof EntryInput>;

/** Entry chapter — limits matching the `entry_chapters` table. */
export const ChapterInput = z.object({
  /** Kept so the chapter keeps its "created by / when" (empty for a new one). */
  id: z.preprocess(blankToUndefined, uuid.optional()),
  title: requiredText(200),
  /** Plain-text paragraphs (blank line between) in the Overview box. */
  overview: text(CHAPTER_OVERVIEW_MAX).default(""),
  summary_points: summaryPoints,
  body_html: z.string().max(CHAPTER_HTML_MAX, CHAPTER_TOO_LONG),
  illustration_url: optionalHttpsUrl,
  illustration_credit: text(300).default(""),
  // Chapter audio version (R4) — per chapter, so the file fits within 50 MB.
  audio_url: optionalHttpsUrl,
  tile_background: hexColor,
});
export type ChapterInput = z.infer<typeof ChapterInput>;

export const CHAPTER_FIELD_LABEL: Record<string, string> = {
  title: "title",
  overview: "overview",
  summary_points: "summary",
  body_html: "text",
  illustration_url: "illustration",
  illustration_credit: "illustration credit",
  audio_url: "audio",
  tile_background: "tile colour",
};

/**
 * The `updated_at` of the article the approver saw, exactly as the DB returned it
 * (microseconds included) — approve_entry refuses the article if it changed since.
 */
export const EntryVersion = z.iso.datetime({ offset: true });

export const SendBackInput = z.object({
  id: uuid,
  note: requiredText(2000),
});

/** Earliest and latest a publication can be scheduled (matches schedule_entry in the DB). */
const SCHEDULE_MIN_MINUTES = 5;
const SCHEDULE_MAX_DAYS = 365;

/**
 * Scheduled publication: time as ISO with offset (the browser converts local time
 * from the datetime-local field). The DB function also enforces the 5-minute-to-1-year window.
 */
export const ScheduleInput = z.object({
  id: uuid,
  publish_at: z.iso
    .datetime({ offset: true, message: "Enter a date and time." })
    .refine((value) => {
      const at = Date.parse(value);
      const now = Date.now();
      return (
        at >= now + SCHEDULE_MIN_MINUTES * 60_000 && at <= now + SCHEDULE_MAX_DAYS * 86_400_000
      );
    }, `The time must be at least ${SCHEDULE_MIN_MINUTES} minutes ahead and at most a year away.`),
});

/** One "Learn more" tile of a topic or a template — limits as `learn_more_tiles`. */
const TileItem = z.object({
  id: z.preprocess(blankToUndefined, uuid.optional()),
  slug: slug(60),
  label: requiredText(60),
  description: text(200).default(""),
  icon: z.enum(TILE_ICONS),
  image_url: optionalHttpsUrl,
  image_credit: text(300).default(""),
  background: hexColor,
});
export const TILE_FIELD_LABEL: Record<string, string> = {
  slug: "address",
  label: "label",
  description: "description",
  icon: "icon",
  image_url: "photo",
  image_credit: "photo credit",
  background: "colour",
};

/** All tiles of a topic or a template, saved at once; addresses (slugs) unique. */
export const TilesInput = z
  .array(TileItem)
  .max(MAX_TILES, `At most ${MAX_TILES} tiles.`)
  .refine(
    (tiles) => new Set(tiles.map((tile) => tile.slug)).size === tiles.length,
    "Two tiles have the same label — rename one of them.",
  );

/** Labels of a topic's two halves; empty = the default text. */
export const TopicLabelsInput = z.object({
  articles_label: sectionLabel,
  learn_more_label: sectionLabel,
});

/** A topic template's own fields (its tiles come as `TilesInput`). */
export const TemplateInput = z.object({
  id: z.preprocess(blankToUndefined, uuid.optional()),
  name: requiredText(80),
  description: text(300).default(""),
  articles_label: requiredText(40),
  learn_more_label: requiredText(40),
});

/** One comma- or line-separated list → trimmed, de-duplicated keywords. */
const keywords = z.preprocess(
  (value) =>
    typeof value === "string"
      ? [
          ...new Set(
            value
              .split(/[,\n]/)
              .map((word) => word.trim())
              .filter(Boolean),
          ),
        ]
      : value,
  z.array(text(60)).max(12, "At most 12 keywords."),
);

/** SEO & GEO overrides of a dossier — empty means "use the default". */
export const SeoInput = z.object({
  entry_id: uuid,
  seo_title: text(SEO_TITLE_MAX).default(""),
  seo_description: text(SEO_DESCRIPTION_MAX).default(""),
  og_image_url: optionalHttpsUrl,
  seo_keywords: keywords.default([]),
  geo_summary: text(GEO_SUMMARY_MAX).default(""),
  noindex: checkbox,
});

/** A link inside a learn-more tile: a portrait resource without its kind (same table). */
const TileLink = COLLECTIONS.resources.omit({ kind: true });

/**
 * One question of a topic's FAQ. The answer is capped at 2,000 characters
 * (DB `entry_faq`, since the table was created), a portrait's at 3,000
 * (`faq_items`, the limit portrait answers — the Webflow import included —
 * have always been written to). The DB CHECKs differ, so the schemas do too:
 * one shared limit would either reject existing portrait answers or loosen
 * `entry_faq`.
 */
export const EntryFaqItem = COLLECTIONS.faq.extend({ answer: requiredText(2000) });

/** Learn-more content of one dossier: links per tile (notes come as rich-text fields). */
export const LearnMoreInput = z
  .array(z.object({ tile_id: uuid, links: z.array(TileLink).max(MAX_LINKS) }))
  .max(MAX_TILES)
  .refine(
    (tiles) => tiles.reduce((sum, tile) => sum + tile.links.length, 0) <= MAX_LINKS,
    `An entry holds at most ${MAX_LINKS} links.`,
  );
