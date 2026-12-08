import { describe, expect, it } from "vitest";
import { isExplainerKind, lines, parseKeyFacts } from "./model";

describe("explainer text fields", () => {
  it("splits lines, trims them and drops the empty ones", () => {
    expect(lines(" Reuters \r\n\r\nAP\nAFP  \n")).toEqual(["Reuters", "AP", "AFP"]);
    expect(lines("")).toEqual([]);
  });

  it("reads key facts as `figure | text`, other lines as notes", () => {
    expect(
      parseKeyFacts(
        "37 events | of US strikes recorded.\n13,000+ targets |struck in Epic Fury\n\nThe busiest month was July.",
      ),
    ).toEqual({
      facts: [
        { figure: "37 events", text: "of US strikes recorded." },
        { figure: "13,000+ targets", text: "struck in Epic Fury" },
      ],
      notes: ["The busiest month was July."],
    });
  });

  it("keeps a half-filled fact as a note, never as an empty card", () => {
    expect(parseKeyFacts("37 events |\n| on vessels\n|")).toEqual({
      facts: [],
      notes: ["37 events", "on vessels"],
    });
  });

  it("knows its kinds", () => {
    expect(isExplainerKind("news")).toBe(true);
    expect(isExplainerKind("lasting")).toBe(true);
    expect(isExplainerKind("draft")).toBe(false);
  });
});
