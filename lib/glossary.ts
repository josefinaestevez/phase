import type { AspectType, Planet, ZodiacSign } from "@/types";
import type { Language } from "@/lib/translations";
import { houseTheme, ordinal } from "@/lib/natal/interpretations";
import { pageCopy } from "@/lib/page-copy";

/**
 * The astrology terms Phase uses, in English and Spanish. The single source for the inline
 * definitions (transit cards, "How to read this", the chart's terms) and the /glossary page.
 */

export type GlossaryGroup = "planets" | "signs" | "houses" | "aspects" | "points" | "techniques";

export const GLOSSARY_GROUPS: readonly GlossaryGroup[] = [
  "planets",
  "signs",
  "houses",
  "aspects",
  "points",
  "techniques",
];

type HouseNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type HouseTerm = `house-${HouseNumber}`;

export type GlossaryTerm =
  | AspectType
  | Planet
  | ZodiacSign
  | HouseTerm
  | "retrograde"
  | "elements"
  | "modalities"
  | "house"
  | "house systems"
  | "aspect"
  | "orb"
  | "ascendant"
  | "midheaven"
  | "lunar nodes"
  | "true node"
  | "mean node"
  | "natal"
  | "transit"
  | "natal vs transit"
  | "birth time accuracy"
  | "solar return"
  | "bi-wheel"
  | "synastry";

export interface GlossaryText {
  /** The term's name, as a heading. */
  name: string;
  /** One plain sentence; also shown inline next to the term. */
  definition: string;
  /** Why it matters for the reader. */
  why: string;
  /** Where it shows up in Phase. */
  where: string;
}

export interface GlossaryEntry {
  group: GlossaryGroup;
  en: GlossaryText;
  es: GlossaryText;
}

const SIGN_WHERE = {
  en: "In your birth chart, as the sign of each planet, node and angle and where each house starts, and at the foot of each transit card.",
  es: "En tu carta natal, como el signo de cada planeta, nodo y ángulo y donde empieza cada casa, y al pie de cada tarjeta de tránsito.",
};

const ASPECT_WHERE = {
  en: "In transit cards, in “How to read this” and in your birth chart’s list of aspects.",
  es: "En las tarjetas de tránsito, en «Cómo leer esto» y en la lista de aspectos de tu carta natal.",
};

const HOUSE_WHERE = {
  en: "In your birth chart’s Houses table and next to each planet in this house; houses need a birth time.",
  es: "En la tabla de casas de tu carta natal y junto a cada planeta de esta casa. Las casas requieren una hora de nacimiento.",
};

const OUTER_PLANET_WHERE = {
  en: "In your birth chart, and in transits as a moving planet touching your own planets.",
  es: "En tu carta natal y en los tránsitos, como planeta en movimiento que toca tus planetas.",
};

function sign(
  en: { definition: string; why: string; sun: string },
  es: { name: string; definition: string; why: string; sun: string },
  name: ZodiacSign
): GlossaryEntry {
  return {
    group: "signs",
    en: {
      name,
      definition: en.definition,
      why: `${en.why} The Sun passes through it from about ${en.sun}.`,
      where: SIGN_WHERE.en,
    },
    es: {
      name: es.name,
      definition: es.definition,
      why: `${es.why} El Sol lo recorre aproximadamente ${es.sun}.`,
      where: SIGN_WHERE.es,
    },
  };
}

function house(n: HouseNumber, why: { en: string; es: string }): GlossaryEntry {
  const text = (language: Language): GlossaryText => ({
    name: pageCopy[language].houseLabel(ordinal(n, language)),
    definition: `${pageCopy[language].areaOfLife}: ${houseTheme(n, language)}.`,
    why: why[language],
    where: HOUSE_WHERE[language],
  });
  return { group: "houses", en: text("en"), es: text("es") };
}

