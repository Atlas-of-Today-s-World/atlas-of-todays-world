import { describe, expect, it } from "vitest";
import { placeMap, SHARE_MAP_COLORS, shareMapFrom } from "./share-map";

const block = (json: string) =>
  `<div id="x"></div><script type="application/json" data-atlas-share-map>${json}</script><script>run()</script>`;

describe("shareMapFrom", () => {
  it("reads the map an infographic declares, its colours over the dark defaults", () => {
    const map = shareMapFrom(
      block(
        JSON.stringify({
          bbox: [43.2, 23.6, 64.2, 40.2],
          highlight: ["IRN"],
          points: [
            {
              lon: 56.4,
              lat: 26.55,
              value: 22,
              label: "Strait of Hormuz area",
              parts: [
                { value: 13, color: "#c2410c" },
                { value: 9, color: "#1d4ed8" },
              ],
            },
          ],
          legend: [{ label: "Strikes on vessels", color: "#1d4ed8" }],
          colors: { sea: "#e6eef4" },
        }),
      ),
    );
    expect(map).toMatchObject({
      bbox: [43.2, 23.6, 64.2, 40.2],
      highlight: ["IRN"],
      points: [{ value: 22, label: "Strait of Hormuz area" }],
      legend: [{ label: "Strikes on vessels" }],
      colors: { ...SHARE_MAP_COLORS, sea: "#e6eef4" },
    });
  });

  it("is null without a block, with broken JSON or with a map it can't draw", () => {
    expect(shareMapFrom("<svg></svg><script>var x=1</script>")).toBeNull();
    expect(shareMapFrom(block("{bbox:"))).toBeNull();
    expect(shareMapFrom(block(JSON.stringify({ bbox: [64, 23, 43, 40] })))).toBeNull();
    expect(shareMapFrom(block(JSON.stringify({ bbox: [0, 0, 10, 10], legend: [{}] })))).toBeNull();
    expect(
      shareMapFrom(
        block(JSON.stringify({ bbox: [0, 0, 10, 10], points: [{ lon: 0, lat: 0, color: "red" }] })),
      ),
    ).toBeNull();
  });

  it("needs only the area", () => {
    expect(shareMapFrom(block('{"bbox":[0,0,10,10]}'), "#f2e3ae")).toEqual({
      bbox: [0, 0, 10, 10],
      highlight: [],
      points: [],
      legend: [],
      colors: { ...SHARE_MAP_COLORS, highlight: "#f2e3ae" },
    });
  });
});

describe("placeMap", () => {
  it("frames the countries with a margin and highlights them", () => {
    const map = placeMap(
      [
        { iso3: "IRN", bbox: [44, 25, 63, 40] },
        { iso3: "XXX", bbox: null },
      ],
      "#f2e3ae",
    );
    expect(map).toMatchObject({
      highlight: ["IRN", "XXX"],
      points: [],
      colors: { highlight: "#f2e3ae" },
    });
    // A margin of 35% of the larger side (19°) all round.
    [37.35, 18.35, 69.65, 46.65].forEach((edge, index) =>
      expect(map?.bbox[index]).toBeCloseTo(edge, 6),
    );
  });

  it("is null without any box", () => {
    expect(placeMap([{ iso3: "IRN", bbox: null }], "#fff")).toBeNull();
    expect(placeMap([], "#fff")).toBeNull();
  });
});
