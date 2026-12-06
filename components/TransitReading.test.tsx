import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { readingSnapshotSchema } from "@/lib/journal";
import TransitReading from "./TransitReading";

it("puts an h2 between the page heading and the transit cards' h3 titles", () => {
  const sun = { planet: "Sun", longitude: 300, sign: "Aquarius", degreeInSign: 0 };
  const reading = readingSnapshotSchema.parse({
    version: 1,
    transits: [
      {
        id: "Moon-conjunction-Sun",
        transitPlanet: "Moon",
        natalPlanet: "Sun",
        aspect: { type: "conjunction", orb: 0 },
        intensity: "strong",
        label: "Moon conjunct natal Sun",
        description: "Make time to reflect.",
        transitPosition: { ...sun, planet: "Moon" },
        natalPosition: sun,
      },
    ],
    natalPositions: [sun],
    birthTimeKnown: false,
  });

  const html = renderToStaticMarkup(<TransitReading {...reading} />);
  const levels = [...html.matchAll(/<h([1-6])[ >]/g)].map((match) => Number(match[1]));

  // Under the page's h1: an h2 first, and never more than one level deeper than the last heading.
  expect(levels[0]).toBe(2);
  expect(levels).toContain(3);
  levels.forEach((level, index) => {
    if (index > 0) expect(level - levels[index - 1]).toBeLessThanOrEqual(1);
  });
});

it("shows 29° in the natal list and transit cards when a saved reading contains 30°", () => {
  const sun = { planet: "Sun", longitude: 329.999, sign: "Aquarius", degreeInSign: 30 };
  const moon = { planet: "Moon", longitude: 329.98, sign: "Aquarius", degreeInSign: 30 };
  const reading = readingSnapshotSchema.parse({
    version: 1,
    transits: [
      {
        id: "Moon-conjunction-Sun",
        transitPlanet: "Moon",
        natalPlanet: "Sun",
        aspect: { type: "conjunction", orb: 0 },
        intensity: "strong",
        label: "Moon conjunct natal Sun",
        description: "Make time to reflect.",
        transitPosition: moon,
        natalPosition: sun,
      },
    ],
    natalPositions: [sun],
    birthTimeKnown: false,
  });

  const html = renderToStaticMarkup(<TransitReading {...reading} />);

  expect(html).toContain("Aquarius 29° → Aquarius 29°");
  expect(html.match(/Aquarius 29°/g)).toHaveLength(3);
  expect(html).not.toContain("Aquarius 30°");
});

it("marks the natal Moon and transits to it as approximate without a birth time, and leaves the note to the notice", () => {
  const sun = { planet: "Sun", longitude: 300, sign: "Aquarius", degreeInSign: 0 };
  const moon = { planet: "Moon", longitude: 100, sign: "Cancer", degreeInSign: 10 };
  const transit = (natal: typeof sun) => ({
    id: `Mars-square-${natal.planet}`,
    transitPlanet: "Mars",
    natalPlanet: natal.planet,
    aspect: { type: "square", orb: 1 },
    intensity: "strong",
    label: `Mars square natal ${natal.planet}`,
    description: "Pause before reacting.",
    transitPosition: { ...sun, planet: "Mars" },
    natalPosition: natal,
  });
  const reading = readingSnapshotSchema.parse({
    version: 1,
    transits: [transit(moon), transit(sun)],
    natalPositions: [sun, moon],
    birthTimeKnown: false,
  });

  const html = renderToStaticMarkup(<TransitReading {...reading} />);
  // One badge on the transit to the Moon, one mark on the natal Moon; none for the Sun.
  expect(html.match(/≈<\/span>/g)).toHaveLength(2);
  expect(html).toContain("Approximate");
  expect(html).toContain("approximate, depends on the birth time");
  expect(html).toContain("results marked ≈");

  expect(renderToStaticMarkup(<TransitReading {...reading} timeNoticeShown />)).not.toContain("results marked ≈");
  const known = renderToStaticMarkup(<TransitReading {...reading} birthTimeKnown />);
  expect(known).not.toContain("≈");
  expect(known).toContain("All positions are precise.");
});
