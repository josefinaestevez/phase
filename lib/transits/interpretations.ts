import type { Planet, AspectType, TransitIntensity } from "@/types";

// What each planet represents as a transiting influence
const TRANSIT_PLANET_THEMES: Record<Planet, string> = {
  Sun: "vitality and purpose",
  Moon: "emotions and instincts",
  Mercury: "thinking and communication",
  Venus: "relationships and values",
  Mars: "drive and action",
  Jupiter: "expansion and opportunity",
  Saturn: "discipline and structure",
  Uranus: "change and disruption",
  Neptune: "ideals and intuition",
  Pluto: "depth and transformation",
};

// What each natal planet represents
const NATAL_PLANET_THEMES: Record<Planet, string> = {
  Sun: "your core identity and sense of self",
  Moon: "your emotional patterns and inner world",
  Mercury: "your thinking style and communication",
  Venus: "your approach to love, beauty, and money",
  Mars: "your drive, assertiveness, and energy",
  Jupiter: "your sense of growth and expansion",
  Saturn: "your relationship with structure and responsibility",
  Uranus: "your need for freedom and originality",
  Neptune: "your ideals and inner life",
  Pluto: "your capacity for deep change",
};

// How each aspect type shapes the interaction
const ASPECT_DESCRIPTIONS: Record<AspectType, { quality: string; feel: string }> = {
  conjunction: {
    quality: "merges with",
    feel: "This intensifies and activates that area of your life directly.",
  },
  sextile: {
    quality: "opens a door toward",
    feel: "There is gentle support available here — worth noticing and engaging with.",
  },
  square: {
    quality: "creates friction with",
    feel: "You may feel some tension or resistance, but it is pointing at something worth addressing.",
  },
  trine: {
    quality: "flows harmoniously into",
    feel: "Energy moves easily in this area. Take advantage of the ease.",
  },
  opposition: {
    quality: "stands in contrast to",
    feel: "You may sense a push-and-pull. The invitation is to find balance rather than force a resolution.",
  },
};

// Specific overrides for high-impact transits
type SpecificKey = `${Planet}|${AspectType}|${Planet}`;

const SPECIFIC_DESCRIPTIONS: Partial<Record<SpecificKey, string>> = {
  "Saturn|conjunction|Sun":
    "Saturn is meeting your natal Sun directly. This is a moment of reckoning with your identity and purpose — what structures are you building around who you are? It may feel heavy, but it rewards honest self-assessment.",
  "Saturn|square|Sun":
    "Saturn is pushing against your natal Sun. You may feel like progress is slow or that external demands are pressing on your sense of self. This is a signal to get real about what you want and what you are willing to commit to.",
  "Saturn|opposition|Sun":
    "Saturn faces your natal Sun across the chart. You may feel tension between your inner drives and outer responsibilities. This period asks you to balance ambition with patience.",
  "Saturn|conjunction|Moon":
    "Saturn meets your natal Moon. Emotions may feel heavier or more guarded than usual. This is a time to examine your emotional patterns honestly and build more sustainable inner rhythms.",
  "Saturn|square|Moon":
    "Saturn creates friction with your natal Moon. Emotional comfort may feel out of reach, and that discomfort is useful — it is showing you where your coping patterns need to grow.",
  "Jupiter|conjunction|Sun":
    "Jupiter is merging with your natal Sun. This can feel like a season of expansion and confidence — you may sense more enthusiasm about who you are and what you are building.",
  "Jupiter|trine|Sun":
    "Jupiter flows easily through your natal Sun. Confidence and clarity about your direction tend to come more naturally during this time. A good window to commit to something meaningful.",
  "Jupiter|conjunction|Moon":
    "Jupiter is expanding your emotional world. You may feel more generous, more open, or more hopeful about personal matters. Take advantage of this warmth.",
  "Pluto|conjunction|Sun":
    "Pluto is meeting your natal Sun — one of the most significant long-term transits. Something in how you understand yourself is being reshaped. This process is rarely comfortable, but it tends to be clarifying over time.",
  "Pluto|square|Sun":
    "Pluto creates deep friction with your natal Sun. You may feel pressure or intensity around your core sense of identity. Power struggles, internal or external, invite you to examine what you truly stand for.",
  "Uranus|conjunction|Sun":
    "Uranus is activating your natal Sun. Expect the unexpected in matters of identity and life direction. What felt fixed may shift. This is usually disorienting before it becomes freeing.",
  "Uranus|square|Moon":
    "Uranus disrupts your emotional patterns. You may feel restless, unsettled, or driven to break from habits that no longer fit. This is your inner world asking for more space.",
  "Neptune|conjunction|Sun":
    "Neptune merges with your natal Sun. Your sense of self may feel more fluid or unclear than usual. This can be creative and inspiring, but also disorienting. Stay grounded in what you know to be true.",
  "Mars|conjunction|Sun":
    "Mars meets your natal Sun. Energy and willpower are amplified. This is a productive time to initiate — just be mindful of impulsiveness.",
  "Mars|square|Moon":
    "Mars creates friction with your natal Moon. Emotions may feel sharper or more reactive than usual. Notice what triggers you — it is pointing at something you care about.",
  "Venus|conjunction|Sun":
    "Venus meets your natal Sun. Social warmth and a sense of ease in relationships are highlighted. A good time for connection and creative expression.",
  "Venus|trine|Moon":
    "Venus flows into your natal Moon. Relationships, comfort, and beauty feel accessible. A quiet but pleasant window for personal connection.",
};

export function generateTransitDescription(
  transitPlanet: Planet,
  natalPlanet: Planet,
  aspectType: AspectType
): string {
  const key: SpecificKey = `${transitPlanet}|${aspectType}|${natalPlanet}`;
  const specific = SPECIFIC_DESCRIPTIONS[key];
  if (specific) return specific;

  const transitTheme = TRANSIT_PLANET_THEMES[transitPlanet];
  const natalTheme = NATAL_PLANET_THEMES[natalPlanet];
  const { quality, feel } = ASPECT_DESCRIPTIONS[aspectType];

  return (
    `Transiting ${transitPlanet}'s energy around ${transitTheme} ${quality} ${natalTheme}. ` +
    feel
  );
}

export function generateTransitLabel(
  transitPlanet: Planet,
  aspectType: AspectType,
  natalPlanet: Planet
): string {
  const aspectLabels: Record<AspectType, string> = {
    conjunction: "conjunct",
    sextile: "sextile",
    square: "square",
    trine: "trine",
    opposition: "opposite",
  };
  return `${transitPlanet} ${aspectLabels[aspectType]} natal ${natalPlanet}`;
}

export function getIntensity(orb: number): TransitIntensity {
  if (orb <= 2) return "strong";
  if (orb <= 5) return "moderate";
  return "mild";
}
