import { COOKIE_CONSENT_KEY, DENIED, GRANTED, type AnalyticsConsent } from "@/config/cookies";

const GA_ID = "G-D8XZ92MJQY";
const CLARITY_ID = "ztexqdxuqd";
const GA_DISABLED = `ga-disable-${GA_ID}` as const;
const CHANGE_EVENT = "atlas:analytics-consent";
type Clarity = ((...args: unknown[]) => void) & { q?: unknown[][] };
type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: Clarity;
  [GA_DISABLED]?: boolean;
};

let fallback: AnalyticsConsent | null = null;
let tagsLoaded = false;

export function readAnalyticsConsent(): AnalyticsConsent | null {
  try {
    const value = localStorage.getItem(COOKIE_CONSENT_KEY);
    return fallback ?? (value === GRANTED || value === DENIED ? value : null);
  } catch {
    return fallback;
  }
}

export function saveAnalyticsConsent(choice: AnalyticsConsent) {
  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, choice);
    fallback = null;
  } catch {
    fallback = choice;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeToConsent(callback: () => void) {
  const syncTabs = (event: StorageEvent) => {
    if (event.key === COOKIE_CONSENT_KEY || event.key === null) callback();
  };
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", syncTabs);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", syncTabs);
  };
}

function googleConsent(analytics: AnalyticsConsent) {
  return {
    analytics_storage: analytics,
    ad_storage: DENIED,
    ad_user_data: DENIED,
    ad_personalization: DENIED,
  };
}

function loadScript(src: string) {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.append(script);
}

function clearAnalyticsCookies() {
  const labels = location.hostname.split(".");
  const domains = labels.slice(0, -1).map((_, index) => labels.slice(index).join("."));
  for (const name of ["_ga", `_ga_${GA_ID.slice(2)}`, "_clck", "_clsk"]) {
    const expired = `${name}=; Max-Age=0; Path=/`;
    document.cookie = expired;
    for (const domain of domains) document.cookie = `${expired}; Domain=${domain}`;
  }
}

export function applyAnalyticsConsent(choice: AnalyticsConsent | null) {
  const browser = window as AnalyticsWindow;
  if (!browser.gtag) {
    const layer = (browser.dataLayer ??= []);
    browser.gtag = function () {
      // eslint-disable-next-line prefer-rest-params -- The Google tag consumes the arguments object.
      layer.push(arguments);
    };
    browser.gtag("consent", "default", googleConsent(DENIED));
  }

  if (choice !== GRANTED && tagsLoaded) {
    browser[GA_DISABLED] = true;
    browser.gtag("consent", "update", googleConsent(DENIED));
    browser.clarity?.("consentv2", { analytics_Storage: DENIED, ad_Storage: DENIED });
    clearAnalyticsCookies();
    // Discard the active recorder. The new document reads the stored denial and never loads it.
    location.reload();
    return;
  }

  if (choice !== GRANTED || tagsLoaded) return;
  tagsLoaded = true;
  browser.gtag("consent", "update", googleConsent(GRANTED));
  browser.gtag("js", new Date());
  browser.gtag("config", GA_ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  loadScript(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`);

  const clarity: Clarity = (...args) => (clarity.q ??= []).push(args);
  browser.clarity = clarity;
  clarity("consentv2", { analytics_Storage: GRANTED, ad_Storage: DENIED });
  loadScript(`https://www.clarity.ms/tag/${CLARITY_ID}`);
}
