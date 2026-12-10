import { describe, expect, it } from "vitest";
import { afterEdit } from "./field-errors";

describe("afterEdit", () => {
  const noTimezone = { invalidField: "birthPlace", birthPlaceError: "noTimezone" } as const;

  it.each(["birthPlace", "birthTime"] as const)("clears a missing timezone when the reader changes %s", (field) => {
    expect(afterEdit(noTimezone, field)).toEqual({ invalidField: null });
  });

  it("keeps a missing timezone when only the date changes", () => {
    expect(afterEdit(noTimezone, "birthDate")).toEqual(noTimezone);
  });

  it("clears a future date when the place changes", () => {
    expect(afterEdit({ invalidField: "birthDate", birthDateError: "future" }, "birthPlace")).toEqual({
      invalidField: null,
    });
  });

  it("keeps a too-early date when the place changes", () => {
    const errors = { invalidField: "birthDate", birthDateError: "tooEarly" } as const;
    expect(afterEdit(errors, "birthPlace")).toEqual(errors);
  });

  it("keeps a rejected place without a reason when the time changes", () => {
    expect(afterEdit({ invalidField: "birthPlace" }, "birthTime")).toEqual({ invalidField: "birthPlace" });
  });
});
