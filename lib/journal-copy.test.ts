import { describe, expect, it } from "vitest";
import { journalCopy } from "@/lib/journal-copy";

describe("Save reading help", () => {
  it("mentions the summary saved with the reading", () => {
    expect(journalCopy.en.saveHelp).toContain("any summary shown");
    expect(journalCopy.es.saveHelp).toContain("el resumen, si aparece");
  });
});

describe("deleting a reading", () => {
  it("names the reading in the row action and the confirmation", () => {
    const reading = "December 5, 2026 at 2:30 PM · Alex";
    expect(journalCopy.en.deleteRow(reading)).toBe(`Delete reading from ${reading}`);
    expect(journalCopy.en.confirmDeleteBody(reading)).toContain(`from ${reading} will be deleted`);
    expect(journalCopy.es.deleteRow("5 de diciembre de 2026, 14:30")).toBe("Eliminar la lectura del 5 de diciembre de 2026, 14:30");
    expect(journalCopy.es.confirmDeleteBody("5 de diciembre de 2026")).toContain("No se puede deshacer");
  });
});
