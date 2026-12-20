import { describe, it, expect } from "vitest";
import type { RestNight, SleepStage } from "./types";
import { isRetiredWatchLink, RETIRED_WATCH_NOTE, summarizeStages } from "./watch";
import { believableOnsetMs } from "./ledger";
import { learnedTimer } from "./learned-timer";
import { currentParams, watchCaughtFalsePositives } from "./calibrate";
import { DEFAULT_PARAMS } from "./detector";

const MIN = 60_000;
const START = Date.parse("2026-10-22T23:00:00-07:00");

/** A night as the import left it: the watch's onset in place of the
 *  detector's 12-minute guess, which is kept beside it. */
function watched(onsetMin: number | null, over: Partial<RestNight> = {}): RestNight {
  const onset = onsetMin === null ? null : onsetMin * MIN;
  const slept = onset !== null && onset <= 45 * MIN ? onset : null;
  return {
    startedAt: START, timerMinutes: 45, endedVia: "ranOut", sleptAtMs: slept, timeToSleepMs: slept,
    interactions: 1, detector: "hr", playedMs: 45 * MIN, watchSleptAfterMs: onset, appSleptAtMs: 12 * MIN, ...over,
  };
}

describe("the retired Shortcut link", () => {
  it("is recognised by its #watch=, whatever follows", () => {
    expect(isRetiredWatchLink("#watch=2026-10-22T23%3A04%7CCore")).toBe(true);
    expect(isRetiredWatchLink("#watch=")).toBe(true);
    expect(isRetiredWatchLink("")).toBe(false);
    expect(isRetiredWatchLink("#settings")).toBe(false);
    expect(isRetiredWatchLink("#notwatch=1")).toBe(false);
  });

  it("says nothing was read", () => {
    expect(RETIRED_WATCH_NOTE).toMatch(/no longer/);
    expect(RETIRED_WATCH_NOTE).toMatch(/Nothing was read/);
  });
});

// Nights matched before the import was removed are still in people's
// ledgers, and still count as the measurement they were.
describe("nights the watch already measured", () => {
  it("time to sleep comes from the watch, with no detector floor", () => {
    expect(believableOnsetMs(watched(2))).toBe(2 * MIN);
  });

  it("the learned timer learns from them, even nights that outlasted the timer", () => {
    const nights = [20, 25, 30, 35, 90].map((m, i) => watched(m, { startedAt: START + i * 86_400_000 }));
    const t = learnedTimer(nights);
    expect(t).not.toBeNull();
    // 75th percentile of 20,25,30,35,90 = 35, + 10 margin = 45.
    expect(t!.minutes).toBe(45);
    expect(t!.usualMs).toBe(30 * MIN);
  });

  it("they still grade the detector: each night it called slept that the watch didn't halves alpha", () => {
    const caught = watched(null);
    const agreed = watched(14);
    expect(watchCaughtFalsePositives([caught, agreed, caught])).toBe(2);
    expect(currentParams(null, [caught, agreed, caught]).alpha).toBeCloseTo(DEFAULT_PARAMS.alpha / 4);
    expect(currentParams(null, [agreed]).alpha).toBe(DEFAULT_PARAMS.alpha);
  });
});

describe("summarizeStages", () => {
  const st = (from: number, to: number, stage: SleepStage) => ({ from: from * MIN, to: to * MIN, stage });
  it("asleep time by stage, and the wakings between falling asleep and waking", () => {
    const sum = summarizeStages([st(0, 15, "awake"), st(15, 60, "core"), st(60, 70, "awake"), st(70, 100, "deep"), st(100, 105, "awake"), st(105, 140, "rem"), st(140, 150, "awake")]);
    expect(sum).toEqual({
      asleepMs: 110 * MIN,
      byStage: { core: 45 * MIN, deep: 30 * MIN, rem: 35 * MIN },
      fellAsleepMs: 15 * MIN,
      wokeMs: 140 * MIN,
      awakeMs: 15 * MIN,
      wakings: 2,
      staged: true,
    });
  });
  it("unstaged from an older watch; null with no sleep", () => {
    expect(summarizeStages([st(0, 60, "asleep")])?.staged).toBe(false);
    expect(summarizeStages([st(0, 60, "awake")])).toBeNull();
  });
});
