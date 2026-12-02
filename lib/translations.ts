export type Language = "en";

export interface Translations {
  summary: {
    title: string;
    loading: string;
    themes: string;
    suggestion: string;
    disclaimer: string;
    privacy: string;
  };
  howToRead: {
    title: string;
    intro: string;
    aspects: string;
    orb: string;
    intensity: string;
  };
  terms: {
    toggle: string;
    natal: string;
    orb: string;
  };
  chart: {
    transitsTab: string;
    chartTab: string;
    tabsLabel: string;
    openChart: string;
    title: string;
    loading: string;
    error: string;
    retry: string;
    wheelLabel: string;
    wheelLabelNoHouses: string;
    wheelLegend: string;
    wheelLegendNoHouses: string;
    planets: string;
    angles: string;
    ascendant: string;
    midheaven: string;
    houses: string;
    house: string;
    cusp: string;
    aspects: string;
    noAspects: string;
    orbsNote: string;
    retrograde: string;
    noTime: string;
    noTimezone: string;
    placidus: string;
    wholeSign: string;
    intro: string;
  };
  chartSummary: {
    button: string;
    title: string;
    loading: string;
    disclaimer: string;
  };
}

export const translations: Record<Language, Translations> = {
  en: {
    summary: {
      title: "Your day in plain words",
      loading: "Putting your day into words…",
      themes: "Themes",
      suggestion: "A gentle suggestion",
      disclaimer:
        "Written by AI from today's transits, as a prompt for reflection, not a prediction.",
      privacy: "The summary is generated with Google Gemini.",
    },
    howToRead: {
      title: "How to read this",
      intro:
        "Each card is a transit: a planet in today's sky forming an angle to a planet in your birth (natal) chart. Each planet stands for an area of life, and the angle describes how the two interact.",
      aspects: "The angles, called aspects:",
      orb: "The orb is how close the angle is to exact. Smaller orbs are felt more strongly.",
      intensity:
        "Strong, moderate and mild reflect the orb. Treat them as cues for what to notice, not as forecasts.",
    },
    terms: {
      toggle: "What do these terms mean?",
      natal: "natal",
      orb: "orb",
    },
    chart: {
      transitsTab: "Today's transits",
      chartTab: "Birth chart",
      tabsLabel: "Results",
      openChart: "See your full birth chart",
      title: "Your birth chart",
      loading: "Casting your birth chart...",
      error: "We couldn't calculate your birth chart right now.",
      retry: "Try again",
      wheelLabel:
        "Chart wheel of your planets, signs, houses and aspects. The same details are listed below.",
      wheelLabelNoHouses:
        "Chart wheel of your planets, signs and aspects. The same details are listed below.",
      wheelLegend:
        "AC is the Ascendant, MC the Midheaven, ℞ marks a retrograde planet and the inner numbers are the houses.",
      wheelLegendNoHouses: "0° Aries is on the left; ℞ marks a retrograde planet.",
      planets: "Planets",
      angles: "Rising sign and Midheaven",
      ascendant: "Ascendant (rising sign)",
      midheaven: "Midheaven",
      houses: "Houses",
      house: "house",
      cusp: "starts at",
      aspects: "Aspects between your planets",
      noAspects: "None of your planets form a major aspect within the orbs used here.",
      orbsNote: "Orbs: up to 8°, 6° for sextiles, the same as for transits.",
      retrograde: "retrograde",
      noTime:
        "Without a birth time we can't show your houses, Ascendant (rising sign) or Midheaven: they turn a full circle every day, about one sign every two hours. Planets are shown for local noon at your birthplace, so your Moon may be off by up to about 6–7°; the other planets barely move in a day.",
      noTimezone:
        "We couldn't work out the timezone of your birthplace, so houses and angles are hidden and the time is read as UTC.",
      placidus:
        "Houses use the Placidus system, the most common choice in modern Western astrology.",
      wholeSign:
        "Placidus houses can't be calculated this close to the poles, where some degrees of the zodiac never rise or set, so this chart uses Whole Sign houses: each sign is one house, starting with your rising sign.",
      intro:
        "Your birth (natal) chart is a map of the sky at the moment you were born. Each planet stands for an area of life, its sign for the style it is expressed in, and its house for where in life it tends to show up.",
    },
    chartSummary: {
      button: "Describe my chart in plain words",
      title: "Your chart in plain words",
      loading: "Putting your chart into words…",
      disclaimer:
        "Written by AI from your birth chart, as a prompt for reflection, not a description of who you must be.",
    },
  },
};
