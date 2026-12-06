import type { Language } from "@/lib/language";

/**
 * Static "Explain this" text for each section of a reading (#23), in English and Spanish. Term
 * definitions come from lib/glossary.ts (the single source); this module only frames them.
 *
 * Texts use `[shown text](glossary term)` for glossary links (parsed by lib/explain.ts). Values
 * passed in (`v`) are already marked up. `self` says whose details these are: the reader's own
 * ("you", tú) or someone else's (neutral), as in lib/readings/wording.ts.
 */

/** The three parts every explanation has, plus optional per-layer points shown under "how". */
export interface ExplanationText {
  what: string;
  how: string;
  points?: string[];
  why: string;
}

export interface TransitVars {
  /** The moving planet, linked, with an article where the language needs one ("the Sun", "Mars"). */
  theTransit: string;
  theNatal: string;
  /** The natal planet's name, without an article or link (the link is on `theNatal`). */
  natal: string;
  /** The aspect with its article: "a [square](square)", "una [cuadratura](square)". */
  anAspect: string;
  orb: string;
  intensity: string;
  points: string[];
}

export interface PlanetVars {
  thePlanet: string;
  sign: string;
  /** The house, linked ("[7th house](house-7)"), when the houses are known. */
  house?: string;
  planetWhy: string;
  points: string[];
}

export interface NodeVars {
  northSign: string;
  southSign: string;
  northHouse?: string;
  southHouse?: string;
  nodeType: string;
}

export interface AngleVars {
  ascendant: string;
  midheaven: string;
  points: string[];
}

