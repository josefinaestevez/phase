import type { Language } from "./language";
import type { AspectType, Planet, TransitIntensity, ZodiacSign } from "@/types";

const en = {
    language: "Language", moreBy: "More by Josefina", home: "Phase — home", transits: "Transits",
    mainNav: "Main",
    heroStart: "What's moving", heroEnd: "in your sky",
    heroIntro: "Enter your birth details and see the planetary transits active in your life today — explained clearly, without the jargon.",
    heroCta: "See my transits", heroChartCta: "See my birth chart", birthChart: "Birth chart",
    chartIntro: "Enter your birth details to cast your birth chart: where every planet was when you were born.", privacy: "No sign-up required. If you sign in, we store your email. Birth details and readings are saved only if you choose to save them.",
    newCalculation: "New calculation", title: "Your transits for today",
    intro: "Enter your birth details to see what's active in your sky right now.",
    calculating: "Calculating your planetary transits…", computing: "Computing positions for today and your birth date.",
    errorTitle: "Something went wrong", transitError: "We couldn't calculate your transits. Please try again.",
    datedTitle: (date: string) => `Your transits for ${date}`,
    born: (date: string, time?: string) => `Born ${date}${time ? ` at ${time}` : ""}`,
    mock: "We couldn't calculate your chart right now. The transits below are sample data, not based on your birth details.",
    noTransits: "No significant transits found for today. Check back soon.",
    transitCount: (count: string, single: boolean) => `${count} active transit${single ? "" : "s"}`,
    sort: "Sorted by intensity", natalPositions: "Your natal positions",
    precise: "Calculated using real ephemeris data. All positions are precise.",
    approximate: "Calculated using real ephemeris data. Without a birth time we assume local noon, so your Moon may be off by up to ~7°.",
    birthDate: "Birth date", birthTime: "Birth time", optional: "(optional)",
    birthTimeHint: "Improves Moon sign accuracy when provided.", birthPlace: "Birth place",
    placeHint: "Search, then pick a result so we can detect the timezone.",
    showTransits: "Show my transits", showChart: "Show my birth chart", shortCalculating: "Calculating…",
    placePlaceholder: "e.g. New York, NY", search: "Search", searching: "Searching for places…",
    matchingPlaces: "Matching places", noPlaces: "No places found. Try a different spelling.",
    placeFailed: "Place search failed. Please try again.",
    placeBusy: "Place search is busy. Please try again in a moment.",
    placeRetryAfter: (delay: string) => `Place search is busy. Please try again in ${delay}.`,
    fieldError: {
      birthDate: "Enter a valid birth date with a year of 0100 or later.",
      birthTime: "Enter a time between 00:00 and 23:59.",
      birthPlace: "Search for your birth place and select a result again.",
    },
    futureBirthDate: "Your birth date can't be in the future.",
    areaOfLife: "Area of life",
    houseLabel: (house: string) => `${house} house`,
    inHouse: (house: string, theme: string) => `In the ${house} house: ${theme}.`,
};

