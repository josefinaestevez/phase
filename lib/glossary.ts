import type { AspectType, Planet } from "@/types";
import type { Language } from "@/lib/translations";

export type GlossaryTerm =
  | AspectType
  | Planet
  | "transit"
  | "natal"
  | "orb"
  | "ascendant"
  | "midheaven"
  | "house"
  | "retrograde"
  | "lunar nodes"
  | "true node"
  | "mean node";

export const GLOSSARY: Record<Language, Record<GlossaryTerm, string>> = {
  en: {
    transit:
      "A planet in today's sky forming an angle to a planet in your birth chart.",
    natal:
      "Refers to your birth chart: where the planets were at the moment you were born.",
    orb:
      "How far, in degrees, the angle is from exact; the smaller it is, the stronger the influence.",
    ascendant:
      "The sign rising on the eastern horizon at your birth, linked to how you meet the world.",
    midheaven:
      "The highest point of the sky at your birth, linked to your public life and direction.",
    house:
      "One of twelve slices of the sky at your birth, each tied to an area of everyday life.",
    retrograde:
      "Seen from Earth, the planet seemed to move backwards, often read as its themes turning inward.",
    "lunar nodes":
      "Where the Moon's path crosses the Sun's, often read as the North Node's growth and the South Node's habits.",
    "true node":
      "The node's exact position at your birth, which wobbles a little; Phase uses it by default.",
    "mean node":
      "An averaged, steadily moving node that smooths out the wobble; some astrologers prefer it.",
    conjunction:
      "The two planets line up in the same spot, so their themes blend and feel amplified.",
    sextile:
      "The planets are 60° apart, an easy angle that offers small openings if you act on them.",
    square:
      "The planets are 90° apart, a tense angle that can feel like friction and prompts change.",
    trine:
      "The planets are 120° apart, a harmonious angle where things tend to flow with little effort.",
    opposition:
      "The planets sit on opposite sides of the sky, asking you to balance two pulls.",
    Sun: "Associated with your sense of self, purpose and vitality.",
    Moon: "Associated with emotions, moods and what makes you feel safe.",
    Mercury: "Associated with thinking, communication and everyday decisions.",
    Venus: "Associated with relationships, pleasure, beauty and what you value.",
    Mars: "Associated with energy, drive, assertiveness and taking action.",
    Jupiter: "Associated with growth, optimism, learning and opportunity.",
    Saturn: "Associated with responsibility, limits, effort and long-term structure.",
    Uranus: "Associated with change, surprises and the urge for freedom.",
    Neptune: "Associated with imagination, intuition, ideals and blurred lines.",
    Pluto: "Associated with deep, slow transformation and personal power.",
  },
  es: {
    transit: "Un planeta en el cielo de hoy forma un ángulo con uno de tu carta natal.",
    natal: "Se refiere a tu carta de nacimiento: dónde estaban los planetas en el momento en que naciste.",
    orb: "La distancia en grados respecto al ángulo exacto. Cuanto menor es, más fuerte se considera la influencia.",
    ascendant: "El signo que aparecía en el horizonte oriental cuando naciste, asociado a cómo te presentas al mundo.",
    midheaven: "El punto más alto del cielo en el momento de tu nacimiento, asociado a tu vida pública y tu rumbo.",
    house: "Una de las doce secciones del cielo al nacer, cada una vinculada a un ámbito de la vida cotidiana.",
    retrograde: "Desde la Tierra, el planeta parecía retroceder. Se suele interpretar como un giro de sus temas hacia el interior.",
    "lunar nodes": "Los puntos donde se cruzan las trayectorias de la Luna y el Sol. El nodo norte se asocia con el crecimiento y el sur con los hábitos.",
    "true node": "La posición exacta del nodo al nacer, que oscila un poco. Phase la usa de forma predeterminada.",
    "mean node": "La posición promedio del nodo, que suaviza su oscilación. Algunas personas la prefieren.",
    conjunction: "Los dos planetas se alinean en el mismo lugar, de modo que sus temas se mezclan y se intensifican.",
    sextile: "Los planetas están a 60°. Es un ángulo favorable que ofrece pequeñas oportunidades si actúas.",
    square: "Los planetas están a 90°. Este ángulo tenso puede sentirse como fricción e invitar al cambio.",
    trine: "Los planetas están a 120°. Es un ángulo armónico en el que las cosas suelen fluir con poco esfuerzo.",
    opposition: "Los planetas están en lados opuestos del cielo y te invitan a equilibrar dos impulsos.",
    Sun: "Se asocia con la identidad, el propósito y la vitalidad.",
    Moon: "Se asocia con las emociones, los estados de ánimo y lo que te da seguridad.",
    Mercury: "Se asocia con el pensamiento, la comunicación y las decisiones cotidianas.",
    Venus: "Se asocia con los vínculos, el placer, la belleza y lo que valoras.",
    Mars: "Se asocia con la energía, la iniciativa, la determinación y la acción.",
    Jupiter: "Se asocia con el crecimiento, el optimismo, el aprendizaje y las oportunidades.",
    Saturn: "Se asocia con la responsabilidad, los límites, el esfuerzo y la estructura a largo plazo.",
    Uranus: "Se asocia con el cambio, las sorpresas y la necesidad de libertad.",
    Neptune: "Se asocia con la imaginación, la intuición, los ideales y los límites difusos.",
    Pluto: "Se asocia con las transformaciones lentas y profundas y el poder personal.",
  },
};

export function define(term: GlossaryTerm, language: Language = "en"): string {
  return GLOSSARY[language][term];
}
