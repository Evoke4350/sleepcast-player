// Google Analytics, only with consent.
//
// Nothing of Google's loads until the visitor accepts the banner: not the
// script, not a cookieless ping. That is what the privacy page promises
// ("analytics is off until you accept"). Consent Mode's "advanced" setup,
// which loads gtag.js at once with storage denied, would still send pings
// for visitors who declined.
//
// Run from PlayerLayout as a script Astro processes: Astro's CSP hashes only
// those, and blocked the is:inline versions this replaces, so analytics and
// the banner never ran. gtag.js's host is allowed in astro.config.mjs.

import { storedAge } from "./age";

export const GA_ID = "G-DPQWL1XFMD";
export const CONSENT_KEY = "sc-consent";
const GTAG_SRC = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;

type Consent = "granted" | "denied";

export function storedConsent(): Consent | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/** Load gtag.js and start measuring. Once per page. */
export function startAnalytics(doc: Document = document): void {
  if (window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  // gtag.js reads `arguments` objects off the dataLayer, not arrays.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
  window.gtag("js", new Date());
  window.gtag("config", GA_ID);
  const s = doc.createElement("script");
  s.async = true;
  s.src = GTAG_SRC;
  doc.head.appendChild(s);
}

/** The banner on a first visit, analytics after an accept, and the privacy
 *  page's "change your choice". */
export function initConsent(doc: Document = document): void {
  const consent = storedConsent();
  // Nothing, not even the question, until the age screen is passed (see
  // age.ts): it runs this again once it is.
  const ageOk = storedAge() === "ok";
  if (consent === "granted" && ageOk) startAnalytics(doc);

  const banner = doc.getElementById("sc-consent");
  if (banner && consent === null && ageOk && banner.hidden) {
    banner.hidden = false;
    const choose = (v: Consent) => {
      try { localStorage.setItem(CONSENT_KEY, v); } catch { /* the choice holds for this page */ }
      banner.hidden = true;
      if (v === "granted") startAnalytics(doc);
    };
    doc.getElementById("sc-accept")?.addEventListener("click", () => choose("granted"));
    doc.getElementById("sc-decline")?.addEventListener("click", () => choose("denied"));
  }

  // Withdrawing is as easy as giving: forget the choice and ask again. A
  // reload, so a gtag.js already running stops.
  const status = doc.getElementById("sc-consent-status");
  if (status) status.textContent = consent === "granted" ? "You allowed analytics." : consent === "denied" ? "You turned analytics off." : "You haven't chosen yet.";
  doc.getElementById("sc-consent-reset")?.addEventListener("click", () => {
    try { localStorage.removeItem(CONSENT_KEY); } catch { /* ignore */ }
    // First, or gtag.js writes its session cookie back as the page unloads.
    window.gtag?.("consent", "update", { analytics_storage: "denied" });
    clearGaCookies(doc);
    location.reload();
  });
}

/** Google Analytics' own cookies (_ga, _ga_<id>), set on the site's domain. */
export function clearGaCookies(doc: Document = document): void {
  const host = doc.location?.hostname ?? "";
  for (const part of doc.cookie.split(";")) {
    const name = part.split("=")[0].trim();
    if (!name.startsWith("_ga")) continue;
    for (const domain of ["", `; domain=${host}`, `; domain=.${host}`]) {
      doc.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
    }
  }
}

// The one conversion: the first time a night's audio actually sounds on this
// device. No parameters: not the show, not the episode, not the mode.
export const FIRST_PLAYBACK_EVENT = "first_sleep_playback";
export const FIRST_PLAYBACK_KEY = "sc-first-playback-sent";

/** Whether an event may be sent: analytics accepted and running. A gtag
 *  without the stored accept is not enough (inside sleepcast.pro, window.gtag
 *  could be the host's). */
function analyticsOn(): boolean {
  return storedConsent() === "granted" && typeof window.gtag === "function";
}

// For a browser that can't write the marker: once per page at least.
let firstPlaybackSent = false;

/**
 * Sound has started. Sends first_sleep_playback once per device, and only
 * with analytics accepted. Without it nothing is sent and nothing is marked,
 * so someone who allows analytics later is counted at their next night.
 */
export function noteSleepPlayback(): void {
  if (firstPlaybackSent) return;
  try {
    if (!analyticsOn()) return;
    if (localStorage.getItem(FIRST_PLAYBACK_KEY)) {
      firstPlaybackSent = true;
      return;
    }
    firstPlaybackSent = true;
    // Marked before sending: a doubled "playing" can't send twice.
    try { localStorage.setItem(FIRST_PLAYBACK_KEY, "1"); } catch { /* once per page, then */ }
    window.gtag!("event", FIRST_PLAYBACK_EVENT);
  } catch {
    // Measuring must never touch the night.
  }
}

/** Watch the night's audio element: "playing" is the browser saying sound
 *  has started. A rejected play(), a stall or an error never raises it.
 *  Returns the undo. */
export function watchFirstSleepPlayback(audio: EventTarget): () => void {
  const onPlaying = () => noteSleepPlayback();
  audio.addEventListener("playing", onPlaying);
  return () => audio.removeEventListener("playing", onPlaying);
}

/** Tests only: forget what this page has sent. */
export function resetFirstPlaybackForTests(): void {
  firstPlaybackSent = false;
}

// The daily guide (lib/guide.ts): that it was asked for, and which card
// number was shown. Never a card's words.
export const GUIDE_OPT_IN_EVENT = "guide_opt_in";
export const GUIDE_CARD_EVENT = "guide_card_viewed";

/** The guide was turned on, from the first-visit screens or Settings. */
export function noteGuideOptIn(source: "onboarding" | "settings"): void {
  try {
    if (analyticsOn()) window.gtag!("event", GUIDE_OPT_IN_EVENT, { source });
  } catch { /* measuring must never touch the app */ }
}

/** A guide card was shown for the first time: its number, 1 to 10. */
export function noteGuideCard(number: number): void {
  try {
    if (analyticsOn()) window.gtag!("event", GUIDE_CARD_EVENT, { card_number: number });
  } catch { /* measuring must never touch the app */ }
}
