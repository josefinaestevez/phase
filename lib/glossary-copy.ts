import type { Language } from "@/lib/language";
import type { GlossaryGroup } from "@/lib/glossary";

const en = {
  title: "Glossary",
  intro:
    "The astrology words Phase uses, in plain language: what each one means, why it matters and where you’ll see it.",
  search: "Search the glossary",
  searchHint: "Filter by name or meaning, for example “orb” or “rising sign”.",
  clear: "Clear search",
  sections: "Sections",
  total: (total: number) => `${total} terms`,
  matches: (shown: number, total: number) => `${shown} of ${total} terms ${shown === 1 ? "matches" : "match"}`,
  noResults: (query: string) => `No terms match “${query}”. Try another word, or clear the search.`,
  why: "Why it matters",
  where: "In Phase",
  groups: {
    planets: "Planets",
    signs: "Signs",
    houses: "Houses",
    aspects: "Aspects",
    points: "Chart points",
    techniques: "Techniques",
  } satisfies Record<GlossaryGroup, string>,
  /** Footer link to the page. */
  link: "Glossary",
  /** Link under "How to read this" and the terms lists. */
  open: "Open the glossary",
  /** Visually hidden, after links that open the glossary in a new tab. */
  newTab: "(opens in a new tab)",
};

export const glossaryCopy: Record<Language, typeof en> = {
  en,
  es: {
    title: "Glosario",
    intro:
      "Las palabras de astrología que usa Phase, explicadas con claridad: qué significa cada una, por qué importa y dónde la vas a ver.",
    search: "Buscar en el glosario",
    searchHint: "Filtra por nombre o significado, por ejemplo «orbe» o «ascendente».",
    clear: "Borrar búsqueda",
    sections: "Secciones",
    total: (total: number) => `${total} términos`,
    matches: (shown: number, total: number) =>
      `${shown} de ${total} términos ${shown === 1 ? "coincide" : "coinciden"}`,
    noResults: (query: string) =>
      `Ningún término coincide con «${query}». Prueba con otra palabra o borra la búsqueda.`,
    why: "Por qué importa",
    where: "En Phase",
    groups: {
      planets: "Planetas",
      signs: "Signos",
      houses: "Casas",
      aspects: "Aspectos",
      points: "Puntos de la carta",
      techniques: "Técnicas",
    },
    link: "Glosario",
    open: "Abrir el glosario",
    newTab: "(se abre en una pestaña nueva)",
  },
};
