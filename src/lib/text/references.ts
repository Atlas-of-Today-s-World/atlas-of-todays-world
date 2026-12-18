/** A heading "References" (h2–h4), as the sanitizer writes it. */
const HEADING = /<h([2-4])[^>]*>References<\/h\1>/gi;

/**
 * Splits a chapter's sanitized HTML at its closing "References" heading, so the
 * page can fold the list away. `references` is what follows the heading; a rule
 * right above the heading goes with it. null = no such section, or another
 * heading comes after it (then it isn't the end of the text and stays there).
 */
export function splitReferences(html: string): { body: string; references: string | null } {
  const heading = [...html.matchAll(HEADING)].at(-1);
  if (!heading) return { body: html, references: null };
  const references = html.slice(heading.index + heading[0].length).trim();
  if (!references || /<h[2-4][\s>]/i.test(references)) return { body: html, references: null };
  const body = html.slice(0, heading.index).trimEnd();
  return { body: body.replace(/<hr ?\/?>$/i, "").trimEnd(), references };
}
