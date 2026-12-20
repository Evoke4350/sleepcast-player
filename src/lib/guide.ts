// The daily guide: ten short cards, one each day Sleepcast is opened, for
// someone who asked for them (the last first-visit screen, or Settings).
//
// The cards ship with the app and the progress stays on this device: no
// email, no push, nothing sent anywhere. Not in a backup: like the analytics
// choice, it belongs to the device.
//
// A day the app isn't opened is not a card missed. The next open shows the
// next card, so there is never a pile to catch up on.

export const GUIDE_KEY = "sc-guide";

export interface GuideCard {
  /** What the card is about: the app, or sleep itself. */
  kind: "sleepcast" | "sleep";
  title: string;
  body: string;
  /** Somewhere to read more. Sleep cards point at a health service, never
   *  at Sleepcast: the card is information, not treatment. */
  link?: { label: string; href: string };
}

export const GUIDE_CARDS: readonly GuideCard[] = [
  {
    kind: "sleepcast",
    title: "Tap the moon, then put the phone down",
    body: "Sleepcast picks the episode, so there is nothing to choose and nothing to wait for. The screen can go dark straight away.",
  },
  {
    kind: "sleep",
    title: "Get up at the same time",
    body: "A steady wake-up time, weekends included, does more to settle sleep than a fixed bedtime. Go to bed when you feel sleepy.",
    link: { label: "NHS: how to fall asleep faster and sleep better", href: "https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/" },
  },
  {
    kind: "sleepcast",
    title: "A timer that outlasts you",
    body: "Pick a timer a little longer than you take to drift off, or One episode, or All night. With Learn my timer on in Settings, five timed nights are enough for Sleepcast to set it for you.",
  },
  {
    kind: "sleep",
    title: "Wind down first",
    body: "Dim the lights and leave screens alone for the last hour if you can. Caffeine late in the day and alcohol near bedtime both make sleep lighter.",
    link: { label: "NHLBI: healthy sleep habits", href: "https://www.nhlbi.nih.gov/health/sleep-deprivation/healthy-sleep-habits" },
  },
  {
    kind: "sleepcast",
    title: "Shape the shuffle",
    body: "Add shows in Podcasts and the shuffle draws from all of them. Favour what puts me under, in Settings, plays the shows you fall asleep to a bit more often.",
  },
  {
    kind: "sleep",
    title: "The room",
    body: "Cool, dark and quiet helps most people. Keeping the bed for sleep, not for work or scrolling, helps your body link it with sleeping.",
    link: { label: "NHLBI: healthy sleep habits", href: "https://www.nhlbi.nih.gov/health/sleep-deprivation/healthy-sleep-habits" },
  },
  {
    kind: "sleepcast",
    title: "In the player",
    body: "Never again takes an episode out of the shuffle for good. The speed button slows a voice down or speeds it up, and is remembered for that show.",
  },
  {
    kind: "sleep",
    title: "Awake in the night",
    body: "If you have been lying awake for a while, get up, do something quiet in dim light, and go back when you feel sleepy. Watching the clock makes it harder.",
    link: { label: "NHS: insomnia", href: "https://www.nhs.uk/conditions/insomnia/" },
  },
  {
    kind: "sleepcast",
    title: "Without signal, and on a new phone",
    body: "Keep playing without internet, in Settings, saves tonight's episodes on this device. Back up, under Your data, saves your shows and history to a file you can restore anywhere.",
  },
  {
    kind: "sleep",
    title: "If sleep stays hard",
    body: "Poor sleep for more than a few weeks, or that affects your days, is worth taking to a doctor. The usual first treatment for long-term insomnia is CBT-I, a structured programme, not a set of tips. This is the last card of the guide.",
    link: { label: "AASM: cognitive behavioural therapy for insomnia", href: "https://sleepeducation.org/patients/cognitive-behavioral-therapy/" },
  },
];

export interface GuideState {
  on: boolean;
  /** How many cards have been shown, today's included. */
  shown: number;
  /** The guide day (see guideDay) the latest card was shown on. */
  day: string | null;
  /** The guide day the card was put away on: it stays away until the next. */
  putAway: string | null;
}

const OFF: GuideState = { on: false, shown: 0, day: null, putAway: null };

/** Hours after midnight that still belong to the evening before: a night
 *  begun at 11pm and looked at again at 1am is one day, one card. */
const DAY_TURNS_AT_HOUR = 4;

/** The local day a moment belongs to, as YYYY-MM-DD, turning over at 4am. */
export function guideDay(now: Date = new Date()): string {
  const d = new Date(now.getTime() - DAY_TURNS_AT_HOUR * 60 * 60 * 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function loadGuide(): GuideState {
  try {
    const raw = localStorage.getItem(GUIDE_KEY);
    if (!raw) return OFF;
    const v = JSON.parse(raw) as Partial<GuideState>;
    const shown = Number.isInteger(v.shown) ? Math.min(Math.max(v.shown as number, 0), GUIDE_CARDS.length) : 0;
    return {
      on: v.on === true,
      shown,
      day: typeof v.day === "string" ? v.day : null,
      putAway: typeof v.putAway === "string" ? v.putAway : null,
    };
  } catch {
    return OFF;
  }
}

function save(s: GuideState): void {
  try { localStorage.setItem(GUIDE_KEY, JSON.stringify(s)); } catch { /* holds for this page */ }
}

/** Whether every card has been shown and its day has passed. */
export function guideFinished(s: GuideState, today: string): boolean {
  return s.shown >= GUIDE_CARDS.length && s.day !== today;
}

/**
 * Turn the guide on or off. Off keeps the place, so on again carries on
 * from the next card; on after the last card starts it again from the first.
 */
export function setGuideOn(on: boolean, now: Date = new Date()): GuideState {
  const s = loadGuide();
  const next: GuideState = on && guideFinished(s, guideDay(now)) ? { ...OFF, on: true } : { ...s, on };
  save(next);
  return next;
}

export interface GuideToday {
  card: GuideCard;
  /** 1-based, for "3 of 10". */
  number: number;
  /** True the first time this card is shown: the moment to count a view. */
  fresh: boolean;
}

/**
 * Today's card, moving on to the next one on the first call of a new day.
 * Null when the guide is off, finished, or put away for today.
 */
export function openGuideToday(now: Date = new Date()): GuideToday | null {
  const s = loadGuide();
  if (!s.on) return null;
  const today = guideDay(now);
  if (s.putAway === today) return null;
  if (s.day === today && s.shown > 0) {
    return { card: GUIDE_CARDS[s.shown - 1], number: s.shown, fresh: false };
  }
  if (s.shown >= GUIDE_CARDS.length) return null; // finished
  const shown = s.shown + 1;
  save({ ...s, shown, day: today, putAway: null });
  return { card: GUIDE_CARDS[shown - 1], number: shown, fresh: true };
}

/** Put today's card away. Tomorrow's still comes. */
export function putGuideAway(now: Date = new Date()): void {
  save({ ...loadGuide(), putAway: guideDay(now) });
}

/** A line for Settings on where the guide stands. */
export function guideProgress(s: GuideState, now: Date = new Date()): string {
  const total = GUIDE_CARDS.length;
  if (guideFinished(s, guideDay(now))) return `All ${total} cards shown. Turn it on again to start over.`;
  if (s.shown === 0) return `${total} cards, the first one the next time you open the Sleep screen.`;
  return `Card ${s.shown} of ${total}.`;
}
