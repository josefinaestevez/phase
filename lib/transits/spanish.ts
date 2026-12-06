import { names } from "@/lib/page-copy";
import type { AspectType, Planet } from "@/types";

type SpecificKey = `${Planet}|${AspectType}|${Planet}`;

const specific: Partial<Record<SpecificKey, string>> = {
  "Saturn|conjunction|Sun":
    "Saturno se encuentra con tu Sol natal. Es un momento para revisar tu identidad y tu propósito: ¿qué estructuras estás construyendo en torno a quién eres? Puede sentirse pesado, pero vale la pena mirarte con honestidad.",
  "Saturn|square|Sun":
    "Saturno forma una cuadratura con tu Sol natal. Tal vez sientas que avanzas con lentitud o que las exigencias externas afectan tu identidad. Pregúntate qué quieres y con qué estás dispuesto a comprometerte.",
  "Saturn|opposition|Sun":
    "Saturno está frente a tu Sol natal. Puede haber tensión entre tus impulsos y tus responsabilidades. Busca un equilibrio entre la ambición y la paciencia.",
  "Saturn|conjunction|Moon":
    "Saturno se encuentra con tu Luna natal. Quizás notes que tus emociones pesan más o que te cuesta expresarlas. Observa tus patrones emocionales y busca ritmos que puedas sostener.",
  "Saturn|square|Moon":
    "Saturno forma una cuadratura con tu Luna natal. Puede costarte encontrar calma. Esa incomodidad puede mostrarte qué hábitos ya no te ayudan a sobrellevar lo que sientes.",
  "Jupiter|conjunction|Sun":
    "Júpiter se une a tu Sol natal. Podrías notar más confianza y entusiasmo por quién eres y por lo que estás construyendo.",
  "Jupiter|trine|Sun":
    "Júpiter forma un trígono con tu Sol natal. Tal vez te resulte más fácil confiar en ti y ver con claridad tu rumbo. Puede ser una oportunidad para comprometerte con algo que te importa.",
  "Jupiter|conjunction|Moon":
    "Júpiter amplía tu mundo emocional. Quizás te sientas con más generosidad, apertura o esperanza en asuntos personales. Aprovecha esa calidez.",
  "Pluto|conjunction|Sun":
    "Plutón se encuentra con tu Sol natal en uno de los tránsitos más significativos a largo plazo. Tu manera de entender quién eres puede cambiar. El proceso no siempre es cómodo, pero con el tiempo puede aportar claridad.",
  "Pluto|square|Sun":
    "Plutón forma una cuadratura con tu Sol natal. Puedes sentir presión alrededor de tu identidad. Los conflictos de poder, internos o externos, invitan a examinar lo que de verdad defiendes.",
  "Uranus|conjunction|Sun":
    "Urano activa tu Sol natal. Algo que parecía fijo en tu identidad o tu rumbo puede cambiar. Lo que ahora te desorienta quizá termine por darte más libertad.",
  "Uranus|square|Moon":
    "Urano altera tus patrones emocionales. Puedes sentir inquietud o ganas de dejar hábitos que ya no te sirven. Quizás estés necesitando más espacio.",
  "Neptune|conjunction|Sun":
    "Neptuno se une a tu Sol natal. Tu identidad puede sentirse más flexible o menos clara. Eso puede inspirarte o desorientarte; vuelve a lo que sabes que es cierto.",
  "Mars|conjunction|Sun":
    "Marte se encuentra con tu Sol natal. Pueden aumentar tu energía y tu determinación. Quizás sea un buen momento para empezar algo, sin precipitarte.",
  "Mars|square|Moon":
    "Marte forma una cuadratura con tu Luna natal. Tal vez reacciones con más intensidad. Observa qué despierta esas reacciones: puede señalar algo que te importa.",
  "Venus|conjunction|Sun":
    "Venus se encuentra con tu Sol natal. Puede resultarte más fácil conectar con otras personas. Aprovecha el momento para acercarte a alguien o expresarte de manera creativa.",
  "Venus|trine|Moon":
    "Venus forma un trígono con tu Luna natal. Los vínculos, el bienestar y la belleza pueden sentirse más al alcance. Tal vez encuentres una oportunidad tranquila para conectar con alguien.",
};

const transitThemes: Record<Planet, string> = {
  Sun: "la vitalidad y el propósito",
  Moon: "las emociones y los instintos",
  Mercury: "el pensamiento y la comunicación",
  Venus: "los vínculos y los valores",
  Mars: "la iniciativa y la acción",
  Jupiter: "el crecimiento y las oportunidades",
  Saturn: "la disciplina y la estructura",
  Uranus: "el cambio y la ruptura de hábitos",
  Neptune: "los ideales y la intuición",
  Pluto: "la profundidad y la transformación",
};

const natalThemes: Record<Planet, string> = {
  Sun: "tu identidad",
  Moon: "tus patrones emocionales y tu mundo interior",
  Mercury: "tu forma de pensar y comunicarte",
  Venus: "tu relación con el amor, la belleza y el dinero",
  Mars: "tu impulso, tu determinación y tu energía",
  Jupiter: "tu sentido del crecimiento",
  Saturn: "tu relación con la estructura y la responsabilidad",
  Uranus: "tu necesidad de libertad y originalidad",
  Neptune: "tus ideales y tu vida interior",
  Pluto: "tu capacidad de cambiar en profundidad",
};

const connections: Record<AspectType, (theme: string) => string> = {
  conjunction: (theme) =>
    `se une a ${theme}. Esto activa esa parte de tu vida y puede hacer que se sienta con más intensidad.`,
  sextile: (theme) =>
    `abre nuevas posibilidades en torno a ${theme}. Hay un apoyo sutil que vale la pena notar y aprovechar.`,
  square: (theme) =>
    `genera fricción con ${theme}. Puede que notes cierta resistencia, que quizá señale algo que merece atención.`,
  trine: (theme) => `fluye en armonía con ${theme}. Aprovecha la facilidad con que se dan las cosas en esta área.`,
  opposition: (theme) =>
    `contrasta con ${theme}. Si notas dos impulsos contrapuestos, busca un equilibrio sin forzar una solución.`,
};

export function spanishTransitDescription(transit: Planet, aspect: AspectType, natal: Planet): string {
  return (
    specific[`${transit}|${aspect}|${natal}`] ??
    `La energía de ${names.es(transit)} en tránsito, vinculada con ${transitThemes[transit]}, ${connections[aspect](natalThemes[natal])}`
  );
}
