import type { Language } from "@/lib/language";
import { COMPARISON_ORBS } from "@/lib/natal/orbs";
import { ordinal } from "@/lib/natal/interpretations";
import { FOCUS_HOUSE, RELATIONSHIP_HOUSES } from "@/lib/synastry-overlay";
import type { SynastryTheme } from "@/types";

// The orbs the aspects note states, from the calculation itself so the two can't drift apart.
const { luminary, other } = COMPARISON_ORBS.conjunction;
const sextile = COMPARISON_ORBS.sextile;

/** "1st, 5th, 7th and 8th": the items, the last joined with `and`. */
const listOf = (items: string[], and: string) => `${items.slice(0, -1).join(", ")} ${and} ${items.at(-1)}`;

type ThemeCopy = Record<SynastryTheme, { title: string; description: string }>;

/** Copy for the Synastry page (#21): two people's birth charts compared. */
export const synastryCopy = {
  en: {
    title: "Synastry",
    metaTitle: "Synastry: compare two birth charts",
    /** Follows the glossary's definition of synastry (lib/glossary.ts), which isn't restated here. */
    intro:
      "Here it shows where things may flow, where they may rub and what the two might talk about: dynamics to explore, never a verdict on the relationship.",
    privacy:
      "The birth details are used only to calculate this comparison. Nothing is saved unless you save it to your journal, and nothing is shared with the other person. Only if you ask for a plain-words summary are both charts (not names or places) sent to Google Gemini to write it.",
    person: (index: number) => (index === 0 ? "First person" : "Second person"),
    fallbackName: (index: number) => (index === 0 ? "Person 1" : "Person 2"),
    whose: "Whose chart?",
    someoneElse: "Someone else",
    name: "Name",
    nameHint: "Only shown on this page, to tell the two charts apart.",
    continue: "Use these details",
    useSaved: "Continue",
    change: (name: string) => `Change ${name}`,
    changeLabel: "Change",
    comparing: "The two people compared",
    upNext: "Next, the other person’s details.",
    loading: "Comparing the two charts…",
    error: "We couldn't compare these charts right now.",
    rejected: (name: string) => `${name}’s birth details need a change before the charts can be compared.`,
    savedRejected: (name: string) =>
      `These are ${name}’s saved details. A change here is used for this comparison only; to keep it, edit ${name} in My data.`,
    retry: "Try again",
    resultsTitle: (a: string, b: string) => `${a} and ${b}`,
    swap: "Swap inside and outside",
    wheelLabel: (a: string, b: string) =>
      `Two-chart wheel: ${a}’s chart inside, ${b}’s in the outer ring, and the aspects between them. The same details are listed below.`,
    wheelLegend: (a: string, b: string) =>
      `Inside: ${a}’s chart, with its houses, Ascendant (AC) and Midheaven (MC). Outer ring, in purple: ${b}’s chart. Lines in the middle: aspects between the two charts.`,
    wheelLegendOuterAngles: (a: string, b: string) =>
      `0° Aries is on the left. Inside: ${a}’s chart. Outer ring, in purple: ${b}’s chart, with dashed lines for ${b}’s Ascendant (AC) and Midheaven (MC). Lines in the middle: aspects between the two charts.`,
    wheelLegendNoHouses: (a: string, b: string) =>
      `0° Aries is on the left. Inside: ${a}’s chart. Outer ring, in purple: ${b}’s chart. Lines in the middle: aspects between the two charts.`,
    keyContactsTitle: "Key contacts",
    keyContactsNote:
      "The strongest contacts between the two charts, a place to start a reading. The Sun and Moon count most, then Venus and Mars, then the other planets; a conjunction counts more than a sextile, and a tight aspect more than a wide one. A contact with a Moon calculated without a birth time counts half, since that Moon is approximate. A planet on the other person’s Ascendant or Midheaven counts as much as one on their Sun. Contacts between Uranus, Neptune and Pluto are left out: people born a few years apart share them.",
    themesTitle: "How the two charts meet",
    themesNote: `Aspects between one person’s planets and the other’s, grouped by theme, tightest first. The themes are a rough guide: one contact can be read more than one way. Orbs up to ${luminary}° when the Sun or Moon is involved and ${other}° otherwise (${sextile.luminary}° and ${sextile.other}° for sextiles).`,
    themes: {
      attraction: {
        title: "Attraction",
        description: "Where the two may draw each other in: warmth, affection and desire, in any kind of bond.",
      },
      communication: {
        title: "Communication",
        description: "How the two may talk, think together and understand each other.",
      },
      support: {
        title: "Support",
        description: "Where things may flow easily and each can lean on the other.",
      },
      friction: {
        title: "Friction",
        description: "Where the two may rub against each other: tension that can also help both grow.",
      },
    } satisfies ThemeCopy,
    noneInTheme: "No close contacts here.",
    noAspects: "No close aspects between the two charts.",
    approximate:
      "Without a birth time the Moon can be several degrees off, so contacts with that Moon are approximate.",
    planetOf: (name: string, planet: string) => `${name}’s ${planet}`,
    housesTitle: "In each other’s houses",
    housesNote: `Each person’s planets in the other’s houses: the areas of the other’s life they touch, and what each brings there. A house with ${FOCUS_HOUSE} or more of them is a focus; the ${listOf(
      RELATIONSHIP_HOUSES.map((house) => ordinal(house, "en")),
      "and"
    )} houses are read as touching the bond most directly.`,
    focusTag: "Focus",
    relationshipTag: "Bond house",
    angleTag: "Angle",
    angles: { ascendant: "Ascendant", midheaven: "Midheaven" },
    /** The angle opposite: a planet opposite the Ascendant is on the Descendant, opposite the Midheaven on the IC. */
    oppositeAngles: { ascendant: "Descendant", midheaven: "IC" },
    angleOf: (name: string, angle: string) => `${name}’s ${angle}`,
    onOpposite: (name: string, angle: string) => `on ${name}’s ${angle}`,
    onAnglesOf: (a: string, b: string) => `${a}’s planets on ${b}’s Ascendant and Midheaven`,
    noAngleContacts: (a: string, b: string) => `None of ${a}’s planets is close to ${b}’s Ascendant or Midheaven.`,
    inHousesOf: (a: string, b: string) => `${a}’s planets in ${b}’s houses`,
    // Without a time the time is what's missing (the forms always send a place's coordinates); with one, the place.
    noHouses: (name: string, timeKnown: boolean) =>
      timeKnown ? `${name}’s houses need a birthplace.` : `${name}’s houses need a birth time.`,
    summary: {
      button: "Describe these two charts in plain words",
      unavailable: "Couldn't put this connection into words right now. Try again in a minute.",
      title: "This connection in plain words",
      loading: "Putting this connection into words…",
      disclaimer:
        "Written by an AI, inspired by the two birth charts. A prompt for reflection, not a verdict on the relationship.",
    },
  },
  es: {
    title: "Sinastría",
    metaTitle: "Sinastría: compara dos cartas natales",
    intro:
      "Aquí muestra dónde puede fluir, dónde puede haber roces y de qué podrían hablar las dos personas: dinámicas que explorar, nunca un veredicto sobre la relación.",
    privacy:
      "Los datos de nacimiento solo se usan para calcular esta comparación. No se guarda nada salvo que la guardes en tu diario, y nada se comparte con la otra persona. Solo si pides un resumen en palabras sencillas se envían las dos cartas (sin nombres ni lugares) a Google Gemini para escribirlo.",
    person: (index: number) => (index === 0 ? "Primera persona" : "Segunda persona"),
    fallbackName: (index: number) => (index === 0 ? "Persona 1" : "Persona 2"),
    whose: "¿De quién es la carta?",
    someoneElse: "Otra persona",
    name: "Nombre",
    nameHint: "Solo se muestra en esta página, para distinguir las dos cartas.",
    continue: "Usar estos datos",
    useSaved: "Continuar",
    change: (name: string) => `Cambiar ${name}`,
    changeLabel: "Cambiar",
    comparing: "Las dos personas comparadas",
    upNext: "Después, los datos de la otra persona.",
    loading: "Comparando las dos cartas…",
    error: "No hemos podido comparar estas cartas en este momento.",
    rejected: (name: string) => `Hay que cambiar los datos de nacimiento de ${name} antes de comparar las cartas.`,
    savedRejected: (name: string) =>
      `Son los datos guardados de ${name}. Un cambio aquí solo se usa para esta comparación; para conservarlo, edita a ${name} en Mis datos.`,
    retry: "Volver a intentar",
    resultsTitle: (a: string, b: string) => `${a} y ${b}`,
    swap: "Intercambiar dentro y fuera",
    wheelLabel: (a: string, b: string) =>
      `Rueda doble: la carta de ${a} dentro, la de ${b} en el anillo exterior y los aspectos entre ambas. Debajo se detallan los mismos datos.`,
    wheelLegend: (a: string, b: string) =>
      `Dentro: la carta de ${a}, con sus casas, Ascendente (AC) y Medio Cielo (MC). En el anillo exterior, en violeta: la carta de ${b}. Las líneas del centro son los aspectos entre las dos cartas.`,
    wheelLegendOuterAngles: (a: string, b: string) =>
      `A la izquierda está 0° de Aries. Dentro: la carta de ${a}. En el anillo exterior, en violeta: la carta de ${b}, con líneas punteadas para su Ascendente (AC) y su Medio Cielo (MC). Las líneas del centro son los aspectos entre las dos cartas.`,
    wheelLegendNoHouses: (a: string, b: string) =>
      `A la izquierda está 0° de Aries. Dentro: la carta de ${a}. En el anillo exterior, en violeta: la carta de ${b}. Las líneas del centro son los aspectos entre las dos cartas.`,
    keyContactsTitle: "Contactos clave",
    keyContactsNote:
      "Los contactos más fuertes entre las dos cartas, un punto de partida para la lectura. El Sol y la Luna cuentan más, luego Venus y Marte, y después los demás planetas; una conjunción cuenta más que un sextil, y un aspecto exacto más que uno amplio. Un contacto con una Luna calculada sin hora de nacimiento cuenta la mitad, porque esa Luna es aproximada. Un planeta sobre el Ascendente o el Medio Cielo de la otra persona cuenta tanto como uno sobre su Sol. Quedan fuera los contactos entre Urano, Neptuno y Plutón: los comparten las personas nacidas con pocos años de diferencia.",
    themesTitle: "Cómo se encuentran las dos cartas",
    themesNote: `Aspectos entre los planetas de una persona y los de la otra, agrupados por tema, primero los más exactos. Los temas son una guía orientativa: un mismo contacto puede leerse de más de una manera. Orbes de hasta ${luminary}° con el Sol o la Luna y de ${other}° en los demás casos (${sextile.luminary}° y ${sextile.other}° en los sextiles).`,
    themes: {
      attraction: {
        title: "Atracción",
        description: "Donde las dos personas pueden acercarse: calidez, cariño y deseo, en cualquier tipo de vínculo.",
      },
      communication: {
        title: "Comunicación",
        description: "Cómo pueden hablar, pensar juntas y entenderse.",
      },
      support: {
        title: "Apoyo",
        description: "Donde las cosas pueden fluir con facilidad y cada una puede apoyarse en la otra.",
      },
      friction: {
        title: "Fricción",
        description: "Donde puede haber roces: una tensión que también puede ayudar a crecer a las dos.",
      },
    } satisfies ThemeCopy,
    noneInTheme: "No hay contactos cercanos aquí.",
    noAspects: "No hay aspectos cercanos entre las dos cartas.",
    approximate:
      "Sin hora de nacimiento, la Luna puede desviarse varios grados, así que los contactos con esa Luna son aproximados.",
    planetOf: (name: string, planet: string) => `${planet} de ${name}`,
    housesTitle: "En las casas de la otra persona",
    housesNote: `Los planetas de cada persona en las casas de la otra: las áreas de la vida de la otra que tocan y lo que aporta cada uno. Una casa con ${FOCUS_HOUSE} o más es un foco; las casas ${listOf(RELATIONSHIP_HOUSES.map(String), "y")} se leen como las que tocan el vínculo más de cerca.`,
    focusTag: "Foco",
    relationshipTag: "Casa del vínculo",
    angleTag: "Ángulo",
    angles: { ascendant: "Ascendente", midheaven: "Medio Cielo" },
    oppositeAngles: { ascendant: "Descendente", midheaven: "Fondo del Cielo (IC)" },
    angleOf: (name: string, angle: string) => `${angle} de ${name}`,
    onOpposite: (name: string, angle: string) => `en el ${angle} de ${name}`,
    onAnglesOf: (a: string, b: string) => `Planetas de ${a} en el Ascendente y el Medio Cielo de ${b}`,
    noAngleContacts: (a: string, b: string) =>
      `Ningún planeta de ${a} está cerca del Ascendente ni del Medio Cielo de ${b}.`,
    inHousesOf: (a: string, b: string) => `Planetas de ${a} en las casas de ${b}`,
    noHouses: (name: string, timeKnown: boolean) =>
      timeKnown
        ? `Las casas de ${name} necesitan un lugar de nacimiento.`
        : `Las casas de ${name} necesitan una hora de nacimiento.`,
    summary: {
      button: "Describir estas dos cartas en palabras sencillas",
      unavailable: "No hemos podido poner este vínculo en palabras. Inténtalo de nuevo en un minuto.",
      title: "Este vínculo en palabras sencillas",
      loading: "Poniendo este vínculo en palabras…",
      disclaimer:
        "Escrito por una IA, inspirado en las dos cartas natales. Una invitación a reflexionar, no un veredicto sobre la relación.",
    },
  },
} as const satisfies Record<Language, unknown>;
