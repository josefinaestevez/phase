import type { Language } from "./language";
import type { AspectType, Planet, TransitIntensity, ZodiacSign } from "@/types";

const en = {
  language: "Language",
  home: "Phase — home",
  transits: "Transits",
  mainNav: "Main",
  siteDescription:
    "Read today’s transits, your birth chart, your solar return and how two charts meet, explained in plain language.",
  heroStart: "What's moving",
  heroEnd: "in your sky",
  heroIntro:
    "Today's transits, your birth chart, the year ahead and how two charts meet, explained clearly, without the jargon.",
  readingsLabel: "Readings",
  readings: {
    transits: {
      eyebrow: "Today",
      title: "Your transits",
      description: "What today's sky is stirring up in your birth chart, strongest first.",
    },
    chart: {
      eyebrow: "Who you are",
      title: "Your birth chart",
      description: "Every planet, sign and house at the moment you were born, in plain words.",
    },
    solarReturn: {
      eyebrow: "Your year",
      title: "Your solar return",
      description: "The themes of the year from one birthday to the next, read against your birth chart.",
    },
    synastry: {
      eyebrow: "Two people",
      title: "Synastry",
      description: "Two birth charts side by side: where you click and where you clash.",
    },
  },
  journalNote: "Signed in, you can save readings, solar returns and synastries to come back to them.",
  journalLink: "Open my journal",
  birthChart: "Birth chart",
  solarReturn: "Solar return",
  synastry: "Synastry",
  chartIntro: "Enter your birth details to cast your birth chart: where every planet was when you were born.",
  solarReturnIntro:
    "Enter your birth details to cast your solar return: the chart for the moment the Sun comes back to where it was when you were born.",
  privacy:
    "No sign-up required. If you sign in, we store your email. Birth details and readings are saved only if you choose to save them; a saved person's birth chart summary is kept with their details.",
  title: "Your transits for today",
  intro: "Enter your birth details to see what's active in your sky right now.",
  calculating: "Calculating your planetary transits…",
  computing: "Computing positions for today and your birth date.",
  errorTitle: "Something went wrong",
  transitError: "We couldn't calculate your transits. Please try again.",
  notFoundTitle: "Page not found",
  notFoundBody: "This page may have moved, or the link may be incorrect.",
  backHome: "Back to home",
  pageError: "We couldn’t load this page. Please try again.",
  retryPage: "Try again",
  datedTitle: (date: string) => `Your transits for ${date}`,
  noTransits: "No significant transits found for today. Check back soon.",
  transitCount: (count: string, single: boolean) => `${count} active transit${single ? "" : "s"}`,
  sort: "Sorted by intensity",
  natalPositions: "Your natal positions",
  precise: "Calculated using real ephemeris data. All positions are precise.",
  approximate:
    "Calculated using real ephemeris data. Without a birth time we assume local noon, so results marked ≈ (the natal Moon and transits to it) are approximate.",
  birthDate: "Birth date",
  birthTime: "Birth time",
  optional: "(optional)",
  birthTimeHint: "Pins down the Moon and adds the rising sign and houses. An approximate time is fine.",
  birthPlace: "Birth place",
  placeCredit: "Places from",
  placeHint: "Start typing, then pick a result so we can detect the timezone.",
  showTransits: "Show my transits",
  showChart: "Show my birth chart",
  showSolarReturn: "Show my solar return",
  shortCalculating: "Calculating…",
  placePlaceholder: "e.g. New York, NY",
  searching: "Searching for places…",
  matchingPlaces: "Matching places",
  noPlaces: "No places found. Try a different spelling.",
  placeFailed: "Place search failed. Please try again.",
  placeBusy: "Place search is busy. Please try again in a moment.",
  placeRetryAfter: (delay: string) => `Place search is busy. Please try again in ${delay}.`,
  fieldError: {
    birthDate: "Enter a valid birth date.",
    birthTime: "Enter a time between 00:00 and 23:59.",
    birthPlace: "Search for your birth place and select a result again.",
  },
  birthDateRange: {
    tooEarly: "The birth date must be January 1, 1800 or later.",
    future: "The birth date can't be later than today at the birthplace.",
  },
  birthPlaceError: {
    noTimezone: "We couldn't find this place's timezone. Pick a nearby place, or leave the birth time blank.",
  },
  birthDetailsCheckFailed: "We couldn't check the birth details. Please try again.",
  solarReturnErrors: {
    year: (birthYear: number, latestYear: number) =>
      `The year must be a whole year between ${birthYear + 1} and ${latestYear}.`,
    placePair: "Send both the latitude and the longitude of the return place.",
    placeRange: "The return place's coordinates are not valid.",
  },
  areaOfLife: "Area of life",
  houseLabel: (house: string) => `${house} house`,
  inHouse: (house: string, theme: string) => `In the ${house} house: ${theme}.`,
  // For someone else's details: the same texts without "your"/"my".
  other: {
    title: "Transits for today",
    intro: "Enter their birth details to see what's active in their sky right now.",
    chartIntro: "Enter their birth details to cast their birth chart: where every planet was when they were born.",
    solarReturnIntro:
      "Enter their birth details to cast their solar return: the chart for the moment the Sun comes back to where it was when they were born.",
    calculating: "Calculating planetary transits…",
    computing: "Computing positions for today and the birth date.",
    transitError: "We couldn't calculate these transits. Please try again.",
    datedTitle: (date: string) => `Transits for ${date}`,
    natalPositions: "Natal positions",
    showTransits: "Show transits",
    showChart: "Show birth chart",
    showSolarReturn: "Show solar return",
  },
};

