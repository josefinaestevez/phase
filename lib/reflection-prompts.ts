import type { Language } from "./language";
import type { AspectType, Planet } from "@/types";

/** How a transit's aspect feels, in three tones: easy, pressing, or merging with the natal planet. */
export type PromptTone = "flowing" | "tense" | "merging";

export const ASPECT_TONE: Record<AspectType, PromptTone> = {
  conjunction: "merging",
  sextile: "flowing",
  trine: "flowing",
  square: "tense",
  opposition: "tense",
};

type PromptSet = Record<Planet, Record<PromptTone, string>>;

/**
 * One question per natal planet (the area of life a transit touches) and tone. Written to the
 * voice guide: a question, not a prediction; small, practical and optional; no jargon.
 */
const en: PromptSet = {
  Sun: {
    flowing: "What feels clear about who you are right now, and how could you act on it today?",
    tense: "Where might you be pushing against who you are, or who others expect you to be?",
    merging: "What matters most to you right now, and what would honouring it look like today?",
  },
  Moon: {
    flowing: "What would help you feel settled today, and can you give yourself some of it?",
    tense: "Which feeling is asking for attention, and what might it be telling you?",
    merging: "What are you feeling most strongly right now, and what does it need from you?",
  },
  Mercury: {
    flowing: "What is something you could say or write today that you have been putting off?",
    tense: "Where might your thoughts be going in circles, and what would help you step back?",
    merging: "What is on your mind most today, and who could you talk it through with?",
  },
  Venus: {
    flowing: "Where could you let a little affection or ease in today?",
    tense: "Where do your needs and someone else's pull in different directions, and what do you want?",
    merging: "What and who do you value most right now, and how could you show it?",
  },
  Mars: {
    flowing: "What is one thing you have the energy to start today?",
    tense: "Where is frustration building, and what is it asking you to change?",
    merging: "Where do you feel the most drive today, and where would you like to put it?",
  },
  Jupiter: {
    flowing: "What feels possible now that did not a while ago?",
    tense: "Where might you be taking on more than you can hold, and what could you let go of?",
    merging: "What are you hopeful about, and what small step could you take toward it?",
  },
  Saturn: {
    flowing: "Which commitment is working well, and what keeps it steady?",
    tense: "Which responsibility feels heaviest, and what would make it lighter?",
    merging: "What are you building that takes patience, and what does it need today?",
  },
  Uranus: {
    flowing: "What small change could you welcome today?",
    tense: "Which habit or arrangement is starting to feel too tight?",
    merging: "What is nudging you to do something differently?",
  },
  Neptune: {
    flowing: "What does your imagination want to show you today?",
    tense: "Where might things be less clear than they seem, and what do you know for sure?",
    merging: "What are you longing for, and what is it really about?",
  },
  Pluto: {
    flowing: "What are you ready to let go of, and what would you keep?",
    tense: "What is hard to look at right now, and what would an honest look involve?",
    merging: "What is changing at a deep level in your life, and how are you meeting it?",
  },
};

const es: PromptSet = {
  Sun: {
    flowing: "¿Qué tienes claro sobre ti ahora mismo y cómo podrías ponerlo en práctica hoy?",
    tense: "¿Dónde te enfrentas a lo que eres, o a lo que otras personas esperan de ti?",
    merging: "¿Qué es lo más importante para ti ahora y qué harías hoy para darle su lugar?",
  },
  Moon: {
    flowing: "¿Qué te ayudaría a sentirte en calma hoy? ¿Puedes darte un poco de eso?",
    tense: "¿Qué emoción pide atención y qué podría estar contándote?",
    merging: "¿Qué sientes con más fuerza ahora mismo y qué necesita de ti?",
  },
  Mercury: {
    flowing: "¿Qué podrías decir o escribir hoy que llevas tiempo aplazando?",
    tense: "¿Dónde das vueltas a los mismos pensamientos y qué te ayudaría a tomar distancia?",
    merging: "¿Qué ocupa más tu mente hoy y con quién podrías hablarlo?",
  },
  Venus: {
    flowing: "¿Dónde podrías dejar entrar hoy un poco de cariño o de calma?",
    tense: "¿Dónde tiran en direcciones distintas lo que tú necesitas y lo que necesita otra persona? ¿Qué quieres tú?",
    merging: "¿Qué y a quién valoras más ahora y cómo podrías mostrarlo?",
  },
  Mars: {
    flowing: "¿Qué cosa tienes energía para empezar hoy?",
    tense: "¿Dónde se acumula la frustración y qué te pide cambiar?",
    merging: "¿Dónde notas más impulso hoy y hacia dónde te gustaría dirigirlo?",
  },
  Jupiter: {
    flowing: "¿Qué te parece posible ahora que hace un tiempo no te lo parecía?",
    tense: "¿Dónde estás asumiendo más de lo que puedes sostener y qué podrías soltar?",
    merging: "¿Qué te ilusiona y qué paso pequeño podrías dar hacia ello?",
  },
  Saturn: {
    flowing: "¿Qué compromiso te está funcionando y qué lo mantiene estable?",
    tense: "¿Qué responsabilidad pesa más y qué la haría más ligera?",
    merging: "¿Qué estás construyendo que requiere paciencia y qué necesita hoy?",
  },
  Uranus: {
    flowing: "¿Qué cambio pequeño podrías recibir bien hoy?",
    tense: "¿Qué hábito o acuerdo empieza a quedarte estrecho?",
    merging: "¿Qué te empuja a hacer algo de otra manera?",
  },
  Neptune: {
    flowing: "¿Qué quiere mostrarte hoy tu imaginación?",
    tense: "¿Dónde puede que las cosas estén menos claras de lo que parecen y qué sabes con certeza?",
    merging: "¿Qué anhelas y de qué se trata de verdad?",
  },
  Pluto: {
    flowing: "¿Qué te sientes en condiciones de soltar y qué conservarías?",
    tense: "¿Qué cuesta mirar ahora y qué implicaría mirarlo con honestidad?",
    merging: "¿Qué está cambiando en lo más hondo de tu vida y cómo lo estás afrontando?",
  },
};

export const reflectionPrompts: Record<Language, PromptSet> = { en, es };

/** Shown when there is no transit to choose from. */
export const fallbackPrompt: Record<Language, string> = {
  en: "What would you like more of in your day today, and what is one small thing you could do about it?",
  es: "¿Qué te gustaría tener más presente hoy y qué cosa pequeña podrías hacer para conseguirlo?",
};

export const reflectionPromptTitle: Record<Language, string> = {
  en: "A question for today",
  es: "Una pregunta para hoy",
};
