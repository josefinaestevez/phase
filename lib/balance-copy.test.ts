import { describe, expect, it } from "vitest";
import { balanceCopy } from "./balance-copy";

describe("balanceCopy", () => {
  it("words what dominates together in both languages", () => {
    expect(balanceCopy.en.togetherDominant(["Water"], ["Fixed"])).toBe(
      "Together, the two lean most toward water signs and fixed signs."
    );
    expect(balanceCopy.en.togetherDominant(["Fire", "Air"], ["Mutable"])).toBe(
      "Together, the two lean most toward fire and air signs and mutable signs."
    );
    expect(balanceCopy.es.togetherDominant(["Agua"], ["Fija"])).toBe(
      "En conjunto, las dos se inclinan sobre todo hacia signos de agua y signos fijos."
    );
    expect(balanceCopy.es.togetherDominant(["Fuego", "Aire"], ["Cardinal", "Mutable"])).toBe(
      "En conjunto, las dos se inclinan sobre todo hacia signos de fuego y aire y signos cardinales y mutables."
    );
  });

  it("words what one has and the other lacks, with Spanish gender", () => {
    expect(balanceCopy.en.plenty("Ana", "fire", "Leo")).toBe("Ana has plenty of fire, which Leo has little of.");
    expect(balanceCopy.es.plenty("Ana", "water", "Leo")).toBe("Ana tiene mucha agua, y Leo poca.");
    expect(balanceCopy.es.plenty("Ana", "air", "Leo")).toBe("Ana tiene mucho aire, y Leo poco.");
    expect(balanceCopy.en.nothingIn("Leo", ["air", "water"])).toBe("Leo has nothing in air or water.");
    expect(balanceCopy.es.nothingIn("Leo", ["earth"])).toBe("Leo no tiene nada en tierra.");
  });
});
