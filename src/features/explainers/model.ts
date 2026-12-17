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
