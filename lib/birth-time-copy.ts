import type { Language } from "@/lib/language";
import type { ReadingsView } from "@/lib/readings/unsaved";

/**
 * The missing birth time notice on Transits and Birth chart (#19). Worded without "your" so it
 * reads the same for the reader's own details and someone else's.
 */
export const birthTimeCopy = {
  en: {
    title: "No birth time, so a few results are approximate",
    intro:
      "Most of the reading still holds. Without a time we use local noon at the birthplace, so take the results marked ≈ lightly:",
    // For sample transits, which carry no ≈ marks.
    introUnmarked:
      "Most of the reading still holds. Without a time we use local noon at the birthplace, so these are less accurate:",
    moon: "The Moon’s position. It moves about 13° a day, so it may be up to about 7° off, or even in another sign.",
    moonTransits: "Aspects involving the Moon, and today’s transits to the natal Moon.",
    moonAspects: "Aspects involving the Moon.",
    houses: "The houses, the Ascendant (rising sign) and the Midheaven, which can’t be shown at all.",
    more: "Why the time matters, and where to find it",
    why: "The sky turns a full circle every day, so a new sign rises on the eastern horizon about every two hours. The time of birth sets the rising sign and the houses, and pins down where the Moon was.",
    where:
      "It’s often on the birth certificate, and family members or hospital records may have it too. An approximate time is better than none.",
    add: "Add birth time",
    timeLabel: "Birth time",
    timeHint: "An approximate time is fine.",
    recalculate: "Recalculate with this time",
    cancel: "Cancel",
    newReading: "This makes a new reading. Readings already saved in your journal stay as they were.",
    approximate: "Approximate",
    approximateMark: "approximate, depends on the birth time",
    dependsOnTime: "depends on the birth time",
  },
  es: {
    title: "Sin hora de nacimiento, algunos resultados son aproximados",
    intro:
      "La mayor parte de la lectura se mantiene. Sin la hora usamos el mediodía local del lugar de nacimiento, así que los resultados marcados con ≈ son solo orientativos:",
    introUnmarked:
      "La mayor parte de la lectura se mantiene. Sin la hora usamos el mediodía local del lugar de nacimiento, así que esto es menos preciso:",
    moon: "La posición de la Luna. Se mueve unos 13° por día, así que puede desviarse hasta unos 7° o incluso estar en otro signo.",
    moonTransits: "Los aspectos con la Luna y los tránsitos de hoy a la Luna natal.",
    moonAspects: "Los aspectos con la Luna.",
    houses: "Las casas, el Ascendente (signo ascendente) y el Medio Cielo, que no se pueden mostrar.",
    more: "Por qué importa la hora y dónde encontrarla",
    why: "El cielo da una vuelta completa cada día, así que por el horizonte este asoma un signo nuevo más o menos cada dos horas. La hora de nacimiento fija el Ascendente y las casas, y ubica bien a la Luna.",
    where:
      "Suele figurar en la partida de nacimiento, y también puede saberla la familia o estar en los registros del hospital. Una hora aproximada es mejor que ninguna.",
    add: "Añadir hora de nacimiento",
    timeLabel: "Hora de nacimiento",
    timeHint: "Una hora aproximada sirve.",
    recalculate: "Recalcular con esta hora",
    cancel: "Cancelar",
    newReading: "Esto crea una lectura nueva. Las lecturas que ya has guardado en tu diario no cambian.",
    approximate: "Aproximado",
    approximateMark: "aproximado, depende de la hora de nacimiento",
    dependsOnTime: "depende de la hora de nacimiento",
  },
} as const satisfies Record<Language, Record<string, string>>;

/** What's less accurate without a birth time, for the page shown. */
export function lessAccurate(language: Language, view: ReadingsView): string[] {
  const copy = birthTimeCopy[language];
  // The solar return is cast for a moment found from the birth chart, so it shares that page's list.
  return view === "transits" ? [copy.moon, copy.moonTransits] : [copy.moon, copy.moonAspects, copy.houses];
}
