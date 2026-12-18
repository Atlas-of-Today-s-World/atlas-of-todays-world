import { ChevronDown } from "lucide-react";
import { kickerVariants } from "@/components/atlas/kicker";
import { SafeHtml } from "@/components/atlas/SafeHtml";
import type { EntryAuthor } from "@/features/entries/types";
import { cn } from "@/lib/cn";
import { format } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/request";
import { PHOTO_WIDTH } from "@/lib/images";
import { cssBackgroundImage } from "@/lib/security/urls";
import { shortBio } from "@/lib/text/author-marks";
import { CHEVRON, SUMMARY } from "./collapsible";

/** An author's round photo (`className` = its size); nothing without one. */
export async function AuthorPhoto({
  author,
  className,
}: {
  author: EntryAuthor;
  className: string;
}) {
  const image = cssBackgroundImage(author.photo, PHOTO_WIDTH.avatar);
  if (!image) return null;
  const t = (await getT()).article;
  return (
    <span
      role="img"
      aria-label={format(t.photoOf, { name: author.name })}
      className={cn("shrink-0 rounded-full bg-cover bg-center", className)}
      style={{ backgroundImage: image }}
    />
  );
}

/** What stands behind an author's bio: the positionality statement and selected works. */
export async function AuthorBackground({ author }: { author: EntryAuthor }) {
  const t = (await getT()).article;
  return (
    <>
      {author.positionality ? (
        <>
          <h3 className={`mt-5 ${kickerVariants()}`}>{t.positionality}</h3>
          <p className="mt-2 text-[13.5px] leading-relaxed whitespace-pre-line text-[var(--color-ink-soft)]">
            {author.positionality}
          </p>
        </>
      ) : null}
      {author.worksHtml ? (
        <>
          <h3 className={`mt-5 ${kickerVariants()}`}>{t.selectedWorks}</h3>
          <SafeHtml
            className="prose-atlas prose-compact mt-2 text-[13.5px] text-[var(--color-ink-soft)]"
            html={author.worksHtml}
          />
        </>
      ) : null}
    </>
  );
}

/**
 * Short profile at the section its author wrote: photo, name, the opening of
 * the bio. "Full profile" unfolds the whole bio in its place, with the
 * positionality statement and works — the reader stays in the text.
 */
export async function AuthorCard({ author }: { author: EntryAuthor }) {
  const t = (await getT()).article;
  const opening = shortBio(author.bio);
  const folded = opening !== author.bio.trim() || author.positionality || author.worksHtml;
  return (
    <aside
      aria-label={format(t.aboutAuthor, { name: author.name })}
      className="group/card my-5 flex gap-4 rounded-xl border border-[var(--color-line)] bg-white p-4"
    >
      <AuthorPhoto author={author} className="size-14" />
      <div className="min-w-0 flex-1">
        <p className={kickerVariants()}>{t.sectionAuthor}</p>
        <p className="font-display mt-1 text-[15px] leading-snug font-bold text-[var(--color-ink)]">
          {author.name}
        </p>
        {opening ? (
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--color-ink-soft)] group-has-[details[open]]/card:hidden">
            {opening}
          </p>
        ) : null}
        {folded ? (
          <details className="group -mb-2">
            <summary
              aria-label={format(t.fullProfileOf, { name: author.name })}
              className={SUMMARY}
            >
              {t.fullProfile}
              <ChevronDown aria-hidden className={CHEVRON} />
            </summary>
            <div className="pb-3">
              <p className="text-[13.5px] leading-relaxed whitespace-pre-line text-[var(--color-ink-soft)]">
                {author.bio}
              </p>
              <AuthorBackground author={author} />
            </div>
          </details>
        ) : null}
      </div>
    </aside>
  );
}
