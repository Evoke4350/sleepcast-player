import { describe, it, expect, beforeEach } from "vitest";
import { startAnalytics, noteGuideOptIn, noteGuideCard, CONSENT_KEY } from "./analytics";
import { AGE_KEY } from "./age";

const events = () =>
  (window.dataLayer ?? []).map((a) => Array.from(a as IArguments)).filter((a) => a[0] === "event");

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(AGE_KEY, "ok");
  delete window.gtag;
  delete window.dataLayer;
  document.head.innerHTML = "";
});

describe("guide events", () => {
  it("with analytics accepted: the opt-in and where it came from, the card and its number", () => {
    localStorage.setItem(CONSENT_KEY, "granted");
    startAnalytics();
    noteGuideOptIn("onboarding");
    noteGuideCard(3);
    expect(events()).toEqual([
      ["event", "guide_opt_in", { source: "onboarding" }],
      ["event", "guide_card_viewed", { card_number: 3 }],
    ]);
  });

  it("declined or not yet chosen: nothing sent, nothing loaded", () => {
    noteGuideOptIn("settings");
    noteGuideCard(1);
    localStorage.setItem(CONSENT_KEY, "denied");
    noteGuideOptIn("settings");
    noteGuideCard(1);
    expect(window.dataLayer).toBeUndefined();
    expect(document.querySelectorAll("script").length).toBe(0);
  });

  it("a gtag on the page without the stored accept is not consent", () => {
    const calls: unknown[][] = [];
    window.gtag = (...args: unknown[]) => { calls.push(args); };
    noteGuideOptIn("settings");
    noteGuideCard(2);
    expect(calls).toEqual([]);
  });
});
