import { describe, expect, it } from "vitest";
import { confirmLeave, leaveFailed, setLeaveGuard } from "./leave-guard";

describe("leave guard", () => {
  it("allows leaving when no guard is set", async () => {
    await expect(confirmLeave()).resolves.toBe(true);
  });

  it("asks the registered guard, and stops asking once it's removed", async () => {
    const remove = setLeaveGuard({ ask: () => Promise.resolve(false) });
    await expect(confirmLeave()).resolves.toBe(false);
    remove();
    await expect(confirmLeave()).resolves.toBe(true);
  });

  it("keeps a newer guard when an older one is removed", async () => {
    const removeOld = setLeaveGuard({ ask: () => Promise.resolve(true) });
    const removeNew = setLeaveGuard({ ask: () => Promise.resolve(false) });
    removeOld();
    await expect(confirmLeave()).resolves.toBe(false);
    removeNew();
  });

  it("tells the guard when an agreed leave didn't happen", () => {
    let aborted = false;
    const remove = setLeaveGuard({ ask: () => Promise.resolve(true), abort: () => (aborted = true) });
    leaveFailed();
    expect(aborted).toBe(true);
    remove();
  });
});
