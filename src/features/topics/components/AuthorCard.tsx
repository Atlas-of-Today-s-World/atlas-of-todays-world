import Link from "@/components/i18n/Link";
import { kickerVariants } from "@/components/atlas/kicker";
import { routes } from "@/config/routes";
import type { EntryAuthor } from "@/features/entries/types";
import { cn } from "@/lib/cn";
import { format } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/request";
import { PHOTO_WIDTH } from "@/lib/images";
import { cssBackgroundImage } from "@/lib/security/urls";
import { shortBio } from "@/lib/text/author-marks";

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

/** Short profile at the section its author wrote: photo, name, the opening of the bio. */
export async function AuthorCard({ author }: { author: EntryAuthor }) {
  const t = (await getT()).article;
  return (
    <aside
      aria-label={format(t.aboutAuthor, { name: author.name })}
      className="my-5 flex gap-4 rounded-xl border border-[var(--color-line)] bg-white p-4"
    >
      <AuthorPhoto author={author} className="size-14" />
      <div className="min-w-0">
        <p className={kickerVariants()}>{t.sectionAuthor}</p>
        <p className="font-display mt-1 text-[15px] leading-snug font-bold text-[var(--color-ink)]">
          {author.name}
        </p>
        {author.bio ? (
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--color-ink-soft)]">
            {shortBio(author.bio)}
          </p>
        ) : null}
        {author.slug ? (
          <Link
            href={routes.author(author.slug)}
            rel="author"
            aria-label={format(t.fullProfileOf, { name: author.name })}
            className="-mb-2 inline-flex min-h-(--touch-min) items-center text-[13px] font-medium text-[var(--color-link)] hover:underline"
          >
            {t.fullProfile}
          </Link>
        ) : null}
      </div>
    </aside>
  );
}