/** In page order: grouped, and within each group in reading order. */
export const GLOSSARY: Record<GlossaryTerm, GlossaryEntry> = {
  // Planets
  Sun: {
    group: "planets",
    en: {
      name: "Sun",
      definition: "Associated with your sense of self, purpose and vitality.",
      why: "It’s the heart of the chart: its sign is the one most people call their star sign.",
      where: "In your birth chart, and in transits, where it touches each of your planets for a week or two at a time.",
    },
    es: {
      name: "Sol",
      definition: "Se asocia con la identidad, el propósito y la vitalidad.",
      why: "Es el centro de la carta: su signo es el que la mayoría de la gente llama «mi signo».",
      where: "En tu carta natal y en los tránsitos, donde toca cada uno de tus planetas durante una o dos semanas.",
    },
  },
  Moon: {
    group: "planets",
    en: {
      name: "Moon",
      definition: "Associated with emotions, moods and what makes you feel safe.",
      why: "It moves the fastest, through a whole sign in about two and a half days, so its transits come and go within a day or so.",
      where:
        "In your birth chart and in transits; without a birth time, its natal position may be off by up to about 7°.",
    },
    es: {
      name: "Luna",
      definition: "Se asocia con las emociones, los estados de ánimo y lo que te da seguridad.",
      why: "Es la que se mueve más rápido: recorre un signo entero en unos dos días y medio, así que sus tránsitos van y vienen en alrededor de un día.",
      where:
        "En tu carta natal y en los tránsitos. Sin una hora de nacimiento, su posición natal puede desviarse hasta unos 7°.",
    },
  },
  Mercury: {
    group: "planets",
    en: {
      name: "Mercury",
      definition: "Associated with thinking, communication and everyday decisions.",
      why: "Its transits often show up in conversations, messages, plans and how quickly you make up your mind.",
      where: "In your birth chart and in transits; it turns retrograde about three times a year.",
    },
    es: {
      name: "Mercurio",
      definition: "Se asocia con el pensamiento, la comunicación y las decisiones cotidianas.",
      why: "Sus tránsitos suelen notarse en las conversaciones, los mensajes, los planes y en lo rápido que te decides.",
      where: "En tu carta natal y en los tránsitos. Se vuelve retrógrado unas tres veces al año.",
    },
  },
  Venus: {
    group: "planets",
    en: {
      name: "Venus",
      definition: "Associated with relationships, pleasure, beauty and what you value.",
      why: "Its position hints at how you connect with others, what you find beautiful and what makes you feel appreciated.",
      where: "In your birth chart and in transits, where it tends to bring a softer, more social tone.",
    },
    es: {
      name: "Venus",
      definition: "Se asocia con los vínculos, el placer, la belleza y lo que valoras.",
      why: "Su posición da pistas sobre cómo te vinculas, qué te parece bello y qué te hace sentir que te valoran.",
      where: "En tu carta natal y en los tránsitos, donde suele aportar un tono más amable y sociable.",
    },
  },
  Mars: {
    group: "planets",
    en: {
      name: "Mars",
      definition: "Associated with energy, drive, assertiveness and taking action.",
      why: "It shows how you go after what you want and how you deal with anger and competition.",
      where: "In your birth chart and in transits, which can feel like a burst of energy or of impatience.",
    },
    es: {
      name: "Marte",
      definition: "Se asocia con la energía, la iniciativa, la determinación y la acción.",
      why: "Muestra cómo vas tras lo que quieres y cómo manejas el enojo y la competencia.",
      where: "En tu carta natal y en los tránsitos, que pueden sentirse como un impulso de energía o de impaciencia.",
    },
  },
  Jupiter: {
    group: "planets",
    en: {
      name: "Jupiter",
      definition: "Associated with growth, optimism, learning and opportunity.",
      why: "It spends about a year in each sign, so its transits mark longer seasons of growth, or of overdoing it.",
      where: "In your birth chart and in transits, which can last for weeks.",
    },
    es: {
      name: "Júpiter",
      definition: "Se asocia con el crecimiento, el optimismo, el aprendizaje y las oportunidades.",
      why: "Pasa alrededor de un año en cada signo, así que sus tránsitos marcan etapas más largas de crecimiento o de exceso.",
      where: "En tu carta natal y en los tránsitos, que pueden durar semanas.",
    },
  },
  Saturn: {
    group: "planets",
    en: {
      name: "Saturn",
      definition: "Associated with responsibility, limits, effort and long-term structure.",
      why: "It takes about 29 years to go around the chart, so its transits mark slow tests, commitments and growing up.",
      where: "In your birth chart and in transits, which can last from weeks to months.",
    },
    es: {
      name: "Saturno",
      definition: "Se asocia con la responsabilidad, los límites, el esfuerzo y la estructura a largo plazo.",
      why: "Tarda unos 29 años en dar la vuelta a la carta, así que sus tránsitos marcan pruebas lentas, compromisos y maduración.",
      where: "En tu carta natal y en los tránsitos, que pueden durar de semanas a meses.",
    },
  },
  Uranus: {
    group: "planets",
    en: {
      name: "Uranus",
      definition: "Associated with change, surprises and the urge for freedom.",
      why: "It spends about seven years in each sign, so people born around the same time share it; its transits feel personal when they touch your planets.",
      where: OUTER_PLANET_WHERE.en,
    },
    es: {
      name: "Urano",
      definition: "Se asocia con el cambio, las sorpresas y la necesidad de libertad.",
      why: "Pasa unos siete años en cada signo, así que lo comparten quienes nacieron en la misma época. Sus tránsitos se vuelven personales cuando tocan tus planetas.",
      where: OUTER_PLANET_WHERE.es,
    },
  },
  Neptune: {
    group: "planets",
    en: {
      name: "Neptune",
      definition: "Associated with imagination, intuition, ideals and blurred lines.",
      why: "It spends about 14 years in each sign, so its transits unfold over months, often as fog, longing or inspiration.",
      where: OUTER_PLANET_WHERE.en,
    },
    es: {
      name: "Neptuno",
      definition: "Se asocia con la imaginación, la intuición, los ideales y los límites difusos.",
      why: "Pasa unos 14 años en cada signo, así que sus tránsitos se despliegan durante meses, a menudo como niebla, anhelo o inspiración.",
      where: OUTER_PLANET_WHERE.es,
    },
  },
  Pluto: {
    group: "planets",
    en: {
      name: "Pluto",
      definition: "Associated with deep, slow transformation and personal power.",
      why: "The slowest of all, it spends from about 12 to 30 years in a sign, so its transits work over a year or more and tend to mark deep change.",
      where: OUTER_PLANET_WHERE.en,
    },
    es: {
      name: "Plutón",
      definition: "Se asocia con las transformaciones lentas y profundas y el poder personal.",
      why: "Es el más lento: pasa entre unos 12 y 30 años en cada signo, así que sus tránsitos actúan durante un año o más y suelen marcar cambios profundos.",
      where: OUTER_PLANET_WHERE.es,
    },
  },
  retrograde: {
    group: "planets",
    en: {
      name: "Retrograde",
      definition: "Seen from Earth, the planet seemed to move backwards, often read as its themes turning inward.",
      why: "It’s an optical effect, not a real reversal, and the Sun and Moon never do it; many read it as a time to review or redo that planet’s themes.",
      where: "Marked ℞ in your birth chart’s list of planets and on the wheel.",
    },
    es: {
      name: "Retrógrado",
      definition:
        "Desde la Tierra, el planeta parecía retroceder. Se suele interpretar como un giro de sus temas hacia el interior.",
      why: "Es un efecto óptico, no un retroceso real, y el Sol y la Luna nunca lo están. Muchas personas lo leen como un momento para revisar o rehacer los temas de ese planeta.",
      where: "Se marca con ℞ en la lista de planetas de tu carta natal y en la rueda.",
    },
  },

  // Signs
  elements: {
    group: "signs",
    en: {
      name: "Elements",
      definition: "The four groups the signs fall into, fire, earth, air and water, each with a basic temperament.",
      why: "Fire (Aries, Leo, Sagittarius) is spirited, earth (Taurus, Virgo, Capricorn) practical, air (Gemini, Libra, Aquarius) curious and social, and water (Cancer, Scorpio, Pisces) emotional.",
      where:
        "On the Synastry page, as each person’s balance of elements; and each sign below names its element, so you can see which ones your planets lean toward.",
    },
    es: {
      name: "Elementos",
      definition:
        "Los cuatro grupos en los que se reparten los signos, fuego, tierra, aire y agua, cada uno con un temperamento básico.",
      why: "El fuego (Aries, Leo, Sagitario) es entusiasta; la tierra (Tauro, Virgo, Capricornio), práctica; el aire (Géminis, Libra, Acuario), curioso y sociable; y el agua (Cáncer, Escorpio, Piscis), emocional.",
      where:
        "En la página de sinastría, como el equilibrio de elementos de cada persona; y cada signo de este glosario indica su elemento, así puedes ver hacia cuáles se inclinan tus planetas.",
    },
  },
  modalities: {
    group: "signs",
    en: {
      name: "Modalities",
      definition:
        "The three ways the signs move energy: cardinal signs start things, fixed signs sustain them and mutable signs adapt.",
      why: "Cardinal: Aries, Cancer, Libra, Capricorn; fixed: Taurus, Leo, Scorpio, Aquarius; mutable: Gemini, Virgo, Sagittarius, Pisces. Together with the element, it gives each sign its character.",
      where: "On the Synastry page, as each person’s balance of modalities; and each sign below names its modality.",
    },
    es: {
      name: "Modalidades",
      definition:
        "Las tres formas en que los signos mueven la energía: los cardinales inician, los fijos sostienen y los mutables se adaptan.",
      why: "Cardinales: Aries, Cáncer, Libra y Capricornio; fijos: Tauro, Leo, Escorpio y Acuario; mutables: Géminis, Virgo, Sagitario y Piscis. Junto con el elemento, la modalidad le da a cada signo su carácter.",
      where:
        "En la página de sinastría, como el equilibrio de modalidades de cada persona; y cada signo de este glosario indica su modalidad.",
    },
  },
  Aries: sign(
    {
      definition: "A cardinal fire sign associated with courage, initiative and quick, direct starts.",
      why: "Planets in Aries tend to act fast and head-on.",
      sun: "March 21 to April 19",
    },
    {
      name: "Aries",
      definition:
        "Un signo de fuego cardinal asociado con el coraje, la iniciativa y los comienzos rápidos y directos.",
      why: "Los planetas en Aries suelen actuar rápido y de frente.",
      sun: "del 21 de marzo al 19 de abril",
    },
    "Aries"
  ),
  Taurus: sign(
    {
      definition: "A fixed earth sign associated with steadiness, comfort, the senses and patience.",
      why: "Planets in Taurus look for security and move at their own pace.",
      sun: "April 20 to May 20",
    },
    {
      name: "Tauro",
      definition: "Un signo de tierra fijo asociado con la estabilidad, el disfrute, los sentidos y la paciencia.",
      why: "Los planetas en Tauro buscan seguridad y avanzan a su propio ritmo.",
      sun: "del 20 de abril al 20 de mayo",
    },
    "Taurus"
  ),
  Gemini: sign(
    {
      definition: "A mutable air sign associated with curiosity, conversation, variety and quick thinking.",
      why: "Planets in Gemini want to learn, talk and try several things at once.",
      sun: "May 21 to June 20",
    },
    {
      name: "Géminis",
      definition:
        "Un signo de aire mutable asociado con la curiosidad, la conversación, la variedad y la agilidad mental.",
      why: "Los planetas en Géminis quieren aprender, conversar y probar varias cosas a la vez.",
      sun: "del 21 de mayo al 20 de junio",
    },
    "Gemini"
  ),
  Cancer: sign(
    {
      definition: "A cardinal water sign associated with care, home, memory and protecting what you love.",
      why: "Planets in Cancer act from feeling and look after their own.",
      sun: "June 21 to July 22",
    },
    {
      name: "Cáncer",
      definition:
        "Un signo de agua cardinal asociado con el cuidado, el hogar, la memoria y la protección de lo que quieres.",
      why: "Los planetas en Cáncer actúan desde la emoción y cuidan a los suyos.",
      sun: "del 21 de junio al 22 de julio",
    },
    "Cancer"
  ),
  Leo: sign(
    {
      definition: "A fixed fire sign associated with warmth, creativity, pride and generosity.",
      why: "Planets in Leo want to express themselves and be seen.",
      sun: "July 23 to August 22",
    },
    {
      name: "Leo",
      definition: "Un signo de fuego fijo asociado con la calidez, la creatividad, el orgullo y la generosidad.",
      why: "Los planetas en Leo quieren expresarse y que los vean.",
      sun: "del 23 de julio al 22 de agosto",
    },
    "Leo"
  ),
  Virgo: sign(
    {
      definition: "A mutable earth sign associated with attention to detail, usefulness, health and improvement.",
      why: "Planets in Virgo want to understand, sort and make things work better.",
      sun: "August 23 to September 22",
    },
    {
      name: "Virgo",
      definition: "Un signo de tierra mutable asociado con la atención al detalle, la utilidad, la salud y la mejora.",
      why: "Los planetas en Virgo quieren entender, ordenar y hacer que las cosas funcionen mejor.",
      sun: "del 23 de agosto al 22 de septiembre",
    },
    "Virgo"
  ),
  Libra: sign(
    {
      definition: "A cardinal air sign associated with balance, partnership, fairness and beauty.",
      why: "Planets in Libra seek harmony and work best alongside someone.",
      sun: "September 23 to October 22",
    },
    {
      name: "Libra",
      definition: "Un signo de aire cardinal asociado con el equilibrio, la pareja, la justicia y la belleza.",
      why: "Los planetas en Libra buscan armonía y funcionan mejor en compañía.",
      sun: "del 23 de septiembre al 22 de octubre",
    },
    "Libra"
  ),
  Scorpio: sign(
    {
      definition: "A fixed water sign associated with intensity, depth, loyalty and transformation.",
      why: "Planets in Scorpio go deep, feel strongly and don’t do things halfway.",
      sun: "October 23 to November 21",
    },
    {
      name: "Escorpio",
      definition: "Un signo de agua fijo asociado con la intensidad, la profundidad, la lealtad y la transformación.",
      why: "Los planetas en Escorpio van a fondo, sienten con fuerza y no hacen nada a medias.",
      sun: "del 23 de octubre al 21 de noviembre",
    },
    "Scorpio"
  ),
  Sagittarius: sign(
    {
      definition: "A mutable fire sign associated with adventure, meaning, honesty and the big picture.",
      why: "Planets in Sagittarius look for meaning, freedom and a wider view.",
      sun: "November 22 to December 21",
    },
    {
      name: "Sagitario",
      definition:
        "Un signo de fuego mutable asociado con la aventura, la búsqueda de sentido, la franqueza y la mirada amplia.",
      why: "Los planetas en Sagitario buscan sentido, libertad y horizontes más amplios.",
      sun: "del 22 de noviembre al 21 de diciembre",
    },
    "Sagittarius"
  ),
  Capricorn: sign(
    {
      definition: "A cardinal earth sign associated with ambition, discipline, patience and responsibility.",
      why: "Planets in Capricorn work steadily toward long-term goals.",
      sun: "December 22 to January 19",
    },
    {
      name: "Capricornio",
      definition:
        "Un signo de tierra cardinal asociado con la ambición, la disciplina, la paciencia y la responsabilidad.",
      why: "Los planetas en Capricornio trabajan con constancia hacia metas a largo plazo.",
      sun: "del 22 de diciembre al 19 de enero",
    },
    "Capricorn"
  ),
  Aquarius: sign(
    {
      definition: "A fixed air sign associated with independence, ideals, friendship and fresh ideas.",
      why: "Planets in Aquarius think for themselves and care about the group and the future.",
      sun: "January 20 to February 18",
    },
    {
      name: "Acuario",
      definition: "Un signo de aire fijo asociado con la independencia, los ideales, la amistad y las ideas nuevas.",
      why: "Los planetas en Acuario piensan por su cuenta y se interesan por el grupo y el futuro.",
      sun: "del 20 de enero al 18 de febrero",
    },
    "Aquarius"
  ),
  Pisces: sign(
    {
      definition: "A mutable water sign associated with empathy, imagination, sensitivity and letting go.",
      why: "Planets in Pisces are receptive, intuitive and sensitive to the mood around them.",
      sun: "February 19 to March 20",
    },
    {
      name: "Piscis",
      definition:
        "Un signo de agua mutable asociado con la empatía, la imaginación, la sensibilidad y el saber soltar.",
      why: "Los planetas en Piscis son receptivos, intuitivos y sensibles al clima que los rodea.",
      sun: "del 19 de febrero al 20 de marzo",
    },
    "Pisces"
  ),

  // Houses
  house: {
    group: "houses",
    en: {
      name: "House",
      definition: "One of twelve slices of the sky at your birth, each tied to an area of everyday life.",
      why: "A planet’s house shows where in life its themes are most likely to play out.",
      where:
        "In your birth chart’s Houses table, next to each planet and as the inner numbers on the wheel; houses need a birth time.",
    },
    es: {
      name: "Casa",
      definition: "Una de las doce secciones del cielo al nacer, cada una vinculada a un ámbito de la vida cotidiana.",
      why: "La casa de un planeta muestra en qué ámbito de la vida es más probable que se manifiesten sus temas.",
      where:
        "En la tabla de casas de tu carta natal, junto a cada planeta y en los números interiores de la rueda. Las casas requieren una hora de nacimiento.",
    },
  },
  "house systems": {
    group: "houses",
    en: {
      name: "House systems",
      definition:
        "Different methods for dividing the sky into the twelve houses, so a planet may land in a different house.",
      why: "Placidus, Phase’s default, is the most common today and Whole Sign the oldest; Koch, Equal, Porphyry and Regiomontanus are the other options. They mostly matter for planets near the edge of a house.",
      where:
        "Under Chart settings in your birth chart; near the poles, where some systems can’t be calculated, Phase uses Whole Sign houses.",
    },
    es: {
      name: "Sistemas de casas",
      definition:
        "Distintos métodos para dividir el cielo en las doce casas; según cuál uses, un planeta puede caer en otra casa.",
      why: "Placidus, el predeterminado de Phase, es el más usado hoy y signos enteros, el más antiguo; Koch, casas iguales, Porfirio y Regiomontano son las otras opciones. Importan sobre todo para los planetas que están cerca del límite de una casa.",
      where:
        "En «Configuración de la carta», dentro de tu carta natal. Cerca de los polos, donde algunos sistemas no se pueden calcular, Phase usa signos enteros.",
    },
  },
  "house-1": house(1, {
    en: "It starts with your rising sign and colors how you approach new things and how others first see you.",
    es: "Empieza con tu Ascendente y tiñe cómo encaras lo nuevo y cómo te perciben a primera vista.",
  }),
  "house-2": house(2, {
    en: "Planets here speak to how you earn and spend, and to your sense of self-worth.",
    es: "Los planetas aquí hablan de cómo ganas y gastas, y de tu autoestima.",
  }),
  "house-3": house(3, {
    en: "Planets here color how you think, talk and write, and the people and places close to you.",
    es: "Los planetas aquí influyen en cómo piensas, hablas y escribes, y en las personas y los lugares de tu entorno cercano.",
  }),
  "house-4": house(4, {
    en: "It sits at the bottom of the chart and speaks to where you come from and what makes a place feel like home.",
    es: "Está en la parte más baja de la carta y habla de dónde vienes y de qué hace que un lugar se sienta como tu hogar.",
  }),
  "house-5": house(5, {
    en: "Planets here show what you do for joy: hobbies, dating, creative work and, traditionally, children.",
    es: "Los planetas aquí muestran lo que haces por puro disfrute: pasatiempos, citas, proyectos creativos y, tradicionalmente, los hijos.",
  }),
  "house-6": house(6, {
    en: "Planets here speak to your habits, the day-to-day side of work, looking after your body and being useful.",
    es: "Los planetas aquí hablan de tus hábitos, del día a día del trabajo, del cuidado de tu cuerpo y de sentirte útil.",
  }),
  "house-7": house(7, {
    en: "It starts opposite your Ascendant, so it shows what you seek and meet in others: partners, close collaborators and open rivals.",
    es: "Empieza frente a tu Ascendente, así que muestra lo que buscas y encuentras en otras personas: pareja, socios y rivales declarados.",
  }),
  "house-8": house(8, {
    en: "Planets here speak to deep bonds and trust, shared money, debts and inheritances, and letting go.",
    es: "Los planetas aquí hablan de los vínculos profundos y la confianza, del dinero compartido, las deudas y las herencias, y de saber soltar.",
  }),
  "house-9": house(9, {
    en: "Planets here show how you widen your world: long journeys, study, philosophy and faith.",
    es: "Los planetas aquí muestran cómo amplías tu mundo: viajes largos, estudios, filosofía y fe.",
  }),
  "house-10": house(10, {
    en: "It sits at the top of the chart, near the Midheaven, and speaks to your public role and what you want to be known for.",
    es: "Está en lo alto de la carta, cerca del Medio Cielo, y habla de tu papel público y de aquello por lo que quieres que te reconozcan.",
  }),
  "house-11": house(11, {
    en: "Planets here show the people you gather with, the causes you join and what you hope for.",
    es: "Los planetas aquí muestran con quiénes te juntas, las causas a las que te sumas y lo que esperas del futuro.",
  }),
  "house-12": house(12, {
    en: "Planets here work quietly in the background: retreat, dreams, the unconscious and what you keep to yourself.",
    es: "Los planetas aquí actúan en segundo plano: el retiro, los sueños, el inconsciente y lo que guardas para ti.",
  }),

  // Aspects
  aspect: {
    group: "aspects",
    en: {
      name: "Aspect",
      definition: "A meaningful angle between two planets, which describes how their themes interact.",
      why: "Phase uses the five major aspects: conjunction, sextile, square, trine and opposition.",
      where: ASPECT_WHERE.en,
    },
    es: {
      name: "Aspecto",
      definition: "Un ángulo significativo entre dos planetas, que describe cómo se relacionan sus temas.",
      why: "Phase usa los cinco aspectos mayores: conjunción, sextil, cuadratura, trígono y oposición.",
      where: ASPECT_WHERE.es,
    },
  },
  conjunction: {
    group: "aspects",
    en: {
      name: "Conjunction",
      definition: "The two planets line up in the same spot, so their themes blend and feel amplified.",
      why: "It’s the most concentrated aspect: whether it feels easy or hard depends on which two planets meet.",
      where: ASPECT_WHERE.en,
    },
    es: {
      name: "Conjunción",
      definition: "Los dos planetas se alinean en el mismo lugar, de modo que sus temas se mezclan y se intensifican.",
      why: "Es el aspecto más concentrado: que se sienta fácil o difícil depende de qué dos planetas se encuentren.",
      where: ASPECT_WHERE.es,
    },
  },
  sextile: {
    group: "aspects",
    en: {
      name: "Sextile",
      definition: "The planets are 60° apart, an easy angle that offers small openings if you act on them.",
      why: "It’s gentle: the opportunity is there, but it usually needs a small step from you.",
      where: ASPECT_WHERE.en,
    },
    es: {
      name: "Sextil",
      definition: "Los planetas están a 60°. Es un ángulo favorable que ofrece pequeñas oportunidades si actúas.",
      why: "Es suave: la oportunidad está, pero suele pedirte un pequeño paso.",
      where: ASPECT_WHERE.es,
    },
  },
  square: {
    group: "aspects",
    en: {
      name: "Square",
      definition: "The planets are 90° apart, a tense angle that can feel like friction and prompts change.",
      why: "It can be uncomfortable, but it’s often where the most growth comes from.",
      where: ASPECT_WHERE.en,
    },
    es: {
      name: "Cuadratura",
      definition: "Los planetas están a 90°. Este ángulo tenso puede sentirse como fricción e invitar al cambio.",
      why: "Puede resultar incómoda, pero a menudo es de donde sale el mayor crecimiento.",
      where: ASPECT_WHERE.es,
    },
  },
  trine: {
    group: "aspects",
    en: {
      name: "Trine",
      definition: "The planets are 120° apart, a harmonious angle where things tend to flow with little effort.",
      why: "It brings ease and natural talent, though because it’s so comfortable it’s easy to take for granted.",
      where: ASPECT_WHERE.en,
    },
    es: {
      name: "Trígono",
      definition:
        "Los planetas están a 120°. Es un ángulo armónico en el que las cosas suelen fluir con poco esfuerzo.",
      why: "Trae facilidad y talento natural, aunque por ser tan cómodo es fácil darlo por sentado.",
      where: ASPECT_WHERE.es,
    },
  },
  opposition: {
    group: "aspects",
    en: {
      name: "Opposition",
      definition: "The planets sit on opposite sides of the sky, asking you to balance two pulls.",
      why: "It often shows up through other people, as a tug of war you can learn to balance.",
      where: ASPECT_WHERE.en,
    },
    es: {
      name: "Oposición",
      definition: "Los planetas están en lados opuestos del cielo y te invitan a equilibrar dos impulsos.",
      why: "Suele aparecer a través de otras personas, como un tira y afloja que puedes aprender a equilibrar.",
      where: ASPECT_WHERE.es,
    },
  },
  orb: {
    group: "aspects",
    en: {
      name: "Orb",
      definition: "How far, in degrees, the angle is from exact; the smaller it is, the stronger the influence.",
      why: "It tells you how loud a transit is: Phase calls it strong within 2°, moderate within 5° and mild beyond that.",
      where:
        "Next to every aspect in transit cards and in your birth chart; the chart lists the orbs it allows below its aspects.",
    },
    es: {
      name: "Orbe",
      definition:
        "La distancia en grados respecto al ángulo exacto. Cuanto menor es, más fuerte se considera la influencia.",
      why: "Indica con cuánta fuerza se siente un tránsito: Phase lo llama fuerte hasta 2°, moderado hasta 5° y leve a partir de ahí.",
      where:
        "Junto a cada aspecto, en las tarjetas de tránsito y en tu carta natal. Debajo de los aspectos de la carta se indican los orbes que se admiten.",
    },
  },

  // Chart points
  ascendant: {
    group: "points",
    en: {
      name: "Ascendant",
      definition: "The sign rising on the eastern horizon at your birth, linked to how you meet the world.",
      why: "Also called your rising sign, it starts the 1st house and colors first impressions; it changes sign about every two hours.",
      where: "In your birth chart’s angles and as AC on the wheel; it needs a birth time.",
    },
    es: {
      name: "Ascendente",
      definition:
        "El signo que aparecía en el horizonte oriental cuando naciste, asociado a cómo te presentas al mundo.",
      why: "También llamado signo ascendente, marca el inicio de la casa 1 y tiñe la primera impresión que das. Cambia de signo aproximadamente cada dos horas.",
      where: "En los ángulos de tu carta natal y como AC en la rueda. Requiere una hora de nacimiento.",
    },
  },
  midheaven: {
    group: "points",
    en: {
      name: "Midheaven",
      definition: "The highest point of the sky at your birth, linked to your public life and direction.",
      why: "It points to career, reputation and what you’re working toward, and starts the 10th house in most house systems.",
      where: "In your birth chart’s angles and as MC on the wheel; it needs a birth time.",
    },
    es: {
      name: "Medio Cielo",
      definition: "El punto más alto del cielo en el momento de tu nacimiento, asociado a tu vida pública y tu rumbo.",
      why: "Señala la carrera, la reputación y aquello hacia lo que trabajas, y en la mayoría de los sistemas de casas marca el inicio de la casa 10.",
      where: "En los ángulos de tu carta natal y como MC en la rueda. Requiere una hora de nacimiento.",
    },
  },
  "lunar nodes": {
    group: "points",
    en: {
      name: "Lunar nodes",
      definition:
        "Where the Moon's path crosses the Sun's, often read as the North Node's growth and the South Node's habits.",
      why: "They are points, not bodies, and always sit exactly opposite each other; many read them as a pull between what’s familiar and where you’re growing.",
      where:
        "In your birth chart’s list of planets and nodes (☊ North, ☋ South), with conjunctions to your planets among the aspects.",
    },
    es: {
      name: "Nodos lunares",
      definition:
        "Los puntos donde se cruzan las trayectorias de la Luna y el Sol. El nodo norte se asocia con el crecimiento y el sur con los hábitos.",
      why: "Son puntos, no cuerpos celestes, y siempre están exactamente opuestos. Muchas personas los leen como una tensión entre lo conocido y hacia dónde creces.",
      where:
        "En la lista de planetas y nodos de tu carta natal (☊ norte, ☋ sur); sus conjunciones con tus planetas aparecen entre los aspectos.",
    },
  },
  "true node": {
    group: "points",
    en: {
      name: "True node",
      definition: "The node's exact position at your birth, which wobbles a little; Phase uses it by default.",
      why: "It differs from the mean node by less than 2°, which only matters for close aspects.",
      where: "Under Chart settings in your birth chart, where it’s the default.",
    },
    es: {
      name: "Nodo verdadero",
      definition: "La posición exacta del nodo al nacer, que oscila un poco. Phase la usa de forma predeterminada.",
      why: "Difiere del nodo medio en menos de 2°, algo que solo importa en aspectos muy cerrados.",
      where: "En «Configuración de la carta», dentro de tu carta natal, como opción predeterminada.",
    },
  },
  "mean node": {
    group: "points",
    en: {
      name: "Mean node",
      definition: "An averaged, steadily moving node that smooths out the wobble; some astrologers prefer it.",
      why: "It’s the traditional choice in older texts and some software; the difference from the true node is small.",
      where: "Under Chart settings in your birth chart.",
    },
    es: {
      name: "Nodo medio",
      definition: "La posición promedio del nodo, que suaviza su oscilación. Algunas personas la prefieren.",
      why: "Es la opción tradicional en textos antiguos y en algunos programas; la diferencia con el nodo verdadero es pequeña.",
      where: "En «Configuración de la carta», dentro de tu carta natal.",
    },
  },

  // Techniques
  natal: {
    group: "techniques",
    en: {
      name: "Natal",
      definition: "Refers to your birth chart: where the planets were at the moment you were born.",
      why: "It’s your fixed starting point: transits, and every other technique, are read against it.",
      where: "On the Birth chart page, and as the natal planet on each transit card.",
    },
    es: {
      name: "Natal",
      definition: "Se refiere a tu carta de nacimiento: dónde estaban los planetas en el momento en que naciste.",
      why: "Es tu punto de partida fijo: los tránsitos y las demás técnicas se leen en relación con tu carta natal.",
      where: "En la página de carta natal y como planeta natal en cada tarjeta de tránsito.",
    },
  },
  transit: {
    group: "techniques",
    en: {
      name: "Transit",
      definition: "A planet in today's sky forming an angle to a planet in your birth chart.",
      why: "Transits are about timing: what’s being stirred up in your life right now, and for how long.",
      where: "On the Transits page: one card for each transit active today, sorted by intensity.",
    },
    es: {
      name: "Tránsito",
      definition: "Un planeta en el cielo de hoy forma un ángulo con uno de tu carta natal.",
      why: "Los tránsitos hablan del momento: qué se está moviendo en tu vida ahora y durante cuánto tiempo.",
      where: "En la página de tránsitos: una tarjeta por cada tránsito activo hoy, ordenadas por intensidad.",
    },
  },
  "natal vs transit": {
    group: "techniques",
    en: {
      name: "Natal vs. transit",
      definition:
        "Your natal chart is a snapshot that never changes, while transits are today’s moving planets measured against it.",
      why: "Think of your natal chart as the instrument and transits as the music being played on it today.",
      where: "The Birth chart page shows the natal side; the Transits page shows where the two meet.",
    },
    es: {
      name: "Natal y tránsito",
      definition:
        "Tu carta natal es una foto fija que nunca cambia; los tránsitos son los planetas de hoy, que se mueven en relación con ella.",
      why: "Piensa en tu carta natal como el instrumento y en los tránsitos como la música que suena hoy en él.",
      where: "La página de carta natal muestra el lado natal; la de tránsitos, dónde se encuentran ambos.",
    },
  },
  "birth time accuracy": {
    group: "techniques",
    en: {
      name: "Birth time accuracy",
      definition:
        "How exact your birth time is, which decides how reliable your houses, Ascendant, Midheaven and Moon are.",
      why: "The Ascendant moves about a degree every four minutes, so even 15 minutes can shift a house or your rising sign; a birth certificate is a good source.",
      where:
        "Birth time is optional in the form; without it, Phase uses local noon, hides houses and angles, and notes the Moon may be off.",
    },
    es: {
      name: "Precisión de la hora de nacimiento",
      definition:
        "Qué tan exacta es tu hora de nacimiento, de lo que depende la fiabilidad de tus casas, Ascendente, Medio Cielo y Luna.",
      why: "El Ascendente avanza alrededor de un grado cada cuatro minutos, así que incluso 15 minutos pueden cambiar una casa o tu signo ascendente. El acta de nacimiento suele ser una buena fuente.",
      where:
        "La hora de nacimiento es opcional en el formulario. Sin ella, Phase usa el mediodía local, oculta las casas y los ángulos, y avisa que la Luna puede desviarse.",
    },
  },
  "solar return": {
    group: "techniques",
    en: {
      name: "Solar return",
      definition:
        "A chart cast for the moment each year when the Sun returns to its exact place at your birth, around your birthday.",
      why: "Astrologers read it as the tone of the year ahead, from one birthday to the next.",
      where:
        "On the Solar return page: the year’s chart, read against your birth chart, for any year and wherever you spend your birthday.",
    },
    es: {
      name: "Revolución solar",
      definition:
        "Una carta calculada para el momento en que el Sol vuelve cada año a su posición exacta de tu nacimiento, cerca de tu cumpleaños.",
      why: "Se lee como el tono del año que empieza, de un cumpleaños al siguiente.",
      where:
        "En la página de revolución solar: la carta del año, leída frente a tu carta natal, para cualquier año y dondequiera que pases tu cumpleaños.",
    },
  },
  "bi-wheel": {
    group: "techniques",
    en: {
      name: "Bi-wheel",
      definition:
        "Two charts drawn on one wheel: one inside, the other in an outer ring, so their planets line up by degree.",
      why: "It shows at a glance where one chart falls in the other’s houses, and which planets face each other across the two.",
      where:
        "On the Solar return page, your birth chart inside and the solar return outside; on the Synastry page, one person’s chart inside and the other’s outside.",
    },
    es: {
      name: "Rueda doble",
      definition:
        "Dos cartas dibujadas en una misma rueda: una dentro y la otra en un anillo exterior, de modo que sus planetas coinciden por grado.",
      why: "Muestra de un vistazo en qué casas de una carta cae la otra y qué planetas se miran entre ambas.",
      where:
        "En la página de revolución solar, tu carta natal dentro y la revolución solar fuera; en la de sinastría, la carta de una persona dentro y la de la otra fuera.",
    },
  },
  synastry: {
    group: "techniques",
    en: {
      name: "Synastry",
      definition: "Comparing two birth charts to see the aspects one person’s planets make to the other’s.",
      why: "It describes the dynamics of a relationship, romantic or not: where it flows easily and where it rubs.",
      where:
        "On the Synastry page: two birth charts on one wheel, with the aspects between them grouped by theme and each person’s planets in the other’s houses.",
    },
    es: {
      name: "Sinastría",
      definition:
        "La comparación de dos cartas natales para ver qué aspectos forman los planetas de una persona con los de la otra.",
      why: "Describe la dinámica de un vínculo, sea o no de pareja: dónde fluye con facilidad y dónde hay roces.",
      where:
        "En la página de sinastría: dos cartas natales en una misma rueda, con los aspectos entre ellas agrupados por tema y los planetas de cada persona en las casas de la otra.",
    },
  },
};

