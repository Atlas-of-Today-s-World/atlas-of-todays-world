import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { THEME_COLORS } from "@/config/palette";
import { globeSvg, type OgGlobe } from "@/lib/og-globe";
import { mapSvg, type OgMap } from "@/lib/og-map";
import { seatsSvg, type OgSeats } from "@/lib/og-seats";
import { SITE_URL } from "@/lib/site";

/** Preview image size for social networks (Open Graph, X, LinkedIn). */
export const OG_SIZE = { width: 1200, height: 630 };

/** The globe's square, cut off by the right and top edges of the picture. */
const GLOBE = { size: 860, right: -250, top: -115 };
/** Light lilac of "A Global Portrait" on the dark background. */
const TAGLINE = "#a9b8ff";

let fonts: Promise<{ name: string; data: Buffer; weight: 300 | 400 | 800 }[]> | undefined;

/**
 * Manrope, the site's heading face (src/assets/fonts, SIL OFL), in the weights
 * the card uses. Literal paths, so the build ships the files with the function.
 */
function loadFonts() {
  fonts ??= Promise.all([
    readFile(join(process.cwd(), "src/assets/fonts/Manrope-Light.ttf")),
    readFile(join(process.cwd(), "src/assets/fonts/Manrope-Regular.ttf")),
    readFile(join(process.cwd(), "src/assets/fonts/Manrope-ExtraBold.ttf")),
  ]).then(([light, regular, extraBold]) => [
    { name: "Manrope", data: light, weight: 300 },
    { name: "Manrope", data: regular, weight: 400 },
    { name: "Manrope", data: extraBold, weight: 800 },
  ]);
  return fonts;
}

/** The brand line every picture carries: "Atlas of Today's World — A Global Portrait". */
export interface OgBrand {
  site: string;
  tagline: string;
}

/**
 * The one look of preview images (next/og): the Atlas's dark "space"
 * background, a globe on the right turned to the subject, the brand line,
 * and either the subject's label and name or — on the home picture — the
 * brand itself as the headline.
 */
async function render(
  art: Art,
  { top, middle, bottom }: Record<"top" | "middle" | "bottom", React.ReactNode>,
) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: `radial-gradient(circle at 78% 35%, #1b2650 0%, ${THEME_COLORS.space} 52%, ${THEME_COLORS.spaceDeep} 100%)`,
        color: "#fff",
        fontFamily: "Manrope",
      }}
    >
      {art.node}
      {art.fade ? (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            display: "flex",
            backgroundImage: `linear-gradient(90deg, ${THEME_COLORS.space} 0%, rgba(10,16,32,0.92) 38%, rgba(10,16,32,0) 62%)`,
          }}
        />
      ) : null}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: art.column,
          height: "100%",
          padding: art.fade ? "64px 72px" : "56px 64px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        {top}
        {middle}
        {bottom}
      </div>
    </div>,
    { ...OG_SIZE, fonts: await loadFonts() },
  );
}

const footer = (text: string) => (
  <div style={{ display: "flex", fontSize: 24, color: "rgba(255,255,255,0.6)" }}>{text}</div>
);

/** The name's size by its length: a short name big, a long one in up to four lines of the column. */
const titleSize = (length: number) =>
  length <= 12 ? 92 : length <= 28 ? 72 : length <= 60 ? 60 : 52;

const host = new URL(SITE_URL).host.replace(/^www\./, "");

/** What fills the picture beside the text: the globe (faded under the text) or a map card. */
interface Art {
  node: React.ReactNode;
  /** Fade the art under the text column (the globe runs behind it; the map card doesn't). */
  fade: boolean;
  /** Width of the text column. */
  column: number;
}

const svgSrc = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

/** The globe turned to the subject, cut off by the right and top edges. */
async function globeArt(globe: OgGlobe): Promise<Art> {
  const svg = await globeSvg(globe, GLOBE.size);
  return {
    node: (
      // eslint-disable-next-line @next/next/no-img-element -- next/og draws plain img
      <img
        alt=""
        width={GLOBE.size}
        height={GLOBE.size}
        src={svgSrc(svg)}
        style={{ position: "absolute", right: GLOBE.right, top: GLOBE.top }}
      />
    ),
    fade: true,
    column: 720,
  };
}

/** The map card right of a narrower text column, its legend under it. */
const MAP_CARD = { width: 520, height: 446, right: 44, top: 56 };
const MAP_COLUMN = 650;

/** An explainer's card (its map or seat chart) with the legend under it. */
function cardArt(inner: React.ReactNode, legend: { label: string; color: string }[]): Art {
  const { width, height } = MAP_CARD;
  return {
    node: (
      <div
        style={{
          position: "absolute",
          right: MAP_CARD.right,
          top: MAP_CARD.top,
          width,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            position: "relative",
            width,
            height,
            display: "flex",
            borderRadius: 22,
            overflow: "hidden",
            boxShadow: "0 18px 50px rgba(0,0,0,0.45)",
          }}
        >
          {inner}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", marginTop: 16 }}>
          {legend.map((item) => (
            <div
              key={item.label}
              style={{
                display: "flex",
                alignItems: "center",
                marginRight: 22,
                fontSize: 18,
                color: "rgba(255,255,255,0.8)",
              }}
            >
              <div
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  marginRight: 8,
                  background: item.color,
                }}
              />
              {item.label}
            </div>
          ))}
        </div>
      </div>
    ),
    fade: false,
    column: MAP_COLUMN,
  };
}

/**
 * An explainer's map (its infographic's area, highlighted country and
 * bubbles) as a rounded card. Numbers and labels are HTML over the map image,
 * so they use the card's own font.
 */
