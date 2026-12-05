import { describe, expect, it } from "vitest";
import { saveHelp } from "@/lib/journal-copy";

describe("Save reading help", () => {
  it("mentions the summary only while the day summary is shown", () => {
    expect(saveHelp("en", false)).not.toMatch(/summary/i);
    expect(saveHelp("en", true)).toContain("any summary shown");
    expect(saveHelp("es", false)).not.toMatch(/resumen/i);
    expect(saveHelp("es", true)).toContain("el resumen, si aparece");
  });
});
