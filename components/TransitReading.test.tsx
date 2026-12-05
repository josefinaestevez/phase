import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { readingSnapshotSchema } from "@/lib/journal";
import TransitReading from "./TransitReading";

it("shows 29° in the natal list and transit cards when a saved reading contains 30°", () => {
  const sun = { planet: "Sun", longitude: 329.999, sign: "Aquarius", degreeInSign: 30 };
  const moon = { planet: "Moon", longitude: 329.98, sign: "Aquarius", degreeInSign: 30 };
  const reading = readingSnapshotSchema.parse({
    version: 1,
    transits: [{
      id: "Moon-conjunction-Sun",
      transitPlanet: "Moon",
      natalPlanet: "Sun",
      aspect: { type: "conjunction", orb: 0 },
      intensity: "strong",
      label: "Moon conjunct natal Sun",
      description: "Make time to reflect.",
      transitPosition: moon,
      natalPosition: sun,
    }],
    natalPositions: [sun],
    birthTimeKnown: false,
  });

  const html = renderToStaticMarkup(<TransitReading {...reading} />);

  expect(html).toContain("Aquarius 29° → Aquarius 29°");
  expect(html.match(/Aquarius 29°/g)).toHaveLength(3);
  expect(html).not.toContain("Aquarius 30°");
});
