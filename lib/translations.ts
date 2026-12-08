import type { HouseSystem, NodeType, Planet, Transit, TransitIntensity } from "@/types";

import type { Language } from "./language";
import { names } from "./page-copy";
import { spanishTransitDescription } from "./transits/spanish";
export type { Language } from "./language";

export interface Translations {
  summary: {
    title: string;
    loading: string;
    /** The on-request button, and the failure that replaces it. */
    button: string;
    unavailable: string;
    themes: string;
    suggestion: string;
    disclaimer: string;
    privacy: string;
    /** Next to the summary button, before anything is sent. */
    requestNote: string;
    /** For someone else's details. */
    other: { title: string; loading: string; button: string; unavailable: string };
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
  transitCard: {
    label: (transit: Transit) => string;
    description: (transit: Transit) => string;
    natalPlanet: (planet: Planet) => string;
    intensity: Record<TransitIntensity, string>;
  };
  /** Visually hidden heading above the transit cards. */
  transitList: { title: string };
  chart: {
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
    noTimezone: string;
    houseNote: string;
    fallbackNote: string;
    intro: string;
    nodesNote: string;
    settings: {
      title: string;
      hint: string;
      houseSystem: string;
      node: string;
      needsBirthTime: string;
      defaultOption: string;
    };
    houseSystems: Record<HouseSystem, { label: string; description: string }>;
    nodeTypes: Record<NodeType, { label: string; description: string }>;
    /** For someone else's details. */
    other: { title: string; loading: string; intro: string };
  };
  chartSummary: {
    button: string;
    unavailable: string;
    title: string;
    loading: string;
    disclaimer: string;
    /** For someone else's details. */
    other: { button: string; unavailable: string; title: string; loading: string; disclaimer: string };
  };
}

export const translations: Record<Language, Translations> = {
  en: {
    summary: {
      title: "Your day in plain words",
      loading: "Putting your day into words…",
      button: "Explain my day in plain words",
      unavailable: "Couldn't put your day into words right now. Try again in a minute.",
      other: {
        title: "The day in plain words",
        loading: "Putting the day into words…",
        button: "Explain the day in plain words",
        unavailable: "Couldn't put the day into words right now. Try again in a minute.",
      },
      requestNote:
        "Summaries and “Explain this” send the calculated positions to Google Gemini. On the free tier we use, Google may use them to improve its products, and human reviewers may read them.",
      themes: "Themes",
      suggestion: "A gentle suggestion",
      disclaimer: "Written by an AI, inspired by today's transits. A prompt for reflection, not a prediction.",
      privacy:
        "The calculated transits and chart positions are sent to Google Gemini. On the free tier we use, Google may use prompts and responses to improve its products, and human reviewers may read them.",
    },
    howToRead: {
      title: "How to read this",
      intro:
        "Each card is a transit: a planet in today's sky forming an angle to a planet in your birth (natal) chart. Each planet stands for an area of life, and the angle describes how the two interact.",
      aspects: "The angles, called aspects:",
      orb: "The orb is how close the angle is to exact. Smaller orbs are felt more strongly.",
      intensity: "Strong, moderate and mild reflect the orb. Treat them as cues for what to notice, not as forecasts.",
    },
    terms: {
      toggle: "What do these terms mean?",
      natal: "natal",
      orb: "orb",
    },
    transitCard: {
      label: (transit) => transit.label,
      description: (transit) => transit.description,
      natalPlanet: (planet) => `natal ${planet}`,
      intensity: { strong: "Strong", moderate: "Moderate", mild: "Mild" },
    },
    transitList: { title: "Active transits" },
    chart: {
      openChart: "See your full birth chart",
      title: "Your birth chart",
      loading: "Casting your birth chart...",
      other: {
        title: "Birth chart",
        loading: "Casting the birth chart...",
        intro:
          "A birth (natal) chart is a map of the sky at the moment someone was born. Each planet stands for an area of life, its sign for the style it is expressed in, and its house for where in life it tends to show up.",
      },
      error: "We couldn't calculate your birth chart right now.",
      retry: "Try again",
      wheelLabel: "Chart wheel of your planets, signs, houses and aspects. The same details are listed below.",
      wheelLabelNoHouses: "Chart wheel of your planets, signs and aspects. The same details are listed below.",
      wheelLegend:
        "AC is the Ascendant, MC the Midheaven, ☊ ☋ the North and South Nodes, ℞ a retrograde planet; the inner numbers are the houses.",
      wheelLegendNoHouses: "0° Aries is on the left; ☊ ☋ are the North and South Nodes, ℞ a retrograde planet.",
      planets: "Planets and nodes",
      angles: "Rising sign and Midheaven",
      ascendant: "Ascendant (rising sign)",
      midheaven: "Midheaven",
      houses: "Houses",
      house: "house",
      cusp: "starts at",
      aspects: "Aspects between your planets",
      noAspects: "None of your planets form a major aspect within the orbs used here.",
      orbsNote: "Orbs: 10° when the Sun or Moon is involved (7° for sextiles), otherwise 8° (6° for sextiles).",
      retrograde: "retrograde",
      noTimezone:
        "We couldn't work out the timezone of your birthplace, so houses and angles are hidden and the time is read as UTC.",
      houseNote: "Houses use the {system} system: {description}",
      fallbackNote:
        "{system} houses can't be calculated this close to the poles, where some degrees of the zodiac never rise or set, so this chart uses Whole Sign houses: each sign is one house, starting with your rising sign.",
      nodesNote:
        "Conjunctions to the {node} lunar node (within 5°) are listed too; a planet on the South Node is opposite the North Node.",
      settings: {
        title: "Chart settings",
        hint: "For readers who already use a particular house system or node. The defaults suit most people.",
        houseSystem: "House system",
        node: "Lunar node",
        needsBirthTime: "Needs a birth time.",
        defaultOption: "(default)",
      },
      houseSystems: {
        placidus: {
          label: "Placidus",
          description:
            "the most common choice in modern Western astrology, dividing the time each degree takes to rise.",
        },
        koch: {
          label: "Koch",
          description: "a time-based system like Placidus, built around your birthplace and the Midheaven.",
        },
        "whole-sign": {
          label: "Whole Sign",
          description: "each sign is one house, starting with your rising sign; the oldest system.",
        },
        equal: {
          label: "Equal",
          description: "twelve 30° houses measured from the exact Ascendant; the Midheaven floats free.",
        },
        porphyry: {
          label: "Porphyry",
          description: "each quarter between the Ascendant and Midheaven is split into three equal parts.",
        },
        regiomontanus: {
          label: "Regiomontanus",
          description: "divides the celestial equator into equal parts and projects them onto the zodiac.",
        },
      },
      nodeTypes: {
        true: { label: "True", description: "the exact node at your birth (default)" },
        mean: { label: "Mean", description: "the averaged node" },
      },
      intro:
        "Your birth (natal) chart is a map of the sky at the moment you were born. Each planet stands for an area of life, its sign for the style it is expressed in, and its house for where in life it tends to show up.",
    },
    chartSummary: {
      button: "Describe my chart in plain words",
      other: {
        button: "Describe this chart in plain words",
        unavailable: "Couldn't put this chart into words right now. Try again in a minute.",
        title: "This chart in plain words",
        loading: "Putting this chart into words…",
        disclaimer:
          "Written by an AI, inspired by this birth chart. A prompt for reflection, not a verdict on who someone must be.",
      },
      unavailable: "Couldn't put your chart into words right now. Try again in a minute.",
      title: "Your chart in plain words",
      loading: "Putting your chart into words…",
      disclaimer:
        "Written by an AI, inspired by your birth chart. A prompt for reflection, not a verdict on who you must be.",
    },
  },
  es: {
    summary: {
      title: "Tu día en palabras sencillas",
      loading: "Poniendo tu día en palabras…",
      button: "Explicar mi día en palabras sencillas",
      unavailable: "No hemos podido poner tu día en palabras. Inténtalo de nuevo en un minuto.",
      other: {
        title: "El día en palabras sencillas",
        loading: "Poniendo el día en palabras…",
        button: "Explicar el día en palabras sencillas",
        unavailable: "No hemos podido poner el día en palabras. Inténtalo de nuevo en un minuto.",
      },
      requestNote:
        "Los resúmenes y «Explicar esto» envían las posiciones calculadas a Google Gemini. En el plan gratuito que usamos, Google puede utilizarlas para mejorar sus productos, y personas revisoras pueden leerlas.",
      themes: "Temas",
      suggestion: "Una sugerencia",
      disclaimer:
        "Escrito por una IA, inspirado en los tránsitos de hoy. Una invitación a reflexionar, no una predicción.",
      privacy:
        "Las posiciones calculadas de los tránsitos y de la carta se envían a Google Gemini. En el plan gratuito que usamos, Google puede utilizar las consultas y respuestas para mejorar sus productos, y personas revisoras pueden leerlas.",
    },
    howToRead: {
      title: "Cómo leer esto",
      intro:
        "Cada tarjeta muestra un tránsito: un planeta en el cielo de hoy forma un ángulo con uno de tu carta natal. Cada planeta representa un área de la vida y el ángulo indica cómo se relacionan.",
      aspects: "Estos ángulos se llaman aspectos:",
      orb: "El orbe indica cuánto le falta al ángulo para ser exacto. Los orbes más pequeños suelen sentirse con más fuerza.",
      intensity:
        "Fuerte, moderado y leve describen el orbe. Tómalos como pistas para reflexionar, no como pronósticos.",
    },
    terms: { toggle: "¿Qué significan estos términos?", natal: "natal", orb: "orbe" },
    transitCard: {
      label: ({ transitPlanet, aspect, natalPlanet }) =>
        `${names.es(transitPlanet)} en ${names.es(aspect.type)} con ${names.es(natalPlanet)} natal`,
      description: ({ transitPlanet, aspect, natalPlanet }) =>
        spanishTransitDescription(transitPlanet, aspect.type, natalPlanet),
      natalPlanet: (planet) => `${names.es(planet)} natal`,
      intensity: { strong: names.es("strong"), moderate: names.es("moderate"), mild: names.es("mild") },
    },
    transitList: { title: "Tránsitos activos" },
    chart: {
      openChart: "Ver mi carta natal completa",
      title: "Tu carta natal",
      loading: "Calculando tu carta natal…",
      other: {
        title: "Carta natal",
        loading: "Calculando la carta natal…",
        intro:
          "Una carta natal es un mapa del cielo en el momento en que nació una persona. Cada planeta representa un área de la vida, su signo indica cómo se expresa y su casa, en qué parte de la vida suele manifestarse.",
      },
      error: "No hemos podido calcular tu carta natal en este momento.",
      retry: "Volver a intentar",
      wheelLabel: "Rueda con tus planetas, signos, casas y aspectos. Debajo se detallan los mismos datos.",
      wheelLabelNoHouses: "Rueda con tus planetas, signos y aspectos. Debajo se detallan los mismos datos.",
      wheelLegend:
        "AC es el Ascendente, MC el Medio Cielo, ☊ ☋ los nodos norte y sur, y ℞ indica un planeta retrógrado. Los números interiores son las casas.",
      wheelLegendNoHouses:
        "A la izquierda está 0° de Aries. ☊ ☋ son los nodos norte y sur, y ℞ indica un planeta retrógrado.",
      planets: "Planetas y nodos",
      angles: "Ascendente y Medio Cielo",
      ascendant: "Ascendente",
      midheaven: "Medio Cielo",
      houses: "Casas",
      house: "casa",
      cusp: "Empieza en",
      aspects: "Aspectos entre tus planetas",
      noAspects: "Ninguno de tus planetas forma un aspecto mayor dentro de los orbes usados aquí.",
      orbsNote:
        "Orbes: 10° si interviene el Sol o la Luna (7° para sextiles); en los demás casos, 8° (6° para sextiles).",
      retrograde: "retrógrado",
      noTimezone:
        "No hemos podido determinar la zona horaria de tu lugar de nacimiento. Ocultamos las casas y los ángulos e interpretamos la hora como UTC.",
      houseNote: "Las casas usan el sistema {system}: {description}",
      fallbackNote:
        "No se pueden calcular casas con el sistema {system} tan cerca de los polos, donde algunos grados del zodíaco nunca salen ni se ponen. Usamos signos enteros: cada signo ocupa una casa, a partir de tu Ascendente.",
      intro:
        "Tu carta natal es un mapa del cielo en el momento en que naciste. Cada planeta representa un área de la vida, su signo indica cómo se expresa y su casa, en qué parte de tu vida suele manifestarse.",
      nodesNote:
        "También se muestran las conjunciones con el nodo lunar {node} (dentro de 5°). Un planeta junto al nodo sur está en oposición al nodo norte.",
      settings: {
        title: "Configuración de la carta",
        hint: "Para quienes ya usan un sistema de casas o un nodo en particular. Las opciones predeterminadas sirven para la mayoría de las personas.",
        houseSystem: "Sistema de casas",
        node: "Nodo lunar",
        needsBirthTime: "Requiere una hora de nacimiento.",
        defaultOption: "(predeterminado)",
      },
      houseSystems: {
        placidus: {
          label: "Placidus",
          description:
            "el más común en la astrología occidental moderna. Divide el tiempo que tarda cada grado en ascender.",
        },
        koch: {
          label: "Koch",
          description:
            "un sistema basado en el tiempo, como Placidus, que toma como referencia tu lugar de nacimiento y el Medio Cielo.",
        },
        "whole-sign": {
          label: "Signos enteros",
          description: "cada signo ocupa una casa, empezando por tu Ascendente. Es el sistema más antiguo.",
        },
        equal: {
          label: "Casas iguales",
          description: "doce casas de 30° a partir del Ascendente exacto, con el Medio Cielo independiente.",
        },
        porphyry: {
          label: "Porfirio",
          description: "divide en tres partes iguales cada cuadrante entre el Ascendente y el Medio Cielo.",
        },
        regiomontanus: {
          label: "Regiomontano",
          description: "divide el ecuador celeste en partes iguales y las proyecta sobre el zodíaco.",
        },
      },
      nodeTypes: {
        true: { label: "Verdadero", description: "la posición exacta del nodo al nacer (opción predeterminada)" },
        mean: { label: "Medio", description: "la posición promedio del nodo" },
      },
    },
    chartSummary: {
      button: "Describir mi carta en palabras sencillas",
      other: {
        button: "Describir esta carta en palabras sencillas",
        unavailable: "No hemos podido poner esta carta en palabras. Inténtalo de nuevo en un minuto.",
        title: "Esta carta en palabras sencillas",
        loading: "Poniendo esta carta en palabras…",
        disclaimer:
          "Escrito por una IA, inspirado en esta carta natal. Una invitación a reflexionar, no un veredicto sobre quién tiene que ser nadie.",
      },
      unavailable: "No hemos podido poner tu carta en palabras. Inténtalo de nuevo en un minuto.",
      title: "Tu carta en palabras sencillas",
      loading: "Poniendo tu carta en palabras…",
      disclaimer:
        "Escrito por una IA, inspirado en tu carta natal. Una invitación a reflexionar, no un veredicto sobre quién tienes que ser.",
    },
  },
};
