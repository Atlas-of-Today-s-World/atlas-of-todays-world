import { describe, expect, it } from "vitest";
import { type OgSeats, seatsSvg } from "./og-seats";

const chart = (parties: OgSeats["parties"], extra: Partial<OgSeats> = {}): OgSeats => ({
  parties,
  legend: [],
  colors: { background: "#ffffff", ink: "#000000" },
  labels: { total: "seats" },
  ...extra,
});

const circles = (svg: string) => svg.match(/<circle /g)?.length ?? 0;

describe("seatsSvg", () => {
  it("draws one dot per seat, a ring for a hollow party", () => {
    const { svg, total } = seatsSvg(
      chart([
        { seats: 54, color: "#1565d8" },
        { seats: 11, color: "#8a93a6", hollow: true },
        { seats: 55, color: "#b3261e" },
      ]),
      520,
      446,
    );
    expect(total).toBe(120);
    expect(circles(svg)).toBe(120);
    expect(svg.match(/fill="#1565d8"/g)).toHaveLength(54);
    expect(svg.match(/fill="none" stroke="#8a93a6"/g)).toHaveLength(11);
  });

  it("keeps the given rings and works out its own for any total", () => {
    const given = seatsSvg(
      chart([{ seats: 120, color: "#123456" }], { rows: [18, 21, 24, 27, 30] }),
      520,
      446,
    );
    expect(circles(given.svg)).toBe(120);
    for (const total of [1, 7, 101, 450, 1000]) {
      expect(circles(seatsSvg(chart([{ seats: total, color: "#123456" }]), 520, 446).svg)).toBe(
        total,
      );
    }
  });

  it("draws the majority line only with a majority, inside the card", () => {
    const parties = [{ seats: 120, color: "#123456" }];
    expect(seatsSvg(chart(parties), 520, 446).svg).not.toContain("stroke-dasharray");
    const layout = seatsSvg(chart(parties, { majority: 61 }), 520, 446);
    expect(layout.svg).toContain("stroke-dasharray");
    expect(layout.top).toBeGreaterThan(30);
    expect(layout.base).toBeLessThan(446);
  });
});
