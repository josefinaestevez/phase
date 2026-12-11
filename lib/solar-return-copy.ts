import type { Language } from "@/lib/language";
import { COMPARISON_ORBS } from "@/lib/natal/orbs";

// The orbs the aspects note states, from the calculation itself so the two can't drift apart.
const { luminary, other } = COMPARISON_ORBS.conjunction;
const sextile = COMPARISON_ORBS.sextile;

/** Copy for the Solar return page: the year and place the chart is cast for, and what it shows. */
export const solarReturnCopy = {
  en: {
    title: (forSelf: boolean) => (forSelf ? "Your solar return" : "Solar return"),
    intro: (forSelf: boolean) =>
      `A solar return is the chart for the exact moment the Sun comes back to where it was at ${
        forSelf ? "your" : "their"
      } birth. It is read as a picture of the year that starts on that birthday, and it changes with where ${
        forSelf ? "you are" : "they are"
      } that day.`,
    loading: "Casting the solar return…",
    error: "We couldn't calculate this solar return right now.",
    retry: "Try again",
    year: "Year",
    place: "Place",
    birthplace: "birthplace",
    changePlace: "Change place",
    useBirthplace: "Use the birthplace",
    placeLabel: "Place of the solar return",
    placeHelp: "Where the person is on their birthday. Search for a place and pick a result.",
    momentLabel: "Moment of the return",
    noHouses: "The angles and houses need a place. Choose where the person is on their birthday to see them.",
    approximate:
      "Without a birth time the return moment is only close, so the angles and houses may be off by several hours of the day.",
    wheelLabel:
      "Chart wheel of the solar return: planets, signs, houses and aspects. The same details are listed below.",
    wheelLabelNoHouses:
      "Chart wheel of the solar return: planets, signs and aspects. The same details are listed below.",
    compare: {
      title: "The year against the birth chart",
      intro: (forSelf: boolean) =>
        `A solar return is usually read in light of ${forSelf ? "your" : "the"} birth chart: where the year's chart falls among its houses, and the aspects the year's planets make to the birth planets.`,
      wheelLabel:
        "Two-chart wheel: the birth chart inside, the solar return in the outer ring, and the aspects between them. The same details are listed below.",
      wheelLegend:
        "Inside: the birth chart, with its houses, Ascendant (AC) and Midheaven (MC). Outer ring, in purple: the solar return, with dashed lines for its own AC and MC. Lines in the middle: aspects between the two charts.",
      wheelLegendNoHouses:
        "0° Aries is on the left. Inside: the birth chart. Outer ring, in purple: the solar return. Lines in the middle: aspects between the two charts.",
      wheelLegendReturnAngles:
        "0° Aries is on the left. Inside: the birth chart. Outer ring, in purple: the solar return, with dashed lines for its Ascendant (AC) and Midheaven (MC). Lines in the middle: aspects between the two charts.",
      view: "Show",
      thisYear: "This year",
      against: (forSelf: boolean) => (forSelf ? "Against my birth chart" : "Against the birth chart"),
      highlights: "Highlights",
      focus: "The year's focus",
      focusApproximate:
        "Without a birth time the return moment is only close, so this house is uncertain: it could be another one.",
      focusText: (house: string, theme: string) =>
        `The year's focus: in the year's own chart, the Sun falls in the ${house} house (${theme}). It is often read as where the year puts its weight.`,
      ascendantIn: (house: string, theme: string) =>
        `The year's Ascendant falls in the ${house} house of the birth chart (${theme}): the area of life the year opens onto.`,
      tightest: "Tightest aspects to the birth chart",
      inNatalHouses: "Where the year falls in the birth chart",
      inNatalHousesNote:
        "The year's angles and planets, grouped by the birth chart house they fall in: the areas of life the year touches.",
      ascendant: "Ascendant",
      midheaven: "Midheaven",
      // Without a time the time is what's missing (the forms always send a place's coordinates); with one, the place.
      noNatalHouses: (timeKnown: boolean) =>
        `The birth chart's houses need a ${timeKnown ? "birthplace" : "birth time"}. With it, this shows which areas of life the year's chart falls in.`,
      allAspects: (count: number) => `All ${count} aspects to the birth chart`,
      returnPlanet: (planet: string) => `Year's ${planet}`,
      natalPlanet: (planet: string) => `birth ${planet}`,
      noAspects: "No close aspects between the two charts.",
      aspectsNote: `Tightest first. Orbs up to ${luminary}° when the Sun or Moon is involved and ${other}° otherwise (${sextile.luminary}° and ${sextile.other}° for sextiles). The Sun to itself is left out: in a solar return it is always exact.`,
    },
    summary: {
      button: "Describe this year in plain words",
      unavailable: "Couldn't put this year into words right now. Try again in a minute.",
      title: "Your year in plain words",
      loading: "Putting your year into words…",
      disclaimer:
        "Written by an AI, inspired by your solar return. A prompt for reflection, not a forecast of what will happen.",
      other: {
        button: "Describe this year in plain words",
        unavailable: "Couldn't put this year into words right now. Try again in a minute.",
        title: "This year in plain words",
        loading: "Putting this year into words…",
        disclaimer:
          "Written by an AI, inspired by this solar return. A prompt for reflection, not a forecast of what will happen.",
      },
    },
  },
  es: {
    title: (forSelf: boolean) => (forSelf ? "Tu revolución solar" : "Revolución solar"),
    intro: (forSelf: boolean) =>
      `La revolución solar es la carta del momento exacto en que el Sol vuelve a donde estaba en ${
        forSelf ? "tu" : "su"
      } nacimiento. Se lee como una imagen del año que empieza en ese cumpleaños, y cambia según dónde ${
        forSelf ? "estés" : "esté"
      } ese día.`,
    loading: "Calculando la revolución solar…",
    error: "No hemos podido calcular esta revolución solar en este momento.",
    retry: "Volver a intentar",
    year: "Año",
    place: "Lugar",
    birthplace: "lugar de nacimiento",
    changePlace: "Cambiar lugar",
    useBirthplace: "Usar el lugar de nacimiento",
    placeLabel: "Lugar de la revolución solar",
    placeHelp: "Donde está la persona el día de su cumpleaños. Busca un lugar y elige un resultado.",
    momentLabel: "Momento del retorno",
    noHouses:
      "Los ángulos y las casas necesitan un lugar. Elige dónde está la persona el día de su cumpleaños para verlos.",
    approximate:
      "Sin hora de nacimiento, el momento del retorno es solo aproximado, así que los ángulos y las casas pueden desviarse varias horas del día.",
    wheelLabel:
      "Rueda de la revolución solar con planetas, signos, casas y aspectos. Debajo se detallan los mismos datos.",
    wheelLabelNoHouses:
      "Rueda de la revolución solar con planetas, signos y aspectos. Debajo se detallan los mismos datos.",
    compare: {
      title: "El año frente a la carta natal",
      intro: (forSelf: boolean) =>
        `La revolución solar suele leerse a la luz de ${forSelf ? "tu" : "la"} carta natal: en qué casas cae la carta del año y qué aspectos forman sus planetas con los planetas natales.`,
      wheelLabel:
        "Rueda doble: la carta natal dentro, la revolución solar en el anillo exterior y los aspectos entre ambas. Debajo se detallan los mismos datos.",
      wheelLegend:
        "Dentro: la carta natal, con sus casas, Ascendente (AC) y Medio Cielo (MC). En el anillo exterior, en violeta: la revolución solar, con líneas punteadas para su propio AC y MC. Las líneas del centro son los aspectos entre las dos cartas.",
      wheelLegendNoHouses:
        "A la izquierda está 0° de Aries. Dentro: la carta natal. En el anillo exterior, en violeta: la revolución solar. Las líneas del centro son los aspectos entre las dos cartas.",
      wheelLegendReturnAngles:
        "A la izquierda está 0° de Aries. Dentro: la carta natal. En el anillo exterior, en violeta: la revolución solar, con líneas punteadas para su Ascendente (AC) y su Medio Cielo (MC). Las líneas del centro son los aspectos entre las dos cartas.",
      view: "Mostrar",
      thisYear: "Este año",
      against: (forSelf: boolean) => (forSelf ? "Frente a mi carta natal" : "Frente a la carta natal"),
      highlights: "Lo más destacado",
      focus: "El foco del año",
      focusApproximate:
        "Sin hora de nacimiento, el momento del retorno es solo aproximado, así que esta casa es incierta: podría ser otra.",
      focusText: (house: string, theme: string) =>
        `El foco del año: en la propia carta del año, el Sol cae en la casa ${house} (${theme}). Suele leerse como el lugar donde el año pone su peso.`,
      ascendantIn: (house: string, theme: string) =>
        `El Ascendente del año cae en la casa ${house} de la carta natal (${theme}): el área de la vida hacia la que se abre el año.`,
      tightest: "Aspectos más exactos con la carta natal",
      inNatalHouses: "Dónde cae el año en la carta natal",
      inNatalHousesNote:
        "Los ángulos y los planetas del año, agrupados según la casa natal en la que caen: las áreas de la vida que toca el año.",
      ascendant: "Ascendente",
      midheaven: "Medio Cielo",
      noNatalHouses: (timeKnown: boolean) =>
        `Las casas de la carta natal requieren ${timeKnown ? "un lugar de nacimiento. Con él" : "una hora de nacimiento. Con ella"}, aquí se ve en qué áreas de la vida cae la carta del año.`,
      allAspects: (count: number) => `Los ${count} aspectos con la carta natal`,
      returnPlanet: (planet: string) => `${planet} del año`,
      natalPlanet: (planet: string) => `${planet} natal`,
      noAspects: "No hay aspectos cercanos entre las dos cartas.",
      aspectsNote: `Primero los más exactos. Orbes de hasta ${luminary}° con el Sol o la Luna y de ${other}° en los demás casos (${sextile.luminary}° y ${sextile.other}° en los sextiles). Se omite el Sol consigo mismo: en una revolución solar siempre es exacto.`,
    },
    summary: {
      button: "Describir este año en palabras sencillas",
      unavailable: "No hemos podido poner este año en palabras. Inténtalo de nuevo en un minuto.",
      title: "Tu año en palabras sencillas",
      loading: "Poniendo tu año en palabras…",
      disclaimer:
        "Escrito por una IA, inspirado en tu revolución solar. Una invitación a reflexionar, no un pronóstico de lo que va a pasar.",
      other: {
        button: "Describir este año en palabras sencillas",
        unavailable: "No hemos podido poner este año en palabras. Inténtalo de nuevo en un minuto.",
        title: "Este año en palabras sencillas",
        loading: "Poniendo este año en palabras…",
        disclaimer:
          "Escrito por una IA, inspirado en esta revolución solar. Una invitación a reflexionar, no un pronóstico de lo que va a pasar.",
      },
    },
  },
} as const satisfies Record<Language, unknown>;
