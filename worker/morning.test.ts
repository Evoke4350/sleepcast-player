// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { morning, MAX_BODY, type Brief, type MorningDeps } from "./morning";

const brief: Brief = {
  app: "sleepcast", version: 1, date: "2026-12-11", tz: "America/Los_Angeles",
  usual: { nights: 9, medianMin: 18, fastestMin: 7 },
  lastNight: { date: "2026-12-10", startedAt: "23:05", timerMin: 45, endedVia: "ranOut", timeToSleepMin: 31, restarted: false, touches: 2, driftedOffTo: "Drift Off", playedMin: 45, rested: 3, youSaid: null, watch: { asleepMin: 412, wakings: 3, awakeMin: 14, fellAsleep: "23:36", woke: "06:48", toSleepMin: 31 } },
  recent: [{ date: "2026-12-09", timeToSleepMin: 12, show: "Drift Off", rested: 4, timerMin: 45, touches: 0, wakings: 1 }],
  shows: [{ title: "Drift Off", nights: 5, medianMin: 14, credit: 7 }],
  timer: { pickedMin: 45, learnedMin: 40, learning: true },
  comparison: null, wakes: null, companion: "Luna",
};
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://sleepcast.pro/api/morning", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers });
function deps(over: Partial<MorningDeps> = {}): MorningDeps {
  return { allow: async () => true, write: vi.fn(async () => ({ headline: "Slower than usual", lines: ["Last night took 31 minutes against your usual 18."] })), ...over };
}

describe("morning", () => {
  it("writes a note from a brief", async () => {
    const d = deps();
    const r = await morning(post(brief), d);
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(body.headline).toBe("Slower than usual");
    expect(body.lines).toHaveLength(1);
    expect(body.date).toBe("2026-12-11");
    expect(d.write).toHaveBeenCalledWith(brief);
  });

  it("a left-out field counts as null, as Swift sends it", async () => {
    const { comparison, wakes, ...rest } = brief;
    const { watch, rested, youSaid, ...night } = brief.lastNight!;
    const d = deps();
    const r = await morning(post({ ...rest, lastNight: night, timer: { pickedMin: 45, learning: false } }), d);
    expect(r.status).toBe(200);
  });

  it("carries a question and extra data, bounded", async () => {
    const d = deps();
    const r = await morning(post({ ...brief, question: "Why was Tuesday slow?", extra: "Tuesday: 41 minutes to sleep, 6 touches." }), d);
    expect(r.status).toBe(200);
    expect(d.write).toHaveBeenCalledWith(expect.objectContaining({ question: "Why was Tuesday slow?" }));
    expect((await morning(post({ ...brief, question: "x".repeat(301) }), d)).status).toBe(400);
    expect((await morning(post({ ...brief, extra: "x".repeat(6001) }), d)).status).toBe(400);
  });

  it("only POST, and only when set up", async () => {
    expect((await morning(new Request("https://sleepcast.pro/api/morning"), deps())).status).toBe(405);
    expect((await morning(post(brief), deps({ write: undefined }))).status).toBe(503);
  });

  it("rate-limits before reading the body", async () => {
    const d = deps({ allow: async () => false });
    const r = await morning(post(brief), d);
    expect(r.status).toBe(429);
    expect(d.write).not.toHaveBeenCalled();
  });

  it("refuses what isn't a bounded brief", async () => {
    const d = deps();
    expect((await morning(post("{nope"), d)).status).toBe(400);
    expect((await morning(post({ ...brief, app: "other" }), d)).status).toBe(400);
    expect((await morning(post({ ...brief, recent: Array(15).fill(brief.recent[0]) }), d)).status).toBe(400);
    expect((await morning(post({ ...brief, lastNight: { ...brief.lastNight, driftedOffTo: "x".repeat(121) } }), d)).status).toBe(400);
    expect((await morning(post(brief, { "Content-Length": String(MAX_BODY + 1) }), d)).status).toBe(413);
    expect(d.write).not.toHaveBeenCalled();
  });

  it("a decline is a quiet 502, not a note", async () => {
    const r = await morning(post(brief), deps({ write: async () => ({ refused: "general_harms" }) }));
    expect(r.status).toBe(502);
    expect((await r.json()).error).toBe("no note this morning");
  });

  it("nothing is cached", async () => {
    const r = await morning(post(brief), deps());
    expect(r.headers.get("Cache-Control")).toBe("no-store");
  });
});
