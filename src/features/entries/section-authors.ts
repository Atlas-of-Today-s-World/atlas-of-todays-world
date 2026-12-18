import type { Encyclopedia, EntryAuthor } from "./types";

/**
 * Authors whose bio stands at the end of an entry. A profile set into a
 * chapter's text (lib/text/author-marks) isn't repeated there. Once any is,
 * the lead author isn't listed either (the editor can set their profile into
 * the text too), so an entry with every co-author at their section has no list.
 *
 * Compared by name: a preview's profiles come without an id or address.
 */
export function authorsAtEnd(
  item: Pick<Encyclopedia, "authorProfile" | "coauthors" | "sectionAuthors">,
): EntryAuthor[] {
  if (!item.authorProfile) return [];
  const placed = new Set(Object.values(item.sectionAuthors).map((author) => author.name));
  if (!placed.size) return [item.authorProfile, ...item.coauthors];
  return item.coauthors.filter((author) => !placed.has(author.name));
}
