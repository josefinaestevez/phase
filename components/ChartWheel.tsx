import type { ChartView, HouseSystem, ZodiacSign } from "@/types";
import { ZODIAC_SIGNS } from "@/lib/zodiac";
import { ASPECT_STROKES, NODE_SYMBOLS, PLANET_SYMBOLS, SIGN_SYMBOLS } from "@/lib/symbols";
import { spreadLongitudes } from "@/lib/natal/wheel";
import { forwardArc } from "@/lib/natal/angles";

export const SIZE = 400;
export const PADDING = 16; // room for the AC/MC labels outside the outer ring
export const C = SIZE / 2;
export const R_OUTER = 192;
export const R_SIGNS = 162; // inner edge of the zodiac ring
const R_PLANETS = 138;
const R_HOUSE_NUMBERS = 104;
const R_INNER = 92; // aspect lines live inside this circle
const GLYPH_SEPARATION = 9; // degrees between planet glyphs

/** Element colours for the sign glyphs: fire, earth, air, water. */
const ELEMENT_CLASSES = [
  "fill-element-fire/70",
  "fill-element-earth/70",
  "fill-element-air/70",
  "fill-element-water/70",
];

/**
 * The chart wheel. Decorative: every value it shows is also in the lists
 * next to it, so it carries a short text alternative rather than the data.
 *
 * Orientation follows the usual convention: the Ascendant on the left and the
 * zodiac running counter-clockwise. Without a birth time there is no
 * Ascendant, so 0° Aries is placed on the left instead.
 */
/** Systems whose cusps 1/4/7/10 are the Ascendant, IC, Descendant and Midheaven. */
export const QUADRANT_SYSTEMS: HouseSystem[] = ["placidus", "koch", "porphyry", "regiomontanus"];

