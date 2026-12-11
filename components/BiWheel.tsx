import type { Aspect, ChartView, Planet } from "@/types";
import { ASPECT_STROKES, PLANET_SYMBOLS } from "@/lib/symbols";
import { spreadLongitudes } from "@/lib/natal/wheel";
import { forwardArc } from "@/lib/natal/angles";
import {
  AxisLabel,
  C,
  PADDING,
  QUADRANT_SYSTEMS,
  R_OUTER,
  R_SIGNS,
  SIZE,
  ZodiacRing,
  wheelProjection,
} from "@/components/ChartWheel";

const R_MID = 124; // between the outer chart's ring and the inner chart's ring
const R_OUTER_RING = 143;
const R_INNER_RING = 105;
const R_HOUSE_NUMBERS = 80;
const R_INNER = 68; // aspect lines between the two charts live inside this circle
const OUTER_SEPARATION = 8; // degrees between glyphs in the outer ring
const INNER_SEPARATION = 10; // the inner ring is smaller, so its glyphs need more degrees

type Body = { key: string; longitude: number; symbol: string; retrograde: boolean; angle: boolean };

/** An aspect between a planet of the outer chart and one of the inner chart, drawn as a line. */
export interface BiWheelAspect {
  id: string;
  outer: Planet;
  inner: Planet;
  aspect: Aspect;
}

/**
 * Two charts on one wheel: a solar return around the birth chart (#22), or one person's chart around
 * another's (synastry, #21). The inner chart's planets, houses and angles inside, the outer chart's
 * planets and angles in the outer ring, and the aspects between the two in the middle. Oriented like
 * ChartWheel, by the inner chart's Ascendant (0° Aries without one). Decorative, like ChartWheel:
 * every value is also in the lists next to it.
 */
