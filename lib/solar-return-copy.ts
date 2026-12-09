import type { Language } from "@/lib/language";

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
