import { z } from "zod";
import { sanitizeRichHtml } from "@/lib/security/sanitize";
import { blankToUndefined, iso3, requiredText, slug, text, uuid } from "@/lib/validation/common";
import { EXPLAINER_KINDS, EXPLAINER_STATUSES } from "./model";

/**
 * The explainer form of the admin. Limits match the CHECKs in
 * 20261208000100_explainers.sql.
 */

/** Longest formatted text, counted after sanitizing — same as the CHECK on `body_html`. */
const BODY_MAX = 40000;

/** An empty choice of a select → null (no region, no country, no visual). */
const blankToNull = (value: unknown) =>
  value === undefined || (typeof value === "string" && value.trim() === "") ? null : value;

/** Text areas post line breaks as CRLF; stored as plain "\n". */
const lineText = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/\r\n?/g, "\n").trim())
    .pipe(z.string().max(max, `At most ${max} characters.`));

export const ExplainerInput = z.object({
  id: z.preprocess(blankToUndefined, uuid.optional()),
  question: requiredText(160),
  slug: slug(100).min(1, "Please fill this in."),
  short_answer: lineText(800),
  summary: text(300),
  key_facts: lineText(3000),
  body_html: z
    .string()
    .transform((html) => sanitizeRichHtml(html).trim())
    .pipe(
      z
        .string()
        .max(BODY_MAX, `At most ${BODY_MAX.toLocaleString("en")} characters of formatted text.`),
    ),
  sources: lineText(4000),
  method_note: text(400),
  kind: z.enum(EXPLAINER_KINDS),
  region_slug: z.preprocess(blankToNull, slug(120).nullable()),
  country_iso3: z.preprocess(blankToNull, iso3.nullable()),
  visual_id: z.preprocess(blankToNull, uuid.nullable()),
  reading_minutes: z.preprocess((value) => {
    const blank = blankToNull(value);
    return blank === null ? null : Number(blank);
  }, z.number().int("Whole minutes.").min(1, "At least 1.").max(60, "At most 60.").nullable()),
  status: z.enum(EXPLAINER_STATUSES),
});