export default function BiWheel({
  inner,
  outer,
  aspects,
  label,
}: {
  inner: ChartView;
  outer: ChartView;
  aspects: BiWheelAspect[];
  label: string;
}) {
  const { point, line } = wheelProjection(inner.angles?.ascendant ?? 0);

  const planets = (chart: ChartView): Body[] =>
    chart.planets.map((p) => ({
      key: p.planet,
      longitude: p.longitude,
      symbol: `${PLANET_SYMBOLS[p.planet]}︎`,
      retrograde: p.retrograde,
      angle: false,
    }));
  const outerBodies: Body[] = [
    ...planets(outer),
    // The outer chart's angles share its ring, so they are spread with its planets rather than labelled outside.
    ...(outer.angles
      ? [
          { key: "AC", longitude: outer.angles.ascendant, symbol: "AC", retrograde: false, angle: true },
          { key: "MC", longitude: outer.angles.midheaven, symbol: "MC", retrograde: false, angle: true },
        ]
      : []),
  ];
  const innerBodies = planets(inner);
  const outerGlyphs = spreadLongitudes(
    outerBodies.map((b) => b.longitude),
    OUTER_SEPARATION
  );
  const innerGlyphs = spreadLongitudes(
    innerBodies.map((b) => b.longitude),
    INNER_SEPARATION
  );
  const cusps = inner.houses?.cusps ?? [];
  const quadrant = inner.houses != null && QUADRANT_SYSTEMS.includes(inner.houses.system);
  const innerAt = new Map(inner.planets.map((p) => [p.planet, p.longitude]));
  const outerAt = new Map(outer.planets.map((p) => [p.planet, p.longitude]));

  return (
    <svg
      viewBox={`${-PADDING} ${-PADDING} ${SIZE + 2 * PADDING} ${SIZE + 2 * PADDING}`}
      role="img"
      aria-label={label}
      className="mx-auto block h-auto w-full max-w-md select-none font-sans"
    >
      <ZodiacRing point={point} line={line} />
      <circle cx={C} cy={C} r={R_MID} className="fill-none stroke-arcana-accent/30" />
      <circle cx={C} cy={C} r={R_INNER} className="fill-arcana-ink stroke-arcana-accent/15" />

      {/* The inner chart's house cusps run through both rings, so the outer chart's planets can be read in them. */}
      {cusps.map((cusp, i) => {
        const next = cusps[(i + 1) % 12];
        const number = point(cusp + forwardArc(cusp, next) / 2, R_HOUSE_NUMBERS);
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
              fontSize={9}
              className="fill-arcana-mist/80"
            >
              {i + 1}
            </text>
          </g>
        );
      })}

      {/* Inner chart's Ascendant and Midheaven, labelled outside as in the single wheel */}
      {inner.angles && (
        <g className="fill-arcana-parchment/80" fontSize={10}>
          <line {...line(inner.angles.ascendant, R_INNER, R_OUTER)} className="stroke-arcana-parchment/70" />
          <line {...line(inner.angles.midheaven, R_INNER, R_OUTER)} className="stroke-arcana-parchment/70" />
          <AxisLabel at={point(inner.angles.ascendant, R_OUTER + 2)} text="AC" />
          <AxisLabel at={point(inner.angles.midheaven, R_OUTER + 2)} text="MC" />
        </g>
      )}

      {/* Outer chart's Ascendant and Midheaven, dashed across the outer ring */}
      {outer.angles &&
        [outer.angles.ascendant, outer.angles.midheaven].map((longitude, i) => (
          <line
            key={i}
            {...line(longitude, R_MID, R_SIGNS)}
            strokeDasharray="3 3"
            className="stroke-arcana-accent/80"
          />
        ))}

      {/* Aspects between the outer chart's planets and the inner chart's */}
      {aspects.map(({ id, outer: outerPlanet, inner: innerPlanet, aspect }) => {
        const a = point(outerAt.get(outerPlanet)!, R_INNER);
        const b = point(innerAt.get(innerPlanet)!, R_INNER);
        return (
          <line
            key={id}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            strokeWidth={aspect.orb <= 1 ? 1.4 : 0.8}
            className={`${ASPECT_STROKES[aspect.type]} opacity-60`}
          />
        );
      })}

      <Ring
        bodies={outerBodies}
        glyphs={outerGlyphs}
        edge={R_SIGNS}
        radius={R_OUTER_RING}
        outer
        point={point}
        line={line}
      />
      <Ring bodies={innerBodies} glyphs={innerGlyphs} edge={R_MID} radius={R_INNER_RING} point={point} line={line} />
    </svg>
  );
}

/** One chart's glyphs: a tick at the exact degree on the ring's outer edge, the glyph spread out if crowded. */
function Ring({
  bodies,
  glyphs,
  edge,
  radius,
  outer = false,
  point,
  line,
}: {
  bodies: Body[];
  glyphs: number[];
  edge: number;
  radius: number;
  outer?: boolean;
  point: ReturnType<typeof wheelProjection>["point"];
  line: ReturnType<typeof wheelProjection>["line"];
}) {
  const fill = outer ? "fill-arcana-accent" : "fill-arcana-parchment";
  return (
    <g>
      {bodies.map((body, i) => {
        const glyph = point(glyphs[i], radius);
        const leader = { ...point(body.longitude, edge - 5), to: point(glyphs[i], radius + 10) };
        return (
          <g key={body.key}>
            <line
              {...line(body.longitude, edge - 5, edge)}
              className={outer ? "stroke-arcana-accent" : "stroke-arcana-parchment/80"}
            />
            <line x1={leader.x} y1={leader.y} x2={leader.to.x} y2={leader.to.y} className="stroke-arcana-accent/20" />
            {/* Backdrop so cusp lines don't run through the glyph */}
            <circle cx={glyph.x} cy={glyph.y} r={9} className="fill-arcana-ink" />
            <text
              x={glyph.x}
              y={glyph.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={body.angle ? 8 : 15}
              className={body.angle ? `${fill} font-medium` : fill}
            >
              {body.symbol}
            </text>
            {body.retrograde && (
              <text x={glyph.x + 8} y={glyph.y + 7} fontSize={7} textAnchor="middle" className="fill-arcana-mist/70">
                ℞
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
