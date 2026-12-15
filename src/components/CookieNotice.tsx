"use client";

import { Cookie } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import Link from "@/components/i18n/Link";
import { useMessages } from "@/components/i18n/LocaleProvider";
import { COOKIE_SETTINGS_ID, DENIED, GRANTED, type AnalyticsConsent } from "@/config/cookies";
import { routes } from "@/config/routes";
import {
  applyAnalyticsConsent,
  readAnalyticsConsent,
  saveAnalyticsConsent,
  subscribeToConsent,
} from "@/lib/analytics-consent";
import { useHydrated } from "@/lib/use-hydrated";

const serverSnapshot = () => null;
const useConsent = () =>
  useSyncExternalStore(subscribeToConsent, readAnalyticsConsent, serverSnapshot);

function ConsentButtons({ choice }: { choice: AnalyticsConsent | null }) {
  const t = useMessages().cookies;
  const hydrated = useHydrated();
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {([DENIED, GRANTED] as const).map((option) => (
        <button
          key={option}
          type="button"
          disabled={!hydrated}
          aria-pressed={choice === option}
          onClick={() => saveAnalyticsConsent(option)}
          className="min-h-(--touch-min) rounded-full border border-white/40 px-4 text-[13px] font-semibold text-white transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none aria-pressed:bg-white aria-pressed:text-[var(--color-ink)]"
        >
          {option === GRANTED ? t.accept : t.reject}
        </button>
      ))}
    </div>
  );
}

export function CookieNotice({ track = true }: { track?: boolean }) {
  const t = useMessages().cookies;
  const choice = useConsent();
  useEffect(() => {
    if (track) applyAnalyticsConsent(readAnalyticsConsent());
  }, [choice, track]);

  if (choice) return null;
  return (
    <section
      aria-label={t.label}
      data-print="hide"
      data-cookie-notice=""
      className="glass z-notice fixed inset-x-4 bottom-4 mx-auto max-w-md rounded-2xl p-4 text-white shadow-2xl shadow-black/50"
    >
      <div className="flex items-start gap-3">
        <Cookie aria-hidden className="mt-0.5 size-5 shrink-0 text-[var(--color-gold)]" />
        <p className="text-[13px] leading-relaxed text-white/85">
          {t.text}{" "}
          <Link
            href={`${routes.privacy}#${COOKIE_SETTINGS_ID}`}
            prefetchOnIntent
            className="font-medium text-white underline underline-offset-2 hover:text-[var(--color-gold-light)]"
          >
            {t.privacy}
          </Link>
        </p>
      </div>
      <ConsentButtons choice={choice} />
    </section>
  );
}

export function CookieSettings() {
  const t = useMessages().cookies;
  const choice = useConsent();
  return (
    <section id={COOKIE_SETTINGS_ID} className="mt-8 scroll-mt-24">
      <h2>{t.settings}</h2>
      <p>{t.details}</p>
      <p aria-live="polite">
        {choice === GRANTED ? t.enabled : choice === DENIED ? t.disabled : t.undecided}
      </p>
      <ConsentButtons choice={choice} />
    </section>
  );
}
