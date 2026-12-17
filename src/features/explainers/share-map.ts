import { z } from "zod";
import type { OgMap } from "@/lib/og-map";
import type { OgSeats } from "@/lib/og-seats";
import { HEX_COLOR } from "@/lib/validation/hex-color";

/**
 * The map an explainer's preview image draws (Open Graph, X, LinkedIn), taken
 * from its infographic: a custom-code visual declares what its own map shows
 * in a data block the page never runs,
 *
 *     <script type="application/json" data-atlas-share-map>{ … }</script>
 *
 * — the area (`bbox`), the highlighted countries, the bubbles with their
 * numbers and colours, the legend and, optionally, its own colours. Without
 * one, the explainer's country (or region) is drawn on its own.
 */

const color = z.string().regex(HEX_COLOR);
const lon = z.number().min(-180).max(180);
const lat = z.number().min(-85).max(85);

const ShareMap = z.object({
  bbox: z.tuple([lon, lat, lon, lat]).refine(([w, s, e, n]) => w < e && s < n),
  highlight: z
    .array(z.string().regex(/^[A-Z]{3}$/))
    .max(60)
    .default([]),
  points: z
    .array(
      z.object({
        lon,
        lat,
        value: z.number().int().min(0).max(1_000_000).optional(),
        label: z.string().trim().max(40).optional(),
        color: color.optional(),
        parts: z
          .array(z.object({ value: z.number().min(0), color }))
          .max(8)
          .optional(),
      }),
    )
    .max(40)
    .default([]),
  legend: z
    .array(z.object({ label: z.string().trim().min(1).max(40), color }))
    .max(5)
    .default([]),
  colors: z
    .object({ sea: color, land: color, highlight: color, border: color })
    .partial()
    .optional(),
});

/** Dark like every other Atlas preview image: the map in the colours of the globe. */
export const SHARE_MAP_COLORS = {
  sea: "#101a33",
  land: "#2b3654",
  highlight: "#7f97ff",
  border: "#0a1020",
} as const;

const BLOCKS = {
  map: /<script\b[^>]*\bdata-atlas-share-map\b[^>]*>([\s\S]*?)<\/script>/i,
  seats: /<script\b[^>]*\bdata-atlas-share-seats\b[^>]*>([\s\S]*?)<\/script>/i,
};

/** The JSON of an infographic's `<script type="application/json" data-atlas-share-…>` block. */
function blockJson(html: string, name: keyof typeof BLOCKS): unknown {
  const block = BLOCKS[name].exec(html)?.[1];
  if (!block) return undefined;
  try {
    return JSON.parse(block);
  } catch {
    return undefined;
  }
}

/** The share map an infographic declares; null when it has none or it doesn't parse. */
export function shareMapFrom(
  html: string,
  highlight: string = SHARE_MAP_COLORS.highlight,
): OgMap | null {
  const parsed = ShareMap.safeParse(blockJson(html, "map"));
  if (!parsed.success) return null;
  const { colors, ...map } = parsed.data;
  return { ...map, colors: { ...SHARE_MAP_COLORS, highlight, ...colors } };
}

const seats = z.number().int().min(1).max(1000);

/**
 * A seat chart instead of a map (a parliament after an election):
 *
 *     <script type="application/json" data-atlas-share-seats>{ … }</script>
 *
 * — the parties in their order on the chart (seats, colour, `hollow` for a ring
 * as for abstentions), the majority, optionally the seats per ring (innermost
 * first, adding up to the total), the legend and the card's own colours.
 */
const ShareSeats = z
  .object({
    parties: z
      .array(
        z.object({
          label: z.string().trim().max(60).optional(),
          seats,
          color,
          hollow: z.boolean().optional(),
        }),
      )
      .min(1)
      .max(40),
    majority: seats.optional(),
    rows: z.array(seats).min(1).max(40).optional(),
    legend: z
      .array(z.object({ label: z.string().trim().min(1).max(40), color }))
      .max(5)
      .default([]),
    colors: z.object({ background: color, ink: color }).partial().optional(),
  })
  .refine(({ parties, rows }) => {
    const total = parties.reduce((sum, party) => sum + party.seats, 0);
    return total <= 1000 && (!rows || rows.reduce((sum, n) => sum + n, 0) === total);
  });

/** Light like an infographic's own card, on the dark preview image. */
export const SHARE_SEATS_COLORS = { background: "#f3f6fb", ink: "#0f1a30" } as const;

/**
 * The seat chart an infographic declares; null when it has none or it doesn't
 * parse. `words`: under the total, and the majority label with `{count}`.
 */
export function shareSeatsFrom(
  html: string,
  words: { total: string; majority: string },
): OgSeats | null {
  const parsed = ShareSeats.safeParse(blockJson(html, "seats"));
  if (!parsed.success) return null;
  const { colors, parties, ...chart } = parsed.data;
  return {
    ...chart,
    parties: parties.map(({ seats, color, hollow }) => ({ seats, color, hollow })),
    colors: { ...SHARE_SEATS_COLORS, ...colors },
    labels: {
      total: words.total,
      majority: chart.majority
        ? words.majority.replace("{count}", String(chart.majority))
        : undefined,
    },
  };
}

/**
 * No share map in the infographic: the countries on their own, framed with a
 * margin around their boxes ([west, south, east, north] each).
 */
export function placeMap(
  countries: { iso3: string; bbox: [number, number, number, number] | null }[],
  highlight: string,
): OgMap | null {
  const boxes = countries.flatMap((country) => (country.bbox ? [country.bbox] : []));
  if (!boxes.length) return null;
  const west = Math.min(...boxes.map((box) => box[0]));
  const south = Math.min(...boxes.map((box) => box[1]));
  const east = Math.max(...boxes.map((box) => box[2]));
  const north = Math.max(...boxes.map((box) => box[3]));
  const margin = Math.max(2, 0.35 * Math.max(east - west, north - south));
  return {
    bbox: [
      Math.max(-180, west - margin),
      Math.max(-85, south - margin),
      Math.min(180, east + margin),
      Math.min(85, north + margin),
    ],
    highlight: countries.map((country) => country.iso3),
    points: [],
    legend: [],
    colors: { ...SHARE_MAP_COLORS, highlight },
  };
}
