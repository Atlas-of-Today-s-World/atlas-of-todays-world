import { describe, expect, it } from "vitest";
import { authorsAtEnd } from "./section-authors";

const author = (name: string) => ({ name, bio: "", positionality: "", worksHtml: "" });
const [lead, iran, afghanistan] = ["Lead", "Iran", "Afghanistan"].map(author) as [
  ReturnType<typeof author>,
  ReturnType<typeof author>,
  ReturnType<typeof author>,
];
const names = (item: Parameters<typeof authorsAtEnd>[0]) =>
  authorsAtEnd(item).map(({ name }) => name);

describe("authorsAtEnd", () => {
  const entry = { authorProfile: lead, coauthors: [iran, afghanistan], sectionAuthors: {} };

  it("lists everyone when no profile stands in the text", () => {
    expect(names(entry)).toEqual(["Lead", "Iran", "Afghanistan"]);
    expect(names({ ...entry, authorProfile: undefined })).toEqual([]);
  });

  it("leaves out the lead author and those placed at their section", () => {
    expect(names({ ...entry, sectionAuthors: { a: iran } })).toEqual(["Afghanistan"]);
    expect(names({ ...entry, sectionAuthors: { a: iran, b: afghanistan } })).toEqual([]);
  });
});