export const pageCopy: Record<Language, typeof en> = {
  en,
  es: {
    language: "Idioma", moreBy: "Más proyectos de Josefina", home: "Phase — inicio", transits: "Tránsitos",
    mainNav: "Principal",
    heroStart: "Qué se mueve", heroEnd: "en tu cielo",
    heroIntro: "Ingresa tus datos de nacimiento y descubre qué tránsitos planetarios están activos hoy en tu vida, explicados con claridad y sin tecnicismos.",
    heroCta: "Ver mis tránsitos", heroChartCta: "Ver mi carta natal", birthChart: "Carta natal",
    chartIntro: "Ingresa tus datos de nacimiento para calcular tu carta natal: dónde estaba cada planeta cuando naciste.", privacy: "No hace falta registrarte. Si inicias sesión, guardamos tu correo electrónico. Los datos de nacimiento y las lecturas se guardan solo si tú lo eliges.",
    newCalculation: "Nuevo cálculo", title: "Tus tránsitos de hoy",
    intro: "Ingresa tus datos de nacimiento para ver qué está pasando en tu cielo ahora.",
    calculating: "Calculando tus tránsitos planetarios…", computing: "Calculando las posiciones de hoy y las de tu fecha de nacimiento.",
    errorTitle: "Ocurrió un error", transitError: "No pudimos calcular tus tránsitos. Vuelve a intentar.",
    datedTitle: (date: string) => `Tus tránsitos del ${date}`,
    born: (date: string, time?: string) => `Nacimiento: ${date}${time ? ` a las ${time}` : ""}`,
    mock: "No pudimos calcular tu carta ahora. Los tránsitos que ves a continuación son ejemplos y no se basan en tus datos de nacimiento.",
    noTransits: "No encontramos tránsitos significativos para hoy. Vuelve pronto.",
    transitCount: (count: string, single: boolean) => `${count} ${single ? "tránsito activo" : "tránsitos activos"}`,
    sort: "Ordenados por intensidad", natalPositions: "Tus posiciones natales",
    precise: "Calculado con datos reales de efemérides. Todas las posiciones son precisas.",
    approximate: "Calculado con datos reales de efemérides. Sin una hora de nacimiento, usamos el mediodía local y la Luna puede desviarse hasta unos 7°.",
    birthDate: "Fecha de nacimiento", birthTime: "Hora de nacimiento", optional: "(opcional)",
    birthTimeHint: "Si la indicas, el signo lunar será más preciso.", birthPlace: "Lugar de nacimiento",
    placeHint: "Busca y elige un resultado para que podamos detectar la zona horaria.",
    showTransits: "Mostrar mis tránsitos", showChart: "Mostrar mi carta natal", shortCalculating: "Calculando…",
    placePlaceholder: "p. ej., Buenos Aires", search: "Buscar", searching: "Buscando lugares…",
    matchingPlaces: "Lugares encontrados", noPlaces: "No encontramos lugares. Prueba con otra forma de escribir el nombre.",
    placeFailed: "No pudimos buscar lugares. Vuelve a intentar.",
    placeBusy: "La búsqueda de lugares no está disponible en este momento. Inténtalo de nuevo en un momento.",
    placeRetryAfter: (delay: string) => `La búsqueda de lugares está ocupada. Inténtalo de nuevo en ${delay}.`,
    fieldError: {
      birthDate: "Ingresa una fecha de nacimiento válida con un año igual o posterior a 0100.",
      birthTime: "Ingresa una hora entre las 00:00 y las 23:59.",
      birthPlace: "Busca tu lugar de nacimiento y vuelve a elegir un resultado.",
    },
    futureBirthDate: "Tu fecha de nacimiento no puede ser futura.",
    areaOfLife: "Área de la vida",
    houseLabel: (house: string) => `Casa ${house}`,
    inHouse: (house: string, theme: string) => `En la casa ${house}: ${theme}.`,
  },
};

type Name = Planet | ZodiacSign | AspectType | TransitIntensity | "North Node" | "South Node"
  | "ascendant" | "midheaven" | "house" | "retrograde" | "lunar nodes" | "true node" | "mean node";

const spanishNames: Record<Name, string> = {
  Sun: "Sol", Moon: "Luna", Mercury: "Mercurio", Venus: "Venus", Mars: "Marte",
  Jupiter: "Júpiter", Saturn: "Saturno", Uranus: "Urano", Neptune: "Neptuno", Pluto: "Plutón",
  Aries: "Aries", Taurus: "Tauro", Gemini: "Géminis", Cancer: "Cáncer", Leo: "Leo",
  Virgo: "Virgo", Libra: "Libra", Scorpio: "Escorpio", Sagittarius: "Sagitario",
  Capricorn: "Capricornio", Aquarius: "Acuario", Pisces: "Piscis",
  conjunction: "conjunción", sextile: "sextil", square: "cuadratura",
  trine: "trígono", opposition: "oposición", strong: "Fuerte", moderate: "Moderado", mild: "Leve",
  "North Node": "Nodo norte", "South Node": "Nodo sur",
  ascendant: "ascendente", midheaven: "medio cielo", house: "casa", retrograde: "retrógrado",
  "lunar nodes": "nodos lunares", "true node": "nodo verdadero", "mean node": "nodo medio",
};

export const names = {
  en: (name: Name) => name,
  es: (name: Name) => spanishNames[name],
};
