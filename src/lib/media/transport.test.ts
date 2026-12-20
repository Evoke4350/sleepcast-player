import { describe, expect, test } from "vitest";
import { clockFollows, isPlayingThrough, mediaTransport, playbackStatus, rearmsWatchdogOnTap, staysPausedOnNext } from "./transport";

describe("isPlayingThrough", () => {
  test("not paused, with data ahead", () => {
    expect(isPlayingThrough({ paused: false, readyState: 3 })).toBe(true);
    expect(isPlayingThrough({ paused: false, readyState: 2 })).toBe(false);
    expect(isPlayingThrough({ paused: true, readyState: 4 })).toBe(false);
  });
});

describe("mediaTransport", () => {
  test("paused, playing through, or buffering", () => {
    expect(mediaTransport({ paused: true, readyState: 4, seeking: false })).toBe("paused");
    expect(mediaTransport({ paused: false, readyState: 4, seeking: false })).toBe("playing");
    expect(mediaTransport({ paused: false, readyState: 1, seeking: false })).toBe("buffering");
    expect(mediaTransport({ paused: false, readyState: 4, seeking: true })).toBe("buffering");
  });
});

describe("rearmsWatchdogOnTap", () => {
  test("only for an unplayed episode that is not already buffering", () => {
    expect(rearmsWatchdogOnTap(false, "paused")).toBe(true);
    expect(rearmsWatchdogOnTap(false, "buffering")).toBe(false);
    expect(rearmsWatchdogOnTap(true, "paused")).toBe(false);
  });
});

describe("clockFollows", () => {
  test("the timer runs only while sound plays, and holds while it is awaited", () => {
    expect(clockFollows("playing")).toBe("run");
    expect(clockFollows("buffering")).toBe("hold");
  });
  test("a pause is left to whoever paused", () => {
    expect(clockFollows("paused")).toBe("leave");
  });
  test("a stalled element holds the timer, a loading one too", () => {
    expect(clockFollows(mediaTransport({ paused: false, readyState: 2, seeking: false }))).toBe("hold");
    expect(clockFollows(mediaTransport({ paused: false, readyState: 0, seeking: false }))).toBe("hold");
  });
});

describe("staysPausedOnNext", () => {
  test("a night the listener paused stays paused", () => {
    expect(staysPausedOnNext({ paused: true, ended: false }, false)).toBe(true);
  });
  test("a playing night plays the next one", () => {
    expect(staysPausedOnNext({ paused: false, ended: false }, false)).toBe(false);
  });
  test("paused by the app, or by the episode ending, is not the listener's pause", () => {
    expect(staysPausedOnNext({ paused: true, ended: false }, true)).toBe(false);
    expect(staysPausedOnNext({ paused: true, ended: true }, false)).toBe(false);
  });
});

describe("playbackStatus", () => {
  test("nothing to say while playing, or paused by the listener", () => {
    expect(playbackStatus("playing", true, null)).toBeNull();
    expect(playbackStatus("playing", true, "skipped")).toBeNull();
    expect(playbackStatus("paused", true, null)).toBeNull();
    expect(playbackStatus("paused", false, "skipped")).toBeNull();
  });
  test("a first load reads as loading, a later stall as buffering", () => {
    expect(playbackStatus("buffering", false, null)).toEqual({ text: "Loading…", busy: true });
    expect(playbackStatus("buffering", true, null)).toEqual({ text: "Buffering…", busy: true });
  });
  test("a failed episode says so while the next one loads", () => {
    expect(playbackStatus("buffering", false, "skipped")?.text).toMatch(/wouldn't play/);
  });
  test("held for the network or refused by the browser asks for a tap", () => {
    expect(playbackStatus("paused", true, "offline")).toEqual({ text: "No connection. Tap play to try again.", busy: false });
    expect(playbackStatus("paused", false, "refused")).toEqual({ text: "Tap play to start the sound.", busy: false });
  });
  test("a retry under way reads as loading, whatever came before", () => {
    expect(playbackStatus("buffering", false, "offline")?.text).toBe("Loading…");
  });
});
