import { describe, expect, it } from "vitest";
import { journalCopy, saveHelp } from "@/lib/journal-copy";

describe("Save reading help", () => {
  it("mentions the summary only when summaries can be asked for", () => {
    expect(saveHelp("en", true)).toContain("any summary and explanations shown");
    expect(saveHelp("es", true)).toContain("el resumen y las explicaciones que aparezcan");
    expect(saveHelp("en", false)).not.toMatch(/summary/i);
    expect(saveHelp("es", false)).not.toMatch(/resumen/i);
  });
});

describe("deleting a reading", () => {
  it("names the reading in the row action and the confirmation", () => {
    const reading = "December 5, 2026 at 2:30 PM · Alex";
    expect(journalCopy.en.deleteRow(reading)).toBe(`Delete reading from ${reading}`);
    expect(journalCopy.en.confirmDeleteBody(reading)).toContain(`from ${reading} will be deleted`);
    expect(journalCopy.es.deleteRow("5 de diciembre de 2026, 14:30")).toBe(
      "Eliminar la lectura del 5 de diciembre de 2026, 14:30"
    );
    expect(journalCopy.es.confirmDeleteBody("5 de diciembre de 2026")).toContain("No se puede deshacer");
  });
});
