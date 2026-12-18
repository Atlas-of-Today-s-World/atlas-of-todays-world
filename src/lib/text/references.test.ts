import { describe, expect, it } from "vitest";
import { splitReferences } from "./references";

const LIST = '<ol><li id="ch1-ref-1">Source</li></ol>';

describe("splitReferences", () => {
  it("cuts the closing list off, with its heading and the rule above it", () => {
    expect(
      splitReferences(`<p>Text</p>\n<hr />\n<h3 id="ch1-references">References</h3>\n${LIST}`),
    ).toEqual({ body: "<p>Text</p>", references: LIST });
    expect(splitReferences(`<p>Text</p><h2>references</h2>${LIST}`)).toEqual({
      body: "<p>Text</p>",
      references: LIST,
    });
  });

  it("leaves a text alone when the section is missing, empty or not the last one", () => {
    for (const html of [
      "",
      "<p>References</p>",
      "<h2>References to the past</h2><p>x</p>",
      "<p>x</p><h2>References</h2>",
      `<h2>References</h2>${LIST}<h2>More</h2><p>x</p>`,
    ]) {
      expect(splitReferences(html)).toEqual({ body: html, references: null });
    }
  });
});
