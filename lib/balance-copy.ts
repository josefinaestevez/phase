import type { Language } from "@/lib/language";
import { BALANCE_WEIGHTS, type Element, type Modality } from "@/lib/natal/balance";

/**
 * Copy for an element and modality balance (lib/natal/balance.ts), on the Synastry page (#199) and the
 * birth chart's overview (#203). What the elements and modalities mean is in the glossary
 * (`elements`, `modalities`), which the page links to rather than restating.
 */
export const balanceCopy = {
  en: {
    title: "Elements and modalities",
    elements: { fire: "Fire", earth: "Earth", air: "Air", water: "Water" } satisfies Record<Element, string>,
    modalities: { cardinal: "Cardinal", fixed: "Fixed", mutable: "Mutable" } satisfies Record<Modality, string>,
    elementsHeading: "Element",
    modalitiesHeading: "Modality",
    together: "Together",
    note: `How each chart’s weight falls across the elements and modalities: the Sun and Moon count ${BALANCE_WEIGHTS.luminary}, the Ascendant ${BALANCE_WEIGHTS.ascendant} (only with a birth time) and the other planets 1.`,
    /** "Together, the two lean most toward water signs and fixed signs." */
    togetherDominant: (elements: string[], modalities: string[]) =>
      `Together, the two lean most toward ${join(
        [
          ...(elements.length ? [`${join(elements.map(lower), "and")} signs`] : []),
          ...(modalities.length ? [`${join(modalities.map(lower), "and")} signs`] : []),
        ],
        "and"
      )}.`,
    /** "Ana has plenty of fire, which Leo has little of." */
    plenty: (name: string, element: Element, other: string) =>
      `${name} has plenty of ${element}, which ${other} has little of.`,
    /** "Leo has nothing in air." */
    nothingIn: (name: string, elements: Element[]) => `${name} has nothing in ${join(elements, "or")}.`,
  },
  es: {
    title: "Elementos y modalidades",
    elements: { fire: "Fuego", earth: "Tierra", air: "Aire", water: "Agua" } satisfies Record<Element, string>,
    modalities: { cardinal: "Cardinal", fixed: "Fija", mutable: "Mutable" } satisfies Record<Modality, string>,
    elementsHeading: "Elemento",
    modalitiesHeading: "Modalidad",
    together: "En conjunto",
    note: `Cómo se reparte el peso de cada carta entre los elementos y las modalidades: el Sol y la Luna cuentan ${BALANCE_WEIGHTS.luminary}, el Ascendente ${BALANCE_WEIGHTS.ascendant} (solo con hora de nacimiento) y los demás planetas 1.`,
    togetherDominant: (elements: string[], modalities: string[]) =>
      `En conjunto, las dos se inclinan sobre todo hacia ${join(
        [
          ...(elements.length ? [`signos de ${join(elements.map(lower), "y")}`] : []),
          ...(modalities.length ? [`signos ${join(modalities.map(spanishModalityPlural), "y")}`] : []),
        ],
        "y"
      )}.`,
    plenty: (name: string, element: Element, other: string) =>
      `${name} tiene ${MUCHO[element]} ${SPANISH_ELEMENT[element]}, y ${other} ${POCO[element]}.`,
    nothingIn: (name: string, elements: Element[]) =>
      `${name} no tiene nada en ${join(
        elements.map((element) => SPANISH_ELEMENT[element]),
        "ni"
      )}.`,
  },
} as const satisfies Record<Language, unknown>;

const SPANISH_ELEMENT: Record<Element, string> = { fire: "fuego", earth: "tierra", air: "aire", water: "agua" };
const MUCHO: Record<Element, string> = { fire: "mucho", earth: "mucha", air: "mucho", water: "mucha" };
const POCO: Record<Element, string> = { fire: "poco", earth: "poca", air: "poco", water: "poca" };
const spanishModalityPlural = (modality: string) =>
  ({ Cardinal: "cardinales", Fija: "fijos", Mutable: "mutables" })[modality] ?? modality.toLowerCase();

const lower = (text: string) => text.toLowerCase();

/** "a, b and c". */
function join(items: string[], and: string): string {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} ${and} ${items.at(-1)}`;
}
