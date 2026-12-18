/**
 * Measures of the "Chapters" tile grid of a topic's chapters
 * (DossierExplorer, tiles that open a panel). A place's topics are rows by
 * theme now (ThemeTopics, 2026-10-16), no longer this grid.
 */

/** Heading of a tile section ("Chapters", "Learn more"). */
export const DOSSIER_HEADING =
  "font-display text-[26px] font-semibold tracking-tight sm:text-[30px]";

/**
 * One grid of four equal columns on wide screens: chapters fill three, a
 * topic's resource column the fourth.
 */
export const DOSSIER_GAP = "gap-3";

/** Height of a chapter tile. */
export const SUBTOPIC_HEIGHT = "h-30 sm:h-36";

/** The chapter tiles' own grid: two columns on phones, three from `sm`. */
export const SUBTOPIC_GRID = "mt-5 grid grid-cols-2 sm:grid-cols-3";