export const pageCopy: Record<Language, typeof en> = {
  en,
  es: {
    language: "Idioma",
    home: "Phase — inicio",
    transits: "Tránsitos",
    mainNav: "Principal",
    siteDescription:
      "Lee los tránsitos de hoy, tu carta natal, tu revolución solar y cómo se cruzan dos cartas, con explicaciones claras.",
    heroStart: "Qué se mueve",
    heroEnd: "en tu cielo",
    heroIntro:
      "Los tránsitos de hoy, tu carta natal, el año que empieza y cómo se cruzan dos cartas, explicados con claridad y sin tecnicismos.",
    readingsLabel: "Lecturas",
    readings: {
      transits: {
        eyebrow: "Hoy",
        title: "Tus tránsitos",
        description: "Lo que el cielo de hoy remueve en tu carta natal, de más a menos intenso.",
      },
      chart: {
        eyebrow: "Quién eres",
        title: "Tu carta natal",
        description: "Cada planeta, signo y casa en el momento en que naciste, en palabras sencillas.",
      },
      solarReturn: {
        eyebrow: "Tu año",
        title: "Tu revolución solar",
        description: "Los temas del año de un cumpleaños al siguiente, leídos junto a tu carta natal.",
      },
      synastry: {
        eyebrow: "Dos personas",
        title: "Sinastría",
        description: "Dos cartas natales lado a lado: dónde encajáis y dónde chocáis.",
      },
    },
    journalNote:
      "Con la sesión iniciada, puedes guardar lecturas, revoluciones solares y sinastrías para volver a ellas.",
    journalLink: "Abrir mi diario",
    birthChart: "Carta natal",
    solarReturn: "Revolución solar",
    synastry: "Sinastría",
    solarReturnIntro:
      "Introduce tus datos de nacimiento para calcular tu revolución solar: la carta del momento en que el Sol vuelve a donde estaba cuando naciste.",
    chartIntro:
      "Introduce tus datos de nacimiento para calcular tu carta natal: dónde estaba cada planeta cuando naciste.",
    privacy:
      "No hace falta registrarte. Si inicias sesión, guardamos tu correo electrónico. Los datos de nacimiento y las lecturas se guardan solo si tú lo eliges; el resumen de la carta natal de una persona guardada se conserva junto a sus datos.",
    title: "Tus tránsitos de hoy",
    intro: "Introduce tus datos de nacimiento para ver qué está pasando en tu cielo ahora.",
    calculating: "Calculando tus tránsitos planetarios…",
    computing: "Calculando las posiciones de hoy y las de tu fecha de nacimiento.",
    errorTitle: "Se ha producido un error",
    transitError: "No hemos podido calcular tus tránsitos. Inténtalo de nuevo.",
    notFoundTitle: "Página no encontrada",
    notFoundBody: "Es posible que la página se haya movido o que el enlace no sea correcto.",
    backHome: "Volver al inicio",
    pageError: "No hemos podido cargar esta página. Inténtalo de nuevo.",
    retryPage: "Volver a intentar",
    datedTitle: (date: string) => `Tus tránsitos del ${date}`,
    noTransits: "No hemos encontrado tránsitos significativos para hoy. Vuelve pronto.",
    transitCount: (count: string, single: boolean) => `${count} ${single ? "tránsito activo" : "tránsitos activos"}`,
    sort: "Ordenados por intensidad",
    natalPositions: "Tus posiciones natales",
    precise: "Calculado con datos reales de efemérides. Todas las posiciones son precisas.",
    approximate:
      "Calculado con datos reales de efemérides. Sin una hora de nacimiento usamos el mediodía local, así que los resultados marcados con ≈ (la Luna natal y sus tránsitos) son aproximados.",
    birthDate: "Fecha de nacimiento",
    birthTime: "Hora de nacimiento",
    optional: "(opcional)",
    birthTimeHint: "Ubica mejor la Luna y suma el Ascendente y las casas. Una hora aproximada sirve.",
    birthPlace: "Lugar de nacimiento",
    placeCredit: "Lugares de",
    placeHint: "Empieza a escribir y elige un resultado para que podamos detectar la zona horaria.",
    showTransits: "Mostrar mis tránsitos",
    showChart: "Mostrar mi carta natal",
    showSolarReturn: "Mostrar mi revolución solar",
    shortCalculating: "Calculando…",
    placePlaceholder: "p. ej., Buenos Aires",
    searching: "Buscando lugares…",
    matchingPlaces: "Lugares encontrados",
    noPlaces: "No hemos encontrado lugares. Prueba con otra forma de escribir el nombre.",
    placeFailed: "No hemos podido buscar lugares. Inténtalo de nuevo.",
    placeBusy: "La búsqueda de lugares no está disponible en este momento. Inténtalo de nuevo en un momento.",
    placeRetryAfter: (delay: string) => `La búsqueda de lugares está ocupada. Inténtalo de nuevo en ${delay}.`,
    fieldError: {
      birthDate: "Introduce una fecha de nacimiento válida.",
      birthTime: "Introduce una hora entre las 00:00 y las 23:59.",
      birthPlace: "Busca tu lugar de nacimiento y vuelve a elegir un resultado.",
    },
    birthDateRange: {
      tooEarly: "La fecha de nacimiento debe ser el 1 de enero de 1800 o posterior.",
      future: "La fecha de nacimiento no puede ser posterior a hoy en el lugar de nacimiento.",
    },
    birthPlaceError: {
      noTimezone:
        "No hemos encontrado la zona horaria de este lugar. Elige un lugar cercano o deja la hora de nacimiento en blanco.",
    },
    birthDetailsCheckFailed: "No hemos podido verificar los datos de nacimiento. Inténtalo de nuevo.",
    solarReturnErrors: {
      year: (birthYear: number, latestYear: number) =>
        `El año debe ser un año completo entre ${birthYear + 1} y ${latestYear}.`,
      placePair: "Envía la latitud y la longitud del lugar de la revolución solar.",
      placeRange: "Las coordenadas del lugar de la revolución solar no son válidas.",
    },
    areaOfLife: "Área de la vida",
    houseLabel: (house: string) => `Casa ${house}`,
    inHouse: (house: string, theme: string) => `En la casa ${house}: ${theme}.`,
    other: {
      title: "Tránsitos de hoy",
      intro: "Introduce sus datos de nacimiento para ver qué está pasando en su cielo ahora.",
      chartIntro:
        "Introduce sus datos de nacimiento para calcular su carta natal: dónde estaba cada planeta cuando nació.",
      solarReturnIntro:
        "Introduce sus datos de nacimiento para calcular su revolución solar: la carta del momento en que el Sol vuelve a donde estaba cuando nació.",
      calculating: "Calculando los tránsitos planetarios…",
      computing: "Calculando las posiciones de hoy y las de la fecha de nacimiento.",
      transitError: "No hemos podido calcular estos tránsitos. Inténtalo de nuevo.",
      datedTitle: (date: string) => `Tránsitos del ${date}`,
      natalPositions: "Posiciones natales",
      showTransits: "Mostrar tránsitos",
      showChart: "Mostrar carta natal",
      showSolarReturn: "Mostrar revolución solar",
    },
  },
};