export const GLOSSARY_TERMS = Object.keys(GLOSSARY) as GlossaryTerm[];

/**
 * What each planet brings, as a short noun phrase with no "you", for composed lines such as a planet
 * in another person's house (#198) or a placement in the birth chart. Kept with the definitions above
 * so a planet's meaning lives in one place.
 */
export const PLANET_ROLES: Record<Planet, Record<Language, string>> = {
  Sun: { en: "identity, vitality and purpose", es: "identidad, vitalidad y propósito" },
  Moon: { en: "feelings, needs and comfort", es: "emociones, necesidades y bienestar" },
  Mercury: { en: "talk, ideas and curiosity", es: "conversación, ideas y curiosidad" },
  Venus: { en: "affection, pleasure and what is valued", es: "afecto, placer y lo que se valora" },
  Mars: { en: "drive, desire and courage", es: "impulso, deseo y valentía" },
  Jupiter: { en: "growth, generosity and optimism", es: "crecimiento, generosidad y optimismo" },
  Saturn: { en: "structure, commitment and responsibility", es: "estructura, compromiso y responsabilidad" },
  Uranus: { en: "change, surprise and freedom", es: "cambio, sorpresa y libertad" },
  Neptune: { en: "dreams, empathy and idealism", es: "sueños, empatía e idealismo" },
  Pluto: { en: "depth, intensity and transformation", es: "profundidad, intensidad y transformación" },
};