const en = {
  toggle: "Explain this",
  what: "What it is",
  how: "How to read it",
  why: "Why it matters",
  /** Names the wheel's "Explain this" for screen readers. */
  wheelName: "chart wheel",
  roles: { today: "today", natal: "natal", aspect: "the aspect", planet: "the planet", sign: "the sign", house: "the house" },
  rising: (sign: string) => `${sign} rising`,
  midheavenIn: (sign: string) => `Midheaven in ${sign}`,
  approximate: (self: boolean) =>
    `Marked ≈: without a birth time, Phase assumes local noon. The Moon moves about 13° a day, so ${self ? "your" : "the"} [natal](natal) Moon may be up to about 7° off, sometimes in another sign, and anything involving it is approximate. See [birth time accuracy](birth time accuracy).`,

  transit: (v: TransitVars, self: boolean): ExplanationText => ({
    what: `This card is a [transit](transit): ${v.theTransit} in today’s sky forms ${v.anAspect} with the spot where ${v.theNatal} was when ${self ? "you were" : "this person was"} born, ${self ? "your" : "their"} [natal](natal) ${v.natal}.`,
    how: `Read it as two parts of life meeting: the moving planet is what’s active today, and the natal planet is the part of ${self ? "you" : "this person"} it touches. The aspect says how they meet. The [orb](orb) is ${v.orb}°, so Phase rates it ${v.intensity}: the closer to exact, the more noticeable.`,
    points: v.points,
    why: `Transits are about timing: they hint at what’s being stirred up in ${self ? "your" : "this person’s"} life right now. Take this as a cue for what to notice, not as a forecast.`,
  }),

  natalPositions: (self: boolean): ExplanationText => ({
    what: self
      ? "These are your [natal](natal) positions: the sign each planet was in when you were born. They never change, and every transit card above is measured against them."
      : "These are the [natal](natal) positions for these birth details: the sign each planet was in at birth. They never change, and every transit card above is measured against them.",
    how: "Each row is a planet, its sign and its degree within that sign, from 0° to 29°. The planet is the part of life (the [Sun](Sun) for identity, the [Moon](Moon) for emotions, [Venus](Venus) for relationships…), and the sign is the style it’s expressed in. Each sign has an [element](elements) and a [modality](modalities) that give it its character.",
    why: self
      ? "This is the fixed half of every transit: knowing where your planets sit shows why today’s sky touches some parts of your life and not others. The full birth chart adds houses and aspects."
      : "This is the fixed half of every transit: knowing where these planets sit shows why today’s sky touches some areas of life and not others. The full birth chart adds houses and aspects.",
  }),

  wheel: (hasHouses: boolean, self: boolean): ExplanationText => ({
    what: `The wheel is a map of the sky at the moment ${self ? "you were born, seen from your birthplace" : "this person was born, seen from their birthplace"}. The outer ring holds the twelve zodiac signs, the symbols inside are the planets and [lunar nodes](lunar nodes), and the lines across the middle are [aspects](aspect) between planets.${hasHouses
      ? " The inner numbers are the twelve [houses](house), and AC and MC mark the [Ascendant](ascendant) and the [Midheaven](midheaven)."
      : " Without houses, the wheel shows only the signs, planets and aspects."}`,
    how: `${hasHouses
      ? "The horizontal line is the horizon: the [Ascendant](ascendant), on the left, is where the sky met the eastern horizon, planets above the line were above the horizon and planets below it were below. The houses count counter-clockwise from the Ascendant."
      : "The signs run counter-clockwise, with 0° [Aries](Aries) on the left. Planets close together were close in the sky, and the colored lines join planets that form an aspect."} You don’t need to read it all at once: the lists below give the same details in words.`,
    why: `It’s ${self ? "your" : "the"} whole chart at a glance: clusters of planets show where energy gathers, and the lines show which parts of ${self ? "you" : "the chart"} talk to each other. It’s the fixed map that [transits](transit) are read against.`,
  }),

  planet: (v: PlanetVars, self: boolean): ExplanationText => ({
    what: `This line shows where ${v.thePlanet} was when ${self ? "you were" : "this person was"} born: in ${v.sign}${v.house ? `, in ${self ? "your" : "the"} ${v.house}` : ""}.`,
    how: `Read it in layers: the planet says what part of life is involved, the sign how it’s expressed${v.house ? ", and the house where in life it tends to show up" : ""}.`,
    points: v.points,
    why: `${v.planetWhy} Together, planet, sign${v.house ? " and house" : ""} make one sentence about ${self ? "you" : "this person"}: a tendency to explore, not a rule about who ${self ? "you must" : "they must"} be.`,
  }),

  nodes: (v: NodeVars, self: boolean): ExplanationText => ({
    what: `The [lunar nodes](lunar nodes) are two points, not planets: where the Moon’s path crosses the Sun’s. ${self ? "Your" : "The"} North Node (☊) is in ${v.northSign}${v.northHouse ? `, in the ${v.northHouse}` : ""}, and ${self ? "your" : "the"} South Node (☋) sits exactly opposite, in ${v.southSign}${v.southHouse ? `, in the ${v.southHouse}` : ""}.`,
    how: `Many astrologers read the South Node as what comes naturally, ${self ? "the habits you already know" : "familiar habits"}, and the North Node as the direction of growth. As with planets, each node’s sign says the style${v.northHouse ? " and its house the area of life" : ""}. Phase uses the ${v.nodeType}; you can switch it under Chart settings.`,
    why: "They add a sense of direction to the chart, a pull between the familiar and the new. A planet close to either node is listed among the aspects as a [conjunction](conjunction), often read as tied to that pull.",
  }),

  angles: (v: AngleVars, self: boolean): ExplanationText => ({
    what: `These are the chart’s two main angles. The [Ascendant](ascendant), or rising sign, is the sign that was rising on the eastern horizon when ${self ? "you were" : "this person was"} born: ${v.ascendant}. The [Midheaven](midheaven) is the highest point of the sky at that moment: ${v.midheaven}.`,
    how: `The Ascendant colors how ${self ? "you meet the world and the first impression you give" : "someone meets the world and the first impression they give"}, and starts the [1st house](house-1). The Midheaven colors public life and direction, and in most house systems starts the [10th house](house-10).`,
    points: v.points,
    why: `They’re the most time-sensitive part of the chart: the Ascendant changes sign about every two hours, so they’re what sets ${self ? "your" : "this"} chart apart from others born the same day. That’s why they need an accurate [birth time](birth time accuracy).`,
  }),

  houses: (system: string, self: boolean): ExplanationText => ({
    what: `The twelve [houses](house) divide the sky at ${self ? "your" : "this person’s"} birth into areas of everyday life, from the [1st](house-1) (self and body) to the [12th](house-12) (rest and solitude). Each row shows a house, the sign and degree where it starts (its cusp) and its area of life.`,
    how: `A planet’s house shows where in life its themes tend to play out; you’ll find it next to each planet above. The sign on a cusp adds its style to that area. A house without planets isn’t empty of meaning, just less in focus. This chart uses ${system} houses; other [house systems](house systems) can move a planet near a cusp into the next house.`,
    why: `Houses turn the chart from “what kind of energy” into “where in ${self ? "your" : "this person’s"} life”. They depend on the exact birth time: a few minutes can shift a cusp.`,
  }),

  aspects: (count: number, self: boolean): ExplanationText => ({
    what: `[Aspects](aspect) are angles between two planets in ${self ? "your" : "this"} chart. Each row names two planets and the angle between them: [conjunction](conjunction), [sextile](sextile), [square](square), [trine](trine) or [opposition](opposition).${count === 0 ? " None fall within the allowed orbs in this chart, which is rare but nothing to worry about." : ""}`,
    how: "Read each one as a conversation between two parts of life: the planets say which, the aspect says how. Trines and sextiles tend to flow; squares and oppositions bring friction that pushes growth; a conjunction blends the two. The [orb](orb) is how far from exact it is: the smaller, the stronger.",
    why: "Aspects are where a chart comes alive: they show which traits work together easily and which pull against each other, and where that tension can turn into growth.",
  }),
};

