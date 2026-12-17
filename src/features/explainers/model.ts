/**
 * Explainers (features/explainers) — the plain data rules shared by the
 * public pages, the admin form and the schema. No dependencies: client
 * components import it too.
 */

/** Tied to the news, or a lasting question (the filter on /explainers). */
export const EXPLAINER_KINDS = ["news", "lasting"] as const;
export type ExplainerKind = (typeof EXPLAINER_KINDS)[number];

/** `planned` shows on /explainers as a question still looking for an author. */
export const EXPLAINER_STATUSES = ["draft", "planned", "published"] as const;

export const isExplainerKind = (value: string): value is ExplainerKind =>
  (EXPLAINER_KINDS as readonly string[]).includes(value);

/** One key fact: the figure ("37 events") and what it counts. */
interface KeyFact {
  figure: string;
  text: string;
}

/** The non-empty lines of a text field (sources, key facts), trimmed. */
export function lines(text: string): string[] {
  return text
    .split(/\r?\n|\r/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * The key facts field: one fact per line, `figure | text`; a line without a
 * `|` is a note shown under the facts ("The busiest month was July…").
 */
export function parseKeyFacts(text: string): { facts: KeyFact[]; notes: string[] } {
  const facts: KeyFact[] = [];
  const notes: string[] = [];
  for (const line of lines(text)) {
    const bar = line.indexOf("|");
    const figure = bar < 0 ? "" : line.slice(0, bar).trim();
    const rest = bar < 0 ? line : line.slice(bar + 1).trim();
    if (figure && rest) facts.push({ figure, text: rest });
    else if (figure || rest) notes.push(figure || rest);
  }
  return { facts, notes };
}

/** One source: its name and, optionally, the page it links to. */
interface Source {
  label: string;
  url?: string;
}

/**
 * The sources field: one per line, `name` or `name | https://…` (the name
 * then links to the article). A line that is only a link shows as itself.
 */
export function parseSources(text: string): Source[] {
  return lines(text).map((line) => {
    const bar = line.lastIndexOf("|");
    const url = bar < 0 ? "" : line.slice(bar + 1).trim();
    if (!/^https:\/\/\S+$/.test(url)) {
      return /^https:\/\/\S+$/.test(line) ? { label: line, url: line } : { label: line };
    }
    const label = line.slice(0, bar).trim();
    return { label: label || url, url };
  });
}

/**
 * Citations: `[3]` in an explainer's text cites its third source. Typed as
 * plain text in the admin (the editor keeps no `<sup>`), drawn on the page as
 * a footnote that jumps to the numbered source list. A number with no source
 * stays as it is.
 */
const CITATION = /\[(\d{1,3})\]/g;

/** The anchor of source `n` (1-based) in the source list. */
export const sourceAnchor = (n: number) => `source-${n}`;

/** The text in pieces: strings, and the numbers of the sources it cites. */
export function splitCitations(text: string, count: number): (string | number)[] {
  const parts: (string | number)[] = [];
  let last = 0;
  for (const match of text.matchAll(CITATION)) {
    const n = Number(match[1]);
    if (n < 1 || n > count) continue;
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(n);
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** Whether the text cites any of the `count` sources. */
export const citesSources = (text: string, count: number) =>
  splitCitations(text, count).some((part) => typeof part === "number");

/** The text without its citations, for descriptions and structured data. */
export const stripCitations = (text: string) => text.replace(CITATION, "");

const escapeAttribute = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Rich text with its citations as footnotes: `<sup><a href="#source-3"
 * title="…">[3]</a></sup>`, the markup topics use. Only text between tags
 * changes; the result still goes through the sanitizer (SafeHtml).
 */
export function citeHtml(html: string, titles: readonly string[]): string {
  return html
    .split(/(<[^>]*>)/)
    .map((piece, index) =>
      index % 2
        ? piece
        : splitCitations(piece, titles.length)
            .map((part) =>
              typeof part === "number"
                ? `<sup><a href="#${sourceAnchor(part)}" title="${escapeAttribute(titles[part - 1] ?? "")}">[${part}]</a></sup>`
                : part,
            )
            .join(""),
    )
    .join("");
}
