import { describe, expect, it } from "vitest";
import {
  citeHtml,
  citesSources,
  isExplainerKind,
  lines,
  parseKeyFacts,
  parseSources,
  splitCitations,
  stripCitations,
} from "./model";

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

describe("parseSources", () => {
  it("reads `name | https://…` as a linked name, other lines as plain names", () => {
    expect(
      parseSources(
        "Atlantic Council | https://www.atlanticcouncil.org/x/\nJNS\n  CFR: A guide | to Eisenkot |  https://www.cfr.org/a  \nhttps://www.jta.org/y",
      ),
    ).toEqual([
      { label: "Atlantic Council", url: "https://www.atlanticcouncil.org/x/" },
      { label: "JNS" },
      { label: "CFR: A guide | to Eisenkot", url: "https://www.cfr.org/a" },
      { label: "https://www.jta.org/y", url: "https://www.jta.org/y" },
    ]);
  });

  it("keeps a line whose link is not https as text", () => {
    expect(parseSources("Old site | http://example.org\nNote | see below")).toEqual([
      { label: "Old site | http://example.org" },
      { label: "Note | see below" },
    ]);
  });
});

describe("citations", () => {
  it("splits `[n]` out of the text, only for sources that exist", () => {
    expect(splitCitations("Won 27 seats.[5] Not a cite [9], nor [0].[1]", 5)).toEqual([
      "Won 27 seats.",
      5,
      " Not a cite [9], nor [0].",
      1,
    ]);
    expect(splitCitations("No sources [1]", 0)).toEqual(["No sources [1]"]);
    expect(citesSources("turnout[2]", 2)).toBe(true);
    expect(citesSources("turnout[3]", 2)).toBe(false);
  });

  it("strips citations for descriptions", () => {
    expect(stripCitations("Ending Netanyahu’s premiership.[5]")).toBe(
      "Ending Netanyahu’s premiership.",
    );
  });

  it("turns citations in rich text into footnotes, leaving tags alone", () => {
    expect(
      citeHtml('<p><a href="https://x.org/[1]">x</a> said so.[1][2]</p>', [
        'CFR, "Who’s in it" & <more>',
        "JTA",
      ]),
    ).toBe(
      '<p><a href="https://x.org/[1]">x</a> said so.' +
        '<sup><a href="#source-1" title="CFR, &quot;Who’s in it&quot; &amp; &lt;more&gt;">[1]</a></sup>' +
        '<sup><a href="#source-2" title="JTA">[2]</a></sup></p>',
    );
  });
});