type ExplainCopy = typeof en;

const es: ExplainCopy = {
  toggle: "Explicar esto",
  what: "Qué es",
  how: "Cómo leerlo",
  why: "Por qué importa",
  wheelName: "rueda de la carta",
  roles: { today: "hoy", natal: "natal", aspect: "el aspecto", planet: "el planeta", sign: "el signo", house: "la casa" },
  rising: (sign: string) => `Ascendente en ${sign}`,
  midheavenIn: (sign: string) => `Medio Cielo en ${sign}`,
  approximate: (self: boolean) =>
    `Marcado con ≈: sin hora de nacimiento, Phase usa el mediodía local. La Luna avanza unos 13° por día, así que ${self ? "tu" : "la"} Luna [natal](natal) puede estar desviada hasta unos 7°, a veces en otro signo, y todo lo que la involucra es aproximado. Más información en [precisión de la hora de nacimiento](birth time accuracy).`,

  transit: (v, self) => ({
    what: `Esta tarjeta muestra un [tránsito](transit): ${v.theTransit} en el cielo de hoy forma ${v.anAspect} con el punto donde estaba ${v.theNatal} cuando ${self ? "naciste, es decir, tu" : "nació esta persona, es decir, su"} ${v.natal} [natal](natal).`,
    how: `Léelo como dos áreas de la vida que se encuentran: el planeta en movimiento es lo que se activa hoy, y el planeta natal, la parte ${self ? "de ti" : "de esta persona"} que recibe el contacto. El aspecto indica cómo se encuentran. El [orbe](orb) es de ${v.orb}°, así que Phase lo considera ${v.intensity}: cuanto más cerca del ángulo exacto, más se nota.`,
    points: v.points,
    why: `Los tránsitos hablan del momento: sugieren qué se está moviendo ${self ? "en tu vida" : "en la vida de esta persona"} ahora. Tómalo como una pista de qué observar, no como un pronóstico.`,
  }),

  natalPositions: (self) => ({
    what: self
      ? "Estas son tus posiciones [natales](natal): el signo en el que estaba cada planeta cuando naciste. No cambian nunca, y cada tarjeta de tránsito se mide en relación con ellas."
      : "Estas son las posiciones [natales](natal) de estos datos de nacimiento: el signo en el que estaba cada planeta al nacer. No cambian nunca, y cada tarjeta de tránsito se mide en relación con ellas.",
    how: "Cada fila muestra un planeta, su signo y su grado dentro de ese signo, de 0° a 29°. El planeta es el área de la vida (el [Sol](Sun), la identidad; la [Luna](Moon), las emociones; [Venus](Venus), los vínculos…) y el signo, el estilo con que se expresa. Cada signo tiene un [elemento](elements) y una [modalidad](modalities) que le dan su carácter.",
    why: self
      ? "Es la mitad fija de cada tránsito: saber dónde están tus planetas ayuda a ver por qué el cielo de hoy toca algunas áreas de tu vida y no otras. La carta natal completa suma las casas y los aspectos."
      : "Es la mitad fija de cada tránsito: saber dónde están estos planetas ayuda a ver por qué el cielo de hoy toca algunas áreas de la vida y no otras. La carta natal completa suma las casas y los aspectos.",
  }),

  wheel: (hasHouses, self) => ({
    what: `La rueda es un mapa del cielo en el momento en que ${self ? "naciste, visto desde tu lugar de nacimiento" : "nació esta persona, visto desde su lugar de nacimiento"}. El anillo exterior contiene los doce signos del zodíaco, los símbolos de adentro son los planetas y los [nodos lunares](lunar nodes), y las líneas que cruzan el centro son los [aspectos](aspect) entre planetas.${hasHouses
      ? " Los números interiores son las doce [casas](house), y AC y MC marcan el [Ascendente](ascendant) y el [Medio Cielo](midheaven)."
      : " Sin casas, la rueda muestra solo los signos, los planetas y los aspectos."}`,
    how: `${hasHouses
      ? "La línea horizontal es el horizonte: el [Ascendente](ascendant), a la izquierda, es el punto del horizonte oriental; los planetas por encima de la línea estaban sobre el horizonte y los de abajo, por debajo. Las casas se cuentan en sentido antihorario desde el Ascendente."
      : "Los signos avanzan en sentido antihorario, con 0° de [Aries](Aries) a la izquierda. Los planetas cercanos entre sí estaban cerca en el cielo, y las líneas de colores unen los planetas que forman un aspecto."} No hace falta leerla toda de una vez: las listas de abajo dan los mismos datos en palabras.`,
    why: `Es ${self ? "toda tu carta" : "toda la carta"} de un vistazo: los grupos de planetas muestran dónde se concentra la energía y las líneas, qué partes ${self ? "de ti" : "de la carta"} dialogan entre sí. Es el mapa fijo con el que se leen los [tránsitos](transit).`,
  }),

  planet: (v, self) => ({
    what: `Esta línea muestra dónde estaba ${v.thePlanet} cuando ${self ? "naciste" : "nació esta persona"}: en ${v.sign}${v.house ? `, en ${self ? "tu" : "la"} ${v.house}` : ""}.`,
    how: `Léelo por capas: el planeta indica qué área de la vida entra en juego; el signo, cómo se expresa${v.house ? "; y la casa, en qué ámbito de la vida suele aparecer" : ""}.`,
    points: v.points,
    why: `${v.planetWhy} Juntos, el planeta${v.house ? ", el signo y la casa" : " y el signo"} forman una frase sobre ${self ? "ti" : "esta persona"}: una tendencia para explorar, no una regla sobre quién ${self ? "tienes" : "tiene"} que ser.`,
  }),

  nodes: (v, self) => ({
    what: `Los [nodos lunares](lunar nodes) son dos puntos, no planetas: donde la trayectoria de la Luna cruza la del Sol. ${self ? "Tu" : "El"} nodo norte (☊) está en ${v.northSign}${v.northHouse ? `, en la ${v.northHouse}` : ""}, y ${self ? "tu" : "el"} nodo sur (☋), exactamente enfrente, en ${v.southSign}${v.southHouse ? `, en la ${v.southHouse}` : ""}.`,
    how: `Muchas personas leen el nodo sur como lo que sale con naturalidad, ${self ? "los hábitos que ya conoces" : "los hábitos conocidos"}, y el nodo norte como la dirección de crecimiento. Como con los planetas, el signo de cada nodo indica el estilo${v.northHouse ? " y su casa, el ámbito de la vida" : ""}. Phase usa el ${v.nodeType}; puedes cambiarlo en «Configuración de la carta».`,
    why: "Le dan a la carta un sentido de dirección, una tensión entre lo conocido y lo nuevo. Un planeta cerca de cualquiera de los nodos aparece entre los aspectos como [conjunción](conjunction), y se suele leer como ligado a esa tensión.",
  }),

  angles: (v, self) => ({
    what: `Son los dos ángulos principales de la carta. El [Ascendente](ascendant), o signo ascendente, es el signo que asomaba por el horizonte oriental cuando ${self ? "naciste" : "nació esta persona"}: ${v.ascendant}. El [Medio Cielo](midheaven) es el punto más alto del cielo en ese momento: ${v.midheaven}.`,
    how: `El Ascendente tiñe cómo ${self ? "te presentas al mundo y la primera impresión que das" : "se presenta al mundo esta persona y la primera impresión que da"}, y marca el inicio de la [casa 1](house-1). El Medio Cielo tiñe la vida pública y el rumbo, y en la mayoría de los sistemas de casas marca el inicio de la [casa 10](house-10).`,
    points: v.points,
    why: `Son la parte de la carta más sensible a la hora: el Ascendente cambia de signo aproximadamente cada dos horas, así que son lo que distingue ${self ? "tu" : "esta"} carta de la de otras personas nacidas el mismo día. Por eso necesitan una [hora de nacimiento](birth time accuracy) precisa.`,
  }),

  houses: (system, self) => ({
    what: `Las doce [casas](house) dividen el cielo ${self ? "de tu nacimiento" : "del nacimiento de esta persona"} en ámbitos de la vida cotidiana, desde la [casa 1](house-1) (identidad y cuerpo) hasta la [casa 12](house-12) (descanso y soledad). Cada fila muestra una casa, el signo y el grado donde empieza (su cúspide) y su ámbito de la vida.`,
    how: `La casa de un planeta muestra en qué ámbito de la vida suelen aparecer sus temas; la encontrarás junto a cada planeta, más arriba. El signo de una cúspide le suma su estilo a ese ámbito. Una casa sin planetas no está vacía de sentido: solo tiene menos protagonismo. Esta carta usa el sistema de casas ${system}; otros [sistemas de casas](house systems) pueden pasar a la casa siguiente un planeta que esté cerca de una cúspide.`,
    why: `Las casas llevan la carta de «qué tipo de energía» a «en qué parte de ${self ? "tu" : "la"} vida». Dependen de la hora exacta de nacimiento: unos minutos pueden mover una cúspide.`,
  }),

  aspects: (count, self) => ({
    what: `Los [aspectos](aspect) son ángulos entre dos planetas de ${self ? "tu" : "esta"} carta. Cada fila nombra dos planetas y el ángulo que forman: [conjunción](conjunction), [sextil](sextile), [cuadratura](square), [trígono](trine) u [oposición](opposition).${count === 0 ? " En esta carta ninguno entra en los orbes admitidos, algo poco común pero sin importancia." : ""}`,
    how: "Lee cada uno como un diálogo entre dos áreas de la vida: los planetas dicen cuáles y el aspecto, cómo. Los trígonos y los sextiles suelen fluir; las cuadraturas y las oposiciones traen una fricción que impulsa a crecer; la conjunción mezcla ambos. El [orbe](orb) indica cuánto le falta para ser exacto: cuanto menor, más fuerte.",
    why: "En los aspectos la carta cobra vida: muestran qué rasgos colaboran con facilidad y cuáles tiran en direcciones opuestas, y dónde esa tensión puede convertirse en crecimiento.",
  }),
};

export const explainCopy: Record<Language, ExplainCopy> = { en, es };
