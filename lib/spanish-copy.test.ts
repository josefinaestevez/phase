import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Spanish copy is written for Spain (see the voice guide). This only catches the slips listed here.
const LATIN_AMERICAN =
  /\b(ingres(a|á|ar|ado|ados|arlos)|agreg(a|á|ar|ado|aste)|adentro|computadora|celular)\b|no pudimos/i;

describe("Spanish copy", () => {
  it("uses Spain's forms", () => {
    const files = ["lib", "components", "app"].flatMap((root) =>
      readdirSync(root, { recursive: true, encoding: "utf8" })
        .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
        .map((file) => join(root, file))
    );
    const slips = files.flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, i) => (LATIN_AMERICAN.test(line) ? [`${file}:${i + 1}: ${line.trim()}`] : []))
    );
    expect(slips).toEqual([]);
  });
});
