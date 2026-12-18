import type { ReactNode } from "react";
import Header from "@/components/Header";
import { LegalFooter } from "@/components/PagesShell";
import { RememberedScroll } from "@/components/RememberedScroll";
import type { Messages } from "@/lib/i18n/messages";
import { getNavigation } from "@/features/navigation/queries";
import { getSiteSettings, getSocialLinks } from "@/features/site/queries";
import { captchaEnabled } from "@/lib/security/turnstile";

/**
 * Full-width page over the map (Topics, encyclopedia entries). It rises over
 * the globe while the globe shrinks into its window bottom left (AtlasGlobe);
 * "Back to Atlas" in the dark header (Header `bar`) and the window itself lead back to the
 * map, which grows to full size again. The page scrolls on its own (Back
 * returns to the same spot, RememberedScroll), the map underneath stays mounted.
 * The header stands above the scrolling part, on a dark ground of its own: stuck
 * inside it, Safari let the light page show through while scrolling fast.
 */
export async function FullPage({
  t,
  newsletter,
  children,
}: {
  t: Messages;
  newsletter: boolean;
  children: ReactNode;
}) {
  const [site, socials, nav] = await Promise.all([
    getSiteSettings(),
    getSocialLinks(),
    getNavigation(),
  ]);
  return (
    <div className="z-full-page fixed inset-0 flex animate-[full-page-in_0.6s_cubic-bezier(0.22,1,0.36,1)_backwards] flex-col bg-[var(--color-space-deep)]">
      <Header
        bar="frame"
        newsletter={newsletter}
        captcha={captchaEnabled()}
        nav={nav}
        socials={socials}
      />
      <RememberedScroll
        id="content"
        tabIndex={-1}
        className="panel-scroll relative min-h-0 flex-1 overflow-y-auto bg-[var(--color-paper)] text-[var(--color-ink)] outline-none"
      >
        {children}

        <LegalFooter
          t={t}
          width="max-w-7xl pl-clear-globe-7xl"
          copyright={site.copyright}
          links={nav.legal}
        />
        {/* Room at the end so the globe window bottom left (on phones the floating
            buttons) never covers the last lines. */}
        <div aria-hidden className="h-28 sm:h-[calc(var(--mini-globe-height)+2rem)]" />
      </RememberedScroll>
    </div>
  );
}
