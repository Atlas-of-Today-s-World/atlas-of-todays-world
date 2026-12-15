import { COOKIE_CONSENT_KEY, DENIED, GRANTED } from "@/config/cookies";

/** Fixed inline code, hashed for the nonce CSP (lib/security/csp.ts). */
export const PRE_PAINT_CODE = `try{if(${JSON.stringify([GRANTED, DENIED])}.includes(localStorage.getItem(${JSON.stringify(COOKIE_CONSENT_KEY)})))document.documentElement.setAttribute("data-cookie-choice","")}catch(e){}`;

export const PRE_PAINT_HASH = "sha256-hr+MPGys2WmlXxcU6yTsan7BTxHHRNnyrBDFmSZ3h5c=";
