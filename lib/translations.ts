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
  },
};
