import { describe, it, expect, beforeEach } from "vitest";
import {
  startAnalytics, initConsent, noteSleepPlayback, watchFirstSleepPlayback, resetFirstPlaybackForTests,
  CONSENT_KEY, FIRST_PLAYBACK_EVENT, FIRST_PLAYBACK_KEY,
} from "./analytics";
import { AGE_KEY } from "./age";

/** Every gtag("event", ...) call queued for Google, as plain arrays. */
const events = () =>
  (window.dataLayer ?? []).map((a) => Array.from(a as IArguments)).filter((a) => a[0] === "event");
const gtagScripts = () => document.querySelectorAll('script[src^="https://www.googletagmanager.com/gtag/js"]').length;

/** Analytics accepted and running, as after the banner's accept. */
function accept() {
  localStorage.setItem(CONSENT_KEY, "granted");
  startAnalytics();
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(AGE_KEY, "ok");
  delete window.gtag;
  delete window.dataLayer;
  document.head.innerHTML = "";
  document.body.innerHTML = "";
  resetFirstPlaybackForTests();
});

describe("first_sleep_playback", () => {
  it("is named first_sleep_playback", () => {
    expect(FIRST_PLAYBACK_EVENT).toBe("first_sleep_playback");
  });

  describe("successful and failed playback", () => {
    it("sound starting sends it, with no parameters at all", () => {
      accept();
      const audio = document.createElement("audio");
      watchFirstSleepPlayback(audio);
      audio.dispatchEvent(new Event("playing"));
      expect(events()).toEqual([["event", "first_sleep_playback"]]);
      expect(localStorage.getItem(FIRST_PLAYBACK_KEY)).toBe("1");
    });

    it("asking to play is not playing: play, loadstart, waiting, stalled send nothing", () => {
      accept();
      const audio = document.createElement("audio");
      watchFirstSleepPlayback(audio);
      for (const ev of ["play", "loadstart", "loadedmetadata", "canplay", "waiting", "stalled", "pause"]) {
        audio.dispatchEvent(new Event(ev));
      }
      expect(events()).toEqual([]);
      expect(localStorage.getItem(FIRST_PLAYBACK_KEY)).toBeNull();
    });

    it("a failed load sends nothing, and the next episode that sounds is the first", () => {
      accept();
      const audio = document.createElement("audio");
      watchFirstSleepPlayback(audio);
      audio.dispatchEvent(new Event("play"));
      audio.dispatchEvent(new Event("error"));
      expect(events()).toEqual([]);
      expect(localStorage.getItem(FIRST_PLAYBACK_KEY)).toBeNull();
      audio.dispatchEvent(new Event("playing"));
      expect(events()).toHaveLength(1);
    });

    it("stops watching when the player goes", () => {
      accept();
      const audio = document.createElement("audio");
      watchFirstSleepPlayback(audio)();
      audio.dispatchEvent(new Event("playing"));
      expect(events()).toEqual([]);
    });
  });

  describe("once per device", () => {
    it("every later episode, resume and stall recovery: still one", () => {
      accept();
      const audio = document.createElement("audio");
      watchFirstSleepPlayback(audio);
      for (let i = 0; i < 5; i++) audio.dispatchEvent(new Event("playing"));
      expect(events()).toHaveLength(1);
    });

    it("a later visit: the marker holds across page loads", () => {
      accept();
      noteSleepPlayback();
      expect(events()).toHaveLength(1);
      // A new page: fresh module state, fresh gtag, same localStorage.
      resetFirstPlaybackForTests();
      delete window.gtag;
      delete window.dataLayer;
      startAnalytics();
      noteSleepPlayback();
      expect(events()).toEqual([]);
    });

    it("two players on one page: one event", () => {
      accept();
      const a = document.createElement("audio");
      const b = document.createElement("audio");
      watchFirstSleepPlayback(a);
      watchFirstSleepPlayback(b);
      a.dispatchEvent(new Event("playing"));
      b.dispatchEvent(new Event("playing"));
      expect(events()).toHaveLength(1);
    });

    it("a browser that can't write the marker: once per page, not once per episode", () => {
      accept();
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = () => { throw new Error("quota"); };
      try {
        noteSleepPlayback();
        noteSleepPlayback();
      } finally {
        Storage.prototype.setItem = setItem;
      }
      expect(events()).toHaveLength(1);
    });
  });

  describe("consent", () => {
    it("no choice yet: nothing sent, nothing loaded, nothing marked", () => {
      initConsent();
      noteSleepPlayback();
      expect(window.dataLayer).toBeUndefined();
      expect(gtagScripts()).toBe(0);
      expect(localStorage.getItem(FIRST_PLAYBACK_KEY)).toBeNull();
    });

    it("declined: nothing sent, nothing loaded, nothing marked", () => {
      localStorage.setItem(CONSENT_KEY, "denied");
      initConsent();
      noteSleepPlayback();
      expect(window.dataLayer).toBeUndefined();
      expect(gtagScripts()).toBe(0);
      expect(localStorage.getItem(FIRST_PLAYBACK_KEY)).toBeNull();
    });

    it("a gtag on the page without the stored accept is not consent", () => {
      // Inside sleepcast.pro, window.gtag may be the host's.
      const calls: unknown[][] = [];
      window.gtag = (...args: unknown[]) => { calls.push(args); };
      noteSleepPlayback();
      localStorage.setItem(CONSENT_KEY, "denied");
      noteSleepPlayback();
      expect(calls).toEqual([]);
    });

    it("accepted but under the age screen: analytics never started, so nothing is sent", () => {
      localStorage.setItem(CONSENT_KEY, "granted");
      localStorage.removeItem(AGE_KEY);
      initConsent();
      noteSleepPlayback();
      expect(window.dataLayer).toBeUndefined();
      expect(localStorage.getItem(FIRST_PLAYBACK_KEY)).toBeNull();
    });

    it("allowed later: the next night that sounds is counted, once", () => {
      localStorage.setItem(CONSENT_KEY, "denied");
      const audio = document.createElement("audio");
      watchFirstSleepPlayback(audio);
      audio.dispatchEvent(new Event("playing"));
      expect(window.dataLayer).toBeUndefined();
      accept();
      audio.dispatchEvent(new Event("playing"));
      audio.dispatchEvent(new Event("playing"));
      expect(events()).toEqual([["event", "first_sleep_playback"]]);
    });

    it("withdrawn after it was sent: not sent again on a later accept", () => {
      accept();
      noteSleepPlayback();
      localStorage.removeItem(CONSENT_KEY); // "Change your choice"
      resetFirstPlaybackForTests();
      delete window.gtag;
      delete window.dataLayer;
      accept();
      noteSleepPlayback();
      expect(events()).toEqual([]);
    });
  });
});
