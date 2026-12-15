/** Browser storage for an explicit choice. The old notice dismissal used a different key. */
export const COOKIE_CONSENT_KEY = "atlas:analytics-consent:v1";
export const COOKIE_SETTINGS_ID = "cookie-settings";
export const GRANTED = "granted";
export const DENIED = "denied";
export type AnalyticsConsent = typeof GRANTED | typeof DENIED;