type Name =
  | Planet
  | ZodiacSign
  | AspectType
  | TransitIntensity
  | "North Node"
  | "South Node"
  | "ascendant"
  | "midheaven"
  | "house"
  | "retrograde"
  | "lunar nodes"
  | "true node"
  | "mean node";

const spanishNames: Record<Name, string> = {
  Sun: "Sol",
  Moon: "Luna",
  Mercury: "Mercurio",
  Venus: "Venus",
  Mars: "Marte",
  Jupiter: "Júpiter",
  Saturn: "Saturno",
  Uranus: "Urano",
  Neptune: "Neptuno",
  Pluto: "Plutón",
  Aries: "Aries",
  Taurus: "Tauro",
  Gemini: "Géminis",
  Cancer: "Cáncer",
  Leo: "Leo",
  Virgo: "Virgo",
  Libra: "Libra",
  Scorpio: "Escorpio",
  Sagittarius: "Sagitario",
  Capricorn: "Capricornio",
  Aquarius: "Acuario",
  Pisces: "Piscis",
  conjunction: "conjunción",
  sextile: "sextil",
  square: "cuadratura",
  trine: "trígono",
  opposition: "oposición",
  strong: "Fuerte",
  moderate: "Moderado",
  mild: "Leve",
  "North Node": "Nodo norte",
  "South Node": "Nodo sur",
  ascendant: "ascendente",
  midheaven: "medio cielo",
  house: "casa",
  retrograde: "retrógrado",
  "lunar nodes": "nodos lunares",
  "true node": "nodo verdadero",
  "mean node": "nodo medio",
};

export const names = {
  en: (name: Name) => name,
  es: (name: Name) => spanishNames[name],
};
