/**
 * A parliament on a preview image, as an explainer's infographic draws it:
 * one dot per seat in half rings, the parties left to right in their order,
 * a dashed line where the majority falls.
 */
export interface OgSeats {
  parties: { seats: number; color: string; hollow?: boolean }[];
  /** Seats needed for a majority. */
  majority?: number;
  /** Seats per ring, innermost first; none = worked out from the total. */
  rows?: number[];
  /** What the colours mean, under the chart. */
  legend: { label: string; color: string }[];
  colors: { background: string; ink: string };
  /** Words drawn over the chart: under the total, and beside the majority line. */
  labels: { total: string; majority?: string };
}

/** Where the card draws its words: the total inside the rings, the majority label over them. */
export interface OgSeatsLayout {
  svg: string;
  total: number;
  x: number;
  /** The rings' baseline. */
  base: number;
  inner: number;
  /** Just above the outer ring. */
  top: number;
}

/** Inner ring as a share of the outer one. */
const HOLE = 0.42;
/** Room above the rings for the majority label, px. */
const LABEL_ROOM = 44;

/** Seats per ring when the chart gives none: rings and seats about as far apart. */
function ringsFor(total: number): number[] {
  let best: number[] = [total];
  let bestError = Infinity;
  for (let count = 1; count <= 40; count += 1) {
    const radii = Array.from({ length: count }, (_, i) =>
      count === 1 ? 1 : HOLE + ((1 - HOLE) * i) / (count - 1),
    );
    const sum = radii.reduce((a, b) => a + b, 0);
    const along = (Math.PI * sum) / total;
    const across = count === 1 ? 1 - HOLE : (1 - HOLE) / (count - 1);
    const error = Math.abs(Math.log(along / across));
    if (error < bestError) {
      bestError = error;
      const rows = radii.map((r) => Math.round((total * r) / sum));
      rows[rows.length - 1]! += total - rows.reduce((a, b) => a + b, 0);
      best = rows;
    }
  }
  return best;
}

/** The chart as an SVG document `width` × `height`. No text in it (see og-map.ts). */
export function seatsSvg(chart: OgSeats, width: number, height: number): OgSeatsLayout {
  const total = chart.parties.reduce((sum, party) => sum + party.seats, 0);
  const rows = chart.rows ?? ringsFor(total);
  const outer = Math.min(width / 2 - 28, height - LABEL_ROOM - 60);
  const inner = outer * HOLE;
  const x = width / 2;
  const base = (height + LABEL_ROOM + outer) / 2;
  const radius = (i: number) =>
    rows.length === 1 ? outer : inner + ((outer - inner) * i) / (rows.length - 1);

  const across = rows.length === 1 ? outer - inner : (outer - inner) / (rows.length - 1);
  const along = Math.min(
    ...rows.map((n, i) => (n > 1 ? (Math.PI * radius(i)) / (n - 1) : Infinity)),
  );
  const dot = 0.42 * Math.min(across, along);

  const seats = rows
    .flatMap((n, i) =>
      Array.from({ length: n }, (_, j) => ({
        angle: n === 1 ? Math.PI / 2 : Math.PI * (1 - j / (n - 1)),
        r: radius(i),
      })),
    )
    .sort((a, b) => b.angle - a.angle);

  let next = 0;
  const dots = chart.parties
    .flatMap((party) =>
      seats.slice(next, (next += party.seats)).map(({ angle, r }) => {
        const cx = (x + r * Math.cos(angle)).toFixed(1);
        const cy = (base - r * Math.sin(angle)).toFixed(1);
        return party.hollow
          ? `<circle cx="${cx}" cy="${cy}" r="${(dot * 0.78).toFixed(1)}" fill="none" stroke="${party.color}" stroke-width="${(dot * 0.36).toFixed(1)}"/>`
          : `<circle cx="${cx}" cy="${cy}" r="${dot.toFixed(1)}" fill="${party.color}"/>`;
      }),
    )
    .join("");

  const top = base - outer - dot - 8;
  const line = chart.majority
    ? `<path d="M${x} ${(base - inner + dot * 2).toFixed(1)}V${top.toFixed(1)}" stroke="${chart.colors.ink}" stroke-width="2.5" stroke-dasharray="6 5"/>`
    : "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="${chart.colors.background}"/>${dots}${line}</svg>`;
  return { svg, total, x, base, inner, top };
}