async function mapArt(map: OgMap): Promise<Art> {
  const { width, height } = MAP_CARD;
  const { svg, markers } = await mapSvg(map, width, height);
  return cardArt(
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- next/og draws plain img */}
      <img alt="" width={width} height={height} src={svgSrc(svg)} />
      {markers.map((marker, index) => (
        <div
          key={`n${index}`}
          style={{
            position: "absolute",
            left: marker.x - marker.r,
            top: marker.y - marker.r,
            width: marker.r * 2,
            height: marker.r * 2,
            display: marker.value ? "flex" : "none",
            alignItems: "center",
            justifyContent: "center",
            fontSize: Math.max(16, Math.round(marker.r * 0.78)),
            fontWeight: 800,
            color: "#fff",
          }}
        >
          {String(marker.value ?? "")}
        </div>
      ))}
      {markers.map((marker, index) => (
        <div
          key={`l${index}`}
          style={{
            position: "absolute",
            top: marker.y - 16,
            ...(marker.side === "right"
              ? { left: marker.x + marker.r + 8 }
              : { right: width - (marker.x - marker.r - 8) }),
            display: marker.label ? "flex" : "none",
            padding: "3px 11px",
            borderRadius: 999,
            background: "rgba(255,255,255,0.9)",
            color: THEME_COLORS.inkDeep,
            fontSize: 17,
            fontWeight: 800,
            whiteSpace: "nowrap",
          }}
        >
          {marker.label ?? ""}
        </div>
      ))}
    </>,
    map.legend,
  );
}

/** An explainer's seat chart as the same card: the total and the majority label in HTML. */
function seatsArt(chart: OgSeats): Art {
  const { width, height } = MAP_CARD;
  const { svg, total, x, base, inner, top } = seatsSvg(chart, width, height);
  const ink = chart.colors.ink;
  return cardArt(
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- next/og draws plain img */}
      <img alt="" width={width} height={height} src={svgSrc(svg)} />
      <div
        style={{
          position: "absolute",
          left: 0,
          width,
          top: top - 30,
          display: chart.labels.majority ? "flex" : "none",
          justifyContent: "center",
          fontSize: 19,
          fontWeight: 800,
          color: ink,
        }}
      >
        {chart.labels.majority ?? ""}
      </div>
      <div
        style={{
          position: "absolute",
          left: x - inner,
          width: inner * 2,
          top: base - 74,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          color: ink,
        }}
      >
        <div style={{ display: "flex", fontSize: 46, fontWeight: 800, lineHeight: 1 }}>
          {String(total)}
        </div>
        <div style={{ display: "flex", fontSize: 18, marginTop: 4 }}>{chart.labels.total}</div>
      </div>
    </>,
    chart.legend,
  );
}

/** The title's size beside a map card: the column is narrower than beside the globe. */
const narrowTitleSize = (length: number) => (length <= 40 ? 58 : length <= 70 ? 46 : 38);

/**
 * A page's picture: brand line, the subject's label and name, the site's
 * address — beside the globe or, given an explainer's `map` or `seats`, beside that card.
 */
export async function renderOg({
  brand,
  kicker,
  title,
  accent = THEME_COLORS.accentBright,
  globe,
  map,
  seats,
}: {
  brand: OgBrand;
  kicker: string;
  title: string;
  accent?: string;
  globe: OgGlobe;
  map?: OgMap;
  /** An explainer's seat chart: drawn in place of its map. */
  seats?: OgSeats;
}) {
  const name = title.length > 110 ? `${title.slice(0, 107)}…` : title;
  const card = Boolean(seats ?? map);
  const art = seats ? seatsArt(seats) : map ? await mapArt(map) : await globeArt(globe);
  return render(art, {
    top: (
      <div style={{ display: "flex", alignItems: "baseline", fontSize: card ? 22 : 26 }}>
        <span style={{ fontWeight: 800 }}>{brand.site}</span>
        <span style={{ margin: "0 12px", color: "rgba(255,255,255,0.4)" }}>—</span>
        <span style={{ color: "rgba(255,255,255,0.72)" }}>{brand.tagline}</span>
      </div>
    ),
    middle: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            marginBottom: 18,
            fontSize: kicker.length > 36 ? 18 : 22,
            letterSpacing: 2,
            textTransform: "uppercase",
            color: "rgba(255,255,255,0.75)",
            whiteSpace: "nowrap",
          }}
        >
          <div
            style={{ width: 44, height: 8, borderRadius: 4, marginRight: 14, background: accent }}
          />
          {kicker}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: card ? narrowTitleSize(name.length) : titleSize(name.length),
            fontWeight: 800,
            lineHeight: 1.04,
            letterSpacing: -1.5,
          }}
        >
          {name}
        </div>
      </div>
    ),
    bottom: footer(host),
  });
}

/** The site's own picture (home and pages without their own): the brand as the headline. */
export async function renderHomeOg({
  brand,
  kicker,
  footnote,
  globe,
}: {
  brand: OgBrand;
  kicker: string;
  footnote: string;
  globe: OgGlobe;
}) {
  return render(await globeArt(globe), {
    top: (
      <div
        style={{
          display: "flex",
          fontSize: 22,
          letterSpacing: 2.5,
          textTransform: "uppercase",
          color: "rgba(255,255,255,0.6)",
        }}
      >
        {kicker}
      </div>
    ),
    middle: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            fontSize: 76,
            fontWeight: 800,
            lineHeight: 1.02,
            letterSpacing: -1.5,
          }}
        >
          {brand.site}
        </div>
        <div
          style={{ display: "flex", marginTop: 6, fontSize: 52, fontWeight: 300, color: TAGLINE }}
        >
          {brand.tagline}
        </div>
      </div>
    ),
    bottom: footer(footnote),
  });
}