type NeutralText = Partial<Pick<GlossaryText, "definition" | "why">>;

const neutralHouse =
  (n: HouseNumber) =>
  (language: Language): NeutralText => ({
    definition: `${pageCopy[language].areaOfLife}: ${houseTheme(n, language, false)}.`,
  });

/**
 * For someone else's details (lib/readings/wording.ts): the definitions and why-it-matters texts that
 * address the reader ("your", tú), worded neutrally. Used where a reading's wording follows whose
 * details they are ("Explain this"); the glossary page keeps the texts above.
 */
const NEUTRAL: Partial<Record<GlossaryTerm, Record<Language, NeutralText>>> = {
  Sun: {
    en: { definition: "Associated with the sense of self, purpose and vitality." },
    es: {},
  },
  Moon: {
    en: { definition: "Associated with emotions, moods and what makes someone feel safe." },
    es: { definition: "Se asocia con las emociones, los estados de ánimo y lo que da seguridad." },
  },
  Mercury: {
    en: { why: "Its transits often show up in conversations, messages, plans and how quickly decisions get made." },
    es: {
      why: "Sus tránsitos suelen notarse en las conversaciones, los mensajes, los planes y en la rapidez para decidir.",
    },
  },
  Venus: {
    en: {
      definition: "Associated with relationships, pleasure, beauty and what someone values.",
      why: "Its position hints at how someone connects with others, what they find beautiful and what makes them feel appreciated.",
    },
    es: {
      definition: "Se asocia con los vínculos, el placer, la belleza y lo que una persona valora.",
      why: "Su posición da pistas sobre cómo se vincula una persona, qué le parece bello y qué la hace sentir valorada.",
    },
  },
  Mars: {
    en: { why: "It shows how someone goes after what they want and how they deal with anger and competition." },
    es: { why: "Muestra cómo una persona va tras lo que quiere y cómo maneja el enojo y la competencia." },
  },
  Uranus: {
    en: {
      why: "It spends about seven years in each sign, so people born around the same time share it; its transits feel personal when they touch someone’s own planets.",
    },
    es: {
      why: "Pasa unos siete años en cada signo, así que lo comparten quienes nacieron en la misma época. Sus tránsitos se vuelven personales cuando tocan los planetas propios.",
    },
  },
  Cancer: {
    en: { definition: "A cardinal water sign associated with care, home, memory and protecting loved ones." },
    es: {
      definition:
        "Un signo de agua cardinal asociado con el cuidado, el hogar, la memoria y la protección de los seres queridos.",
    },
  },
  "house-1": { en: neutralHouse(1)("en"), es: neutralHouse(1)("es") },
  "house-2": { en: neutralHouse(2)("en"), es: neutralHouse(2)("es") },
  sextile: {
    en: { definition: "The planets are 60° apart, an easy angle that offers small openings to whoever acts on them." },
    es: {
      definition: "Los planetas están a 60°. Es un ángulo favorable que ofrece pequeñas oportunidades a quien actúa.",
    },
  },
  opposition: {
    en: { definition: "The planets sit on opposite sides of the sky, calling for a balance between two pulls." },
    es: { definition: "Los planetas están en lados opuestos del cielo e invitan a equilibrar dos impulsos." },
  },
  ascendant: {
    en: { definition: "The sign rising on the eastern horizon at birth, linked to how someone meets the world." },
    es: {
      definition:
        "El signo que aparecía en el horizonte oriental en el momento del nacimiento, asociado a cómo una persona se presenta al mundo.",
    },
  },
  midheaven: {
    en: { definition: "The highest point of the sky at birth, linked to public life and direction." },
    es: {
      definition: "El punto más alto del cielo en el momento del nacimiento, asociado a la vida pública y el rumbo.",
    },
  },
  "lunar nodes": {
    en: {
      why: "They are points, not bodies, and always sit exactly opposite each other; many read them as a pull between what’s familiar and where someone is growing.",
    },
    es: {
      why: "Son puntos, no cuerpos celestes, y siempre están exactamente opuestos. Muchas personas los leen como una tensión entre lo conocido y hacia dónde crece una persona.",
    },
  },
  "true node": {
    en: { definition: "The node's exact position at birth, which wobbles a little; Phase uses it by default." },
    es: {},
  },
  transit: {
    en: { why: "Transits are about timing: what’s being stirred up in someone’s life right now, and for how long." },
    es: {
      why: "Los tránsitos hablan del momento: qué se está moviendo en la vida de una persona ahora y durante cuánto tiempo.",
    },
  },
};

