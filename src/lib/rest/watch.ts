// Sleep from the watch: what is left of it.
//
// Sleepcast once took Apple Watch sleep through an iPhone Shortcut, in a
// link (#watch=…) or from the clipboard, and matched it to the nights. That
// import is gone. Nights it matched keep what it wrote (detector "hr",
// watchSleptAfterMs, watchSleep; see types.ts) and are still read as the
// measurement they were, by the learned timer and the detector's tuning.
//
// Here: recognising a Shortcut that still opens its link, so the Health
// data in it can be taken out of the address bar unread, and the figures
// for a stored night's stages.

import type { SleepStage, SleepStretch } from "./types";

/** Whether the page was opened by the retired watch Shortcut (#watch=…). */
export function isRetiredWatchLink(hash: string): boolean {
  return hash.startsWith("#watch=");
}

/** Said once to someone whose Shortcut still runs. */
export const RETIRED_WATCH_NOTE = "Sleepcast no longer takes sleep from your watch. Nothing was read from the link, and you can delete the Shortcut.";

export interface WatchSummary {
  /** Asleep, every stage together. */
  asleepMs: number;
  byStage: Partial<Record<SleepStage, number>>;
  /** The first asleep stretch's start and the last one's end, ms from night start. */
  fellAsleepMs: number;
  wokeMs: number;
  /** Awake between falling asleep and waking: how long, and how many times. */
  awakeMs: number;
  wakings: number;
  /** Whether the watch told the stages apart (Core, Deep, REM), or only
   *  asleep from awake, as older watches do. */
  staged: boolean;
}

/** The figures for a night's stages; null with no sleep in them. */
export function summarizeStages(stretches: readonly SleepStretch[]): WatchSummary | null {
  const asleep = stretches.filter((s) => s.stage !== "awake");
  if (!asleep.length) return null;
  const fellAsleepMs = asleep[0].from;
  const wokeMs = asleep[asleep.length - 1].to;
  const byStage: Partial<Record<SleepStage, number>> = {};
  let awakeMs = 0;
  let wakings = 0;
  for (const s of stretches) {
    const len = s.to - s.from;
    if (s.stage === "awake") {
      if (s.from >= fellAsleepMs && s.to <= wokeMs) {
        awakeMs += len;
        wakings++;
      }
      continue;
    }
    byStage[s.stage] = (byStage[s.stage] ?? 0) + len;
  }
  return {
    asleepMs: asleep.reduce((t, s) => t + s.to - s.from, 0),
    byStage,
    fellAsleepMs,
    wokeMs,
    awakeMs,
    wakings,
    staged: asleep.some((s) => s.stage === "core" || s.stage === "deep" || s.stage === "rem"),
  };
}
