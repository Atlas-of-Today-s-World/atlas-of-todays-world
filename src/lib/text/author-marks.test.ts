import { describe, expect, it } from "vitest";
import { sanitizeRichHtml } from "@/lib/security/sanitize";
import { authorMarkIds, shortBio, splitAuthorMarks } from "./author-marks";

const A = "0524b829-46f6-4ec3-9e7d-9167f335d0cc";
const B = "b17f40b6-e01e-464e-bccf-9e5bbe2baacc";
const mark = (id: string) => `<figure data-author="${id}"></figure>`;

describe("author marks", () => {
  it("cuts a text at its marks, in order", () => {
    const html = `<h2>Iran</h2>${mark(A)}<p>x</p><h2>Afghanistan</h2>${mark(B)}<p>y</p>`;
    expect(splitAuthorMarks(html)).toEqual([
      { html: "<h2>Iran</h2>" },
      { authorId: A },
      { html: "<p>x</p><h2>Afghanistan</h2>" },
      { authorId: B },
      { html: "<p>y</p>" },
    ]);
    expect(authorMarkIds([html, mark(A)])).toEqual([A, B]);
  });

  it("leaves a text without marks whole", () => {
    expect(splitAuthorMarks("<p>x</p>")).toEqual([{ html: "<p>x</p>" }]);
    expect(splitAuthorMarks("")).toEqual([]);
    expect(authorMarkIds(["<figure><img></figure>"])).toEqual([]);
  });

  it("survives the sanitizer only with a profile id", () => {
    expect(sanitizeRichHtml(mark(A))).toBe(mark(A));
    expect(sanitizeRichHtml('<figure data-author="x&quot; onload=1"></figure>')).toBe(
      "<figure></figure>",
    );
    expect(sanitizeRichHtml(`<figure data-author="${A}" onclick="x()"></figure>`)).toBe(mark(A));
  });
});

describe("shortBio", () => {
  it("keeps a short biography and cuts a long one after a whole sentence", () => {
    expect(shortBio("Dr Ada is a historian.\n\nShe writes.")).toBe(
      "Dr Ada is a historian. She writes.",
    );
    expect(shortBio("Dr. Ada is a historian. She writes about the Levant.", 40)).toBe(
      "Dr. Ada is a historian.",
    );
  });

  it("cuts one long sentence at a word", () => {
    expect(shortBio("Ada studies courts, law and religion in many states", 20)).toBe(
      "Ada studies courts…",
    );
    expect(shortBio("Dr. Ada studies courts in many states", 12)).toBe("Dr. Ada…");
  });
});