/** Terms with a neutral wording, for tests. */
export const NEUTRAL_TERMS = Object.keys(NEUTRAL) as GlossaryTerm[];

/**
 * The one-sentence definition shown inline next to a term. `forSelf` false gives the neutral wording,
 * for someone else's details, where the definition addresses the reader.
 */
export function define(term: GlossaryTerm, language: Language = "en", forSelf = true): string {
  return (!forSelf && NEUTRAL[term]?.[language].definition) || GLOSSARY[term][language].definition;
}

/** Why the term matters, worded like `define`. */
export function whyItMatters(term: GlossaryTerm, language: Language = "en", forSelf = true): string {
  return (!forSelf && NEUTRAL[term]?.[language].why) || GLOSSARY[term][language].why;
}

/** The term's stable anchor on /glossary, e.g. "orb", "lunar-nodes", "house-7". */
export function glossaryAnchor(term: GlossaryTerm): string {
  return term.toLowerCase().replace(/\s+/g, "-");
}

/** A deep link to the term on the glossary page. */
export function glossaryHref(term: GlossaryTerm): string {
  return `/glossary#${glossaryAnchor(term)}`;
}

/** Lowercase, accents removed, so "orbe" finds "Órbe" and "geminis" finds "Géminis". */
export function normalizeSearch(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

/**
 * Terms whose name, definition or why-it-matters text contains every word of the query, in
 * page order. An empty query matches every term.
 */
export function searchGlossary(query: string, language: Language): GlossaryTerm[] {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return GLOSSARY_TERMS;
  return GLOSSARY_TERMS.filter((term) => {
    const { name, definition, why } = GLOSSARY[term][language];
    const haystack = normalizeSearch(`${name} ${definition} ${why}`);
    return words.every((word) => haystack.includes(word));
  });
}
