import { describe, expect, it, vi } from "vitest";
import { shareFile } from "./download";

const blob = new Blob(["{}"], { type: "application/json" });

describe("shareFile", () => {
  it("is false where the share sheet can't take files", async () => {
    expect(await shareFile(blob, "a.json", {} as Navigator)).toBe(false);
    const nav = { canShare: () => false, share: vi.fn() } as unknown as Navigator;
    expect(await shareFile(blob, "a.json", nav)).toBe(false);
    expect((nav.share as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled();
  });

  it("shares the file by name and type", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const nav = { canShare: () => true, share } as unknown as Navigator;
    expect(await shareFile(blob, "sleepcast-backup.json", nav)).toBe(true);
    const files = share.mock.calls[0][0].files as File[];
    expect(files[0].name).toBe("sleepcast-backup.json");
    expect(files[0].type).toBe("application/json");
  });

  it("treats a dismissed sheet as done, and a failure as not", async () => {
    const dismissed = { canShare: () => true, share: vi.fn().mockRejectedValue(Object.assign(new Error("x"), { name: "AbortError" })) } as unknown as Navigator;
    expect(await shareFile(blob, "a.json", dismissed)).toBe(true);
    const failed = { canShare: () => true, share: vi.fn().mockRejectedValue(new Error("nope")) } as unknown as Navigator;
    expect(await shareFile(blob, "a.json", failed)).toBe(false);
  });
});
