import { describe, expect, it } from "vitest";
import { confirmLeave, setLeaveGuard } from "./leave-guard";

describe("leave guard", () => {
  it("allows leaving when no guard is set", async () => {
    await expect(confirmLeave()).resolves.toBe(true);
  });

  it("asks the registered guard, and stops asking once it's removed", async () => {
    const remove = setLeaveGuard(() => Promise.resolve(false));
    await expect(confirmLeave()).resolves.toBe(false);
    remove();
    await expect(confirmLeave()).resolves.toBe(true);
  });

  it("keeps a newer guard when an older one is removed", async () => {
    const removeOld = setLeaveGuard(() => Promise.resolve(true));
    const removeNew = setLeaveGuard(() => Promise.resolve(false));
    removeOld();
    await expect(confirmLeave()).resolves.toBe(false);
    removeNew();
  });
});
