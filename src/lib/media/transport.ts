// What a media element is doing, the one rule for every audio player.

/** HTMLMediaElement.HAVE_FUTURE_DATA: playing, not just loading. */
const HAVE_FUTURE_DATA = 3;

/** An element playing through, not just asked to: not paused, and with
 *  data ahead (`paused` alone turns false the moment play() is called). */
export function isPlayingThrough(el: { paused: boolean; readyState: number }): boolean {
  return !el.paused && el.readyState >= HAVE_FUTURE_DATA;
}

/** Paused; playing through; or asked to play but not moving (loading,
 *  stalled, seeking), which is buffering. */
export function mediaTransport(el: { paused: boolean; readyState: number; seeking: boolean }): "paused" | "playing" | "buffering" {
  if (el.paused) return "paused";
  return isPlayingThrough(el) && !el.seeking ? "playing" : "buffering";
}

/**
 * Whether a request for sound re-times the watchdog. An episode that has never
 * made a sound gets its watchdog timed from this tap rather than from its load
 * or an earlier refused tap: a refusal sits the episode at paused, and a
 * working tap minutes later otherwise read as a stall the moment it began
 * buffering. Not while it is already buffering: repeated taps on a hung
 * stream would then postpone the watchdog forever. And never once it has
 * played, or a slow 2am rebuffer after a mid-night resume would condemn it.
 */
export function rearmsWatchdogOnTap(played: boolean, transport: ReturnType<typeof mediaTransport>): boolean {
  return !played && transport !== "buffering";
}

export type Transport = ReturnType<typeof mediaTransport>;

/**
 * What the sleep timer does for a transport. It runs only while sound is
 * actually playing, and holds while the element is asked to play but is not
 * moving (a first load, a stall, a seek): minutes of silence spent waiting on
 * a slow server are not minutes of the night, and a timer that ran out over
 * them was recorded as a night slept through. Paused is left alone: whoever
 * paused (the listener, a network hold, a refused autoplay) froze the clock
 * themselves, and only sound thaws it.
 */
export function clockFollows(transport: Transport): "run" | "hold" | "leave" {
  return transport === "playing" ? "run" : transport === "buffering" ? "hold" : "leave";
}

/**
 * Whether Next loads the following episode without playing it. A night the
 * listener paused stays paused: Next used to start the new episode aloud.
 * Not when the app did the pausing (a refused autoplay, a hold for the
 * network that began while playing), where the tap is a request for sound,
 * and not for an element that is paused only because its episode ended.
 */
export function staysPausedOnNext(el: { paused: boolean; ended: boolean }, pausedByApp: boolean): boolean {
  return el.paused && !el.ended && !pausedByApp;
}

/** Why nothing is sounding, when it is not the listener's own pause:
 *  held for a dropped network, autoplay refused by the browser, or the last
 *  episode failed and another is being tried. */
export type PlaybackTrouble = "offline" | "refused" | "skipped";

export interface PlaybackStatus {
  text: string;
  /** Something is under way (a spinner), as against waiting for a tap. */
  busy: boolean;
}

/**
 * What to say while no sound is coming, or null when there is nothing to
 * say (playing, or paused by the listener). `played`: whether this episode
 * has sounded yet, which tells a first load from a stall.
 */
export function playbackStatus(transport: Transport, played: boolean, trouble: PlaybackTrouble | null): PlaybackStatus | null {
  if (transport === "playing") return null;
  if (transport === "paused") {
    if (trouble === "offline") return { text: "No connection. Tap play to try again.", busy: false };
    if (trouble === "refused") return { text: "Tap play to start the sound.", busy: false };
    return null;
  }
  if (trouble === "skipped") return { text: "That episode wouldn't play. Trying another…", busy: true };
  return { text: played ? "Buffering…" : "Loading…", busy: true };
}
