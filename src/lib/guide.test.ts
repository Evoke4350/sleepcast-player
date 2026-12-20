import { describe, it, expect, beforeEach } from "vitest";
import { GUIDE_CARDS, GUIDE_KEY, guideDay, guideFinished, guideProgress, loadGuide, openGuideToday, putGuideAway, setGuideOn } from "./guide";
import { BACKUP_KEYS } from "./backup";
import { needsOnboarding } from "./onboarding";

const day = (n: number, hour = 21) => new Date(2027, 0, n, hour, 0, 0);

beforeEach(() => localStorage.clear());

describe("the cards", () => {
  it("are ten, alternating the app and sleep, ending on when to see a doctor", () => {
    expect(GUIDE_CARDS).toHaveLength(10);
    expect(GUIDE_CARDS.map((c) => c.kind)).toEqual(Array.from({ length: 10 }, (_, i) => (i % 2 ? "sleep" : "sleepcast")));
    expect(GUIDE_CARDS[9].body).toMatch(/doctor/);
  });

  it("are short enough to read at a glance", () => {
    for (const c of GUIDE_CARDS) {
      expect(c.title.length).toBeLessThanOrEqual(40);
      expect(c.body.length).toBeLessThanOrEqual(260);
    }
  });

  it("every sleep card links to a health service over https, and no app card links out", () => {
    for (const c of GUIDE_CARDS) {
      if (c.kind === "sleep") expect(c.link?.href).toMatch(/^https:\/\/(www\.nhs\.uk|www\.nhlbi\.nih\.gov|sleepeducation\.org)\//);
      else expect(c.link).toBeUndefined();
    }
  });

  it("never claim Sleepcast treats anything, and don't mention the watch", () => {
    const words = GUIDE_CARDS.map((c) => `${c.title} ${c.body}`).join(" ");
    // CBT-I is named as a treatment; Sleepcast never is.
    expect(words).not.toMatch(/Sleepcast[^.]*\b(treats?|cures?|insomnia)\b/i);
    expect(words).not.toMatch(/\b(cure|cures)\b/i);
    expect(words).not.toMatch(/watch(?!ing the clock)/i);
  });
});

describe("guideDay", () => {
  it("counts the small hours as the evening before", () => {
    expect(guideDay(new Date(2027, 0, 5, 23, 30))).toBe("2027-01-05");
    expect(guideDay(new Date(2027, 0, 6, 1, 0))).toBe("2027-01-05");
    expect(guideDay(new Date(2027, 0, 6, 4, 0))).toBe("2027-01-06");
  });
});

describe("the guide, off", () => {
  it("is off until asked for, and shows nothing", () => {
    expect(loadGuide().on).toBe(false);
    expect(openGuideToday(day(1))).toBeNull();
    expect(localStorage.getItem(GUIDE_KEY)).toBeNull();
  });

  it("a no is remembered as off", () => {
    setGuideOn(false);
    expect(loadGuide().on).toBe(false);
    expect(openGuideToday(day(1))).toBeNull();
  });

  it("damaged storage reads as off", () => {
    localStorage.setItem(GUIDE_KEY, "{not json");
    expect(loadGuide()).toEqual({ on: false, shown: 0, day: null, putAway: null });
    localStorage.setItem(GUIDE_KEY, JSON.stringify({ on: "yes", shown: 99 }));
    expect(loadGuide()).toMatchObject({ on: false, shown: 10 });
  });
});

describe("the guide, on", () => {
  beforeEach(() => { setGuideOn(true, day(1)); });

  it("shows the first card on the first open, fresh once", () => {
    expect(openGuideToday(day(1))).toEqual({ card: GUIDE_CARDS[0], number: 1, fresh: true });
    expect(openGuideToday(day(1))).toEqual({ card: GUIDE_CARDS[0], number: 1, fresh: false });
  });

  it("the same card all evening and into the small hours", () => {
    openGuideToday(day(1, 22));
    expect(openGuideToday(new Date(2027, 0, 2, 1, 30))).toMatchObject({ number: 1, fresh: false });
  });

  it("the next card the next day", () => {
    openGuideToday(day(1));
    expect(openGuideToday(day(2))).toMatchObject({ card: GUIDE_CARDS[1], number: 2, fresh: true });
  });

  it("days away are not cards missed: the next open shows the next card", () => {
    openGuideToday(day(1));
    expect(openGuideToday(day(9))).toMatchObject({ number: 2, fresh: true });
  });

  it("put away: gone for today, back with the next card tomorrow", () => {
    openGuideToday(day(1));
    putGuideAway(day(1));
    expect(openGuideToday(day(1))).toBeNull();
    expect(openGuideToday(day(2))).toMatchObject({ number: 2, fresh: true });
  });

  it("off keeps the place; on again carries on", () => {
    openGuideToday(day(1));
    openGuideToday(day(2));
    setGuideOn(false, day(3));
    expect(openGuideToday(day(3))).toBeNull();
    setGuideOn(true, day(4));
    expect(openGuideToday(day(4))).toMatchObject({ number: 3, fresh: true });
  });

  it("ends after the tenth card, and says so", () => {
    for (let d = 1; d <= 10; d++) expect(openGuideToday(day(d))).toMatchObject({ number: d, fresh: true });
    expect(guideFinished(loadGuide(), guideDay(day(10)))).toBe(false); // the last card's own day
    expect(openGuideToday(day(10))).toMatchObject({ number: 10, fresh: false });
    expect(openGuideToday(day(11))).toBeNull();
    expect(guideFinished(loadGuide(), guideDay(day(11)))).toBe(true);
    expect(guideProgress(loadGuide(), day(11))).toMatch(/All 10 cards shown/);
  });

  it("on again after the end starts over", () => {
    for (let d = 1; d <= 10; d++) openGuideToday(day(d));
    setGuideOn(false, day(11));
    setGuideOn(true, day(12));
    expect(openGuideToday(day(12))).toMatchObject({ number: 1, fresh: true });
  });

  it("says where it stands", () => {
    expect(guideProgress(loadGuide(), day(1))).toMatch(/^10 cards, the first one/);
    openGuideToday(day(1));
    openGuideToday(day(2));
    expect(guideProgress(loadGuide(), day(2))).toBe("Card 2 of 10.");
  });
});

describe("where it lives", () => {
  it("is not in a backup: it belongs to the device", () => {
    expect((BACKUP_KEYS as readonly string[]).includes(GUIDE_KEY)).toBe(false);
  });

  it("does not make a first visit look like an old user", () => {
    // needsOnboarding treats any "sleepcast2." key as earlier use.
    expect(GUIDE_KEY.startsWith("sleepcast2.")).toBe(false);
    expect(needsOnboarding()).toBe(true);
  });
});
