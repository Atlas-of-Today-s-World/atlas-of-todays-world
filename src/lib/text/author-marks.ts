/**
 * An author's profile set into a text: `<figure data-author="<profile id>"></figure>`.
 * The editor's "Author profile" menu writes the mark (components/admin/
 * RichTextEditor), the sanitizer keeps it, and the chapter page shows the
 * profile's short card in its place. The mark holds only the id, so the card
 * always shows the profile as it is now.
 */
const ID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
export const AUTHOR_MARK_ID = new RegExp(`^${ID}$`);
const MARK = new RegExp(`<figure data-author="(${ID})">\\s*</figure>`, "g");

export type AuthorMarkPiece = { html: string } | { authorId: string };

/** Sanitized HTML cut at its author marks, in reading order; empty stretches are left out. */
export function splitAuthorMarks(html: string): AuthorMarkPiece[] {
  return html
    .split(MARK)
    .map((part, index) => (index % 2 ? { authorId: part } : { html: part.trim() }))
    .filter((piece) => "authorId" in piece || piece.html);
}

/** Ids of the profiles set into the texts, each once. */
export function authorMarkIds(texts: readonly string[]): string[] {
  return [
    ...new Set(
      texts.flatMap((html) => [...html.matchAll(MARK)].map((match) => match[1] as string)),
    ),
  ];
}

/**
 * The opening of a biography for a short card: whole sentences up to `max`
 * characters; a longer first sentence is cut at a word, with "…".
 */
export function shortBio(bio: string, max = 320): string {
  const text = bio.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const head = text.slice(0, max + 1);
  const end = [...head.matchAll(/[.!?](?= \p{Lu})/gu)]
    .map((match) => match.index + 1)
    // "Dr. Novak", "J. Novak": a short word before the dot isn't the end of a sentence.
    .filter((index) => !/(?:^| )\p{L}{1,3}\.$/u.test(head.slice(0, index)))
    .at(-1);
  if (end) return head.slice(0, end);
  const space = head.lastIndexOf(" ");
  return `${head.slice(0, space > 0 ? space : max).replace(/[,;:–-]+$/, "")}…`;
}