export default function ChartWheel({ chart, label }: { chart: ChartView; label: string }) {
  const left = chart.angles?.ascendant ?? 0;

  const { point, line } = wheelProjection(left);

  // Planets and the two lunar nodes share the glyph ring, so they are spread together.
  const bodies = [
    ...chart.planets.map((p) => ({
      key: p.planet,
      longitude: p.longitude,
      symbol: `${PLANET_SYMBOLS[p.planet]}\uFE0E`,
      retrograde: p.retrograde,
      node: false,
    })),
    ...[chart.nodes.north, chart.nodes.south].map((n) => ({
      key: n.node,
      longitude: n.longitude,
      symbol: NODE_SYMBOLS[n.node],
      retrograde: false,
      node: true,
    })),
  ];
  const glyphLongitudes = spreadLongitudes(
    bodies.map((b) => b.longitude),
    GLYPH_SEPARATION
  );
  const cusps = chart.houses?.cusps ?? [];
  const quadrant = chart.houses != null && QUADRANT_SYSTEMS.includes(chart.houses.system);
  const byPlanet = new Map(chart.planets.map((p) => [p.planet, p.longitude]));

  return (
    <svg
      viewBox={`${-PADDING} ${-PADDING} ${SIZE + 2 * PADDING} ${SIZE + 2 * PADDING}`}
      role="img"
      aria-label={label}
      className="mx-auto block h-auto w-full max-w-md select-none font-sans"
    >
      <ZodiacRing point={point} line={line} />
      <circle cx={C} cy={C} r={R_INNER} className="fill-none stroke-arcana-accent/15" />

      {/* House cusps and numbers */}
      {cusps.map((cusp, i) => {
        const next = cusps[(i + 1) % 12];
        const middle = cusp + forwardArc(cusp, next) / 2;
        const number = point(middle, R_HOUSE_NUMBERS);
        // In Whole Sign and Equal houses cusps 1/4/7/10 are not (all) the angles.
        const angular = i % 3 === 0 && quadrant;
        return (
          <g key={i}>
            <line
              {...line(cusp, R_INNER, R_SIGNS)}
              className={angular ? "stroke-arcana-parchment/40" : "stroke-arcana-accent/20"}
            />
            <text
              x={number.x}
              y={number.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={10}
              className="fill-arcana-mist/80"
            >
              {i + 1}
            </text>
          </g>
        );
      })}

      {/* Ascendant and Midheaven axes */}
      {chart.angles && (
        <g className="fill-arcana-parchment/80" fontSize={10}>
          <line {...line(chart.angles.ascendant, R_INNER, R_OUTER)} className="stroke-arcana-parchment/70" />
          <line {...line(chart.angles.midheaven, R_INNER, R_OUTER)} className="stroke-arcana-parchment/70" />
          <AxisLabel at={point(chart.angles.ascendant, R_OUTER + 2)} text="AC" />
          <AxisLabel at={point(chart.angles.midheaven, R_OUTER + 2)} text="MC" />
        </g>
      )}

      {/* Aspect lines between the true planet positions */}
      {chart.aspects.map(({ id, planetA, planetB, aspect }) => {
        const a = point(byPlanet.get(planetA)!, R_INNER);
        const b = point(byPlanet.get(planetB)!, R_INNER);
        return (
          <line
            key={id}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            strokeWidth={aspect.orb <= 2 ? 1.4 : 0.8}
            className={`${ASPECT_STROKES[aspect.type]} opacity-60`}
          />
        );
      })}

      {/* Planets and nodes: a tick at the exact degree, the glyph spread out if crowded */}
      {bodies.map((body, i) => {
        const glyph = point(glyphLongitudes[i], R_PLANETS);
        const leader = { ...point(body.longitude, R_SIGNS - 6), to: point(glyphLongitudes[i], R_PLANETS + 11) };
        return (
          <g key={body.key}>
            <line {...line(body.longitude, R_SIGNS - 6, R_SIGNS)} className="stroke-arcana-parchment/80" />
            <line x1={leader.x} y1={leader.y} x2={leader.to.x} y2={leader.to.y} className="stroke-arcana-accent/20" />
            {/* Backdrop so cusp and axis lines don't run through the glyph */}
            <circle cx={glyph.x} cy={glyph.y} r={10} className="fill-arcana-ink" />
            <text
              x={glyph.x}
              y={glyph.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={body.node ? 15 : 17}
              className={body.node ? "fill-arcana-mist" : "fill-arcana-parchment"}
            >
              {body.symbol}
            </text>
            {body.retrograde && (
              <text x={glyph.x + 9} y={glyph.y + 8} fontSize={8} textAnchor="middle" className="fill-arcana-mist/70">
                ℞
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

type Projection = ReturnType<typeof wheelProjection>;

/** Screen positions for ecliptic longitudes, with `left` (the Ascendant, or 0° Aries) at 9 o'clock. */
export function wheelProjection(left: number) {
  // Counter-clockwise from 9 o'clock.
  const point = (longitude: number, radius: number) => {
    const theta = ((180 + longitude - left) * Math.PI) / 180;
    return { x: C + radius * Math.cos(theta), y: C - radius * Math.sin(theta) };
  };
  const line = (longitude: number, r1: number, r2: number) => {
    const a = point(longitude, r1);
    const b = point(longitude, r2);
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  };
  return { point, line };
}

/** The outer zodiac ring: sign boundaries, glyphs and degree ticks, on a filled disc. */
export function ZodiacRing({ point, line }: Projection) {
  return (
    <>
      <circle cx={C} cy={C} r={R_OUTER} className="fill-arcana-accent/[0.03] stroke-arcana-accent/30" />
      <circle cx={C} cy={C} r={R_SIGNS} className="fill-arcana-ink stroke-arcana-accent/30" />
      {ZODIAC_SIGNS.map((sign: ZodiacSign, i) => {
        const glyph = point(i * 30 + 15, (R_OUTER + R_SIGNS) / 2);
        return (
          <g key={sign}>
            <line {...line(i * 30, R_SIGNS, R_OUTER)} className="stroke-arcana-accent/25" />
            <text
              x={glyph.x}
              y={glyph.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={15}
              className={ELEMENT_CLASSES[i % 4]}
            >
              {SIGN_SYMBOLS[sign]}
            </text>
          </g>
        );
      })}
      {/* Degree ticks every 10° */}
      {Array.from({ length: 36 }, (_, i) => (
        <line key={i} {...line(i * 10, R_SIGNS, R_SIGNS + 4)} className="stroke-arcana-accent/25" />
      ))}
    </>
  );
}

export function AxisLabel({ at, text }: { at: { x: number; y: number }; text: string }) {
  // Nudge the label outward so it sits just beyond the outer ring.
  const dx = at.x - C;
  const dy = at.y - C;
  const length = Math.hypot(dx, dy) || 1;
  return (
    <text
      x={C + (dx / length) * (length + 8)}
      y={C + (dy / length) * (length + 8)}
      textAnchor="middle"
      dominantBaseline="central"
      className="font-medium"
    >
      {text}
    </text>
  );
}
