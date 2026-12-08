import { geoMercator, geoPath } from "d3-geo";
import { loadBorders } from "./og-globe";

/** One place on the map of a preview image: a bubble sized by its value. */
export interface OgMapPoint {
  lon: number;
  lat: number;
  /** The number in the bubble; none = a plain dot. */
  value?: number;
  /** Name beside the bubble. */
  label?: string;
  /** Colour of a one-part bubble. */
  color?: string;
  /** The bubble as a pie: each part's share and colour (e.g. strikes on land / on ships). */
  parts?: { value: number; color: string }[];
}

/** A flat map of an area, as an explainer's infographic draws it. */
export interface OgMap {
  /** [west, south, east, north] in degrees. */
  bbox: [number, number, number, number];
  /** ISO3 codes drawn in the highlight colour (the subject). */
  highlight: string[];
  points: OgMapPoint[];
  /** What the colours mean, under the map. */
  legend: { label: string; color: string }[];
  colors: { sea: string; land: string; highlight: string; border: string };
}

/** Where a bubble ended up in the picture: the card draws its number and label over it. */
export interface OgMarker {
  x: number;
  y: number;
  r: number;
  value?: number;
  label?: string;
  /** The label's side: where it fits in the card. */
  side: "left" | "right";
}

const R_MIN = 15;
const R_MAX = 42;
const DOT = 7;

/** Rough width of a label pill (17 px ExtraBold, padding included). */
const labelWidth = (label: string) => 24 + label.length * 10.5;

/** Right of the bubble when the label fits there, else left when it fits, else the roomier side. */
function labelSide(x: number, r: number, label: string | undefined, width: number) {
  const need = r + 8 + (label ? labelWidth(label) : 0) + 8;
  if (x + need <= width) return "right";
  if (x - need >= 0) return "left";
  return x > width / 2 ? "left" : "right";
}

/** A pie slice from `from` to `to` (fractions of a turn, clockwise from 12 o'clock). */
function slice(x: number, y: number, r: number, from: number, to: number) {
  const point = (turn: number): [number, number] => [
    x + r * Math.sin(turn * 2 * Math.PI),
    y - r * Math.cos(turn * 2 * Math.PI),
  ];
  const [x0, y0] = point(from);
  const [x1, y1] = point(to);
  const large = to - from > 0.5 ? 1 : 0;
  return `M${x},${y}L${x0.toFixed(1)},${y0.toFixed(1)}A${r},${r} 0 ${large} 1 ${x1.toFixed(1)},${y1.toFixed(1)}Z`;
}

/**
 * The map as an SVG document `width` × `height` (Mercator fitted to the
 * bbox) and where its bubbles are. No text in the SVG: the picture renderer
 * may lack its fonts, so numbers and labels are drawn over it as HTML.
 */
export async function mapSvg(map: OgMap, width: number, height: number) {
  const countries = await loadBorders();
  const [west, south, east, north] = map.bbox;
  const projection = geoMercator()
    .fitExtent(
      [
        [0, 0],
        [width, height],
      ],
      {
        type: "MultiPoint",
        coordinates: [
          [west, south],
          [east, north],
          [west, north],
          [east, south],
        ],
      },
    )
    .clipExtent([
      [0, 0],
      [width, height],
    ]);
  const path = geoPath(projection).digits(1);
  const subject = new Set(map.highlight);
  const { colors } = map;

  const land = countries
    .map((country) => {
      const d = path(country);
      if (!d) return "";
      const fill = subject.has(country.properties.iso3) ? colors.highlight : colors.land;
      return `<path d="${d}" fill="${fill}" stroke="${colors.border}" stroke-width="1" stroke-linejoin="round"/>`;
    })
    .join("");

  const max = Math.max(1, ...map.points.map((point) => point.value ?? 0));
  const markers: OgMarker[] = [];
  const bubbles = map.points
    .map((point) => {
      const projected = projection([point.lon, point.lat]);
      if (!projected) return "";
      const [x, y] = projected;
      if (x < 0 || y < 0 || x > width || y > height) return "";
      const r = point.value ? R_MIN + (R_MAX - R_MIN) * Math.sqrt(point.value / max) : DOT;
      markers.push({
        x,
        y,
        r,
        value: point.value,
        label: point.label,
        side: labelSide(x, r, point.label, width),
      });
      const parts = (point.parts ?? []).filter((part) => part.value > 0);
      const total = parts.reduce((sum, part) => sum + part.value, 0);
      let shape: string;
      if (parts.length > 1 && total > 0) {
        let from = 0;
        shape = parts
          .map((part) => {
            const to = from + part.value / total;
            const d = slice(x, y, r, from, to);
            from = to;
            return `<path d="${d}" fill="${part.color}"/>`;
          })
          .join("");
      } else {
        const fill = parts[0]?.color ?? point.color ?? "#c2410c";
        shape = `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
      }
      return `${shape}<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-width="3"/>`;
    })
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect width="${width}" height="${height}" fill="${colors.sea}"/>
${land}${bubbles}
</svg>`;
  return { svg, markers };
}
