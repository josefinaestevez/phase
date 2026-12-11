import type { Language } from "@/lib/language";

export const journalCopy = {
  en: {
    title: "My journal",
    readingTitle: "Saved reading",
    intro: "Revisit the transit readings, solar returns and synastries you’ve chosen to save.",
    empty: "You haven’t saved any readings yet.",
    noMore: "No more readings here.",
    savedToday: "You saved this reading today.",
    syncFailed: "Couldn’t update the saved reading with what’s on screen now.",
    unavailable: "The journal is unavailable right now.",
    loading: "Loading your journal…",
    save: "Save reading",
    saved: "Reading saved.",
    // saveHelp without Gemini (no summaries can be asked for), saveHelpWithSummary with it; see saveHelp().
    saveHelp:
      "Saves these transits to your journal, with today’s date. It includes the planet positions at birth, which can reveal the birth date, so delete the reading too if you no longer want it kept.",
    saveHelpWithSummary:
      "Saves these transits, and any summary and explanations shown, to your journal, with today’s date. It includes the planet positions at birth, which can reveal the birth date, so delete the reading too if you no longer want it kept.",
    saveSignIn: "Sign in or create an account to save this reading to your journal.",
    synastry: {
      save: "Save comparison",
      saved: "Comparison saved.",
      saveSignIn: "Sign in or create an account to save this comparison to your journal.",
      saveHelp:
        "Saves this comparison to your journal, with today’s date: both names as shown here and both birth charts, which include when each person was born. Delete it if you no longer want it kept.",
      saveHelpWithSummary:
        "Saves this comparison, and any summary shown, to your journal, with today’s date: both names as shown here and both birth charts, which include when each person was born. Delete it if you no longer want it kept.",
      label: (a: string, b: string) => `Synastry: ${a} and ${b}`,
      // `label` is the comparison as the journal names it (people and date).
      deleteRow: (label: string) => `Delete ${label}`,
      confirmDeleteBody: (label: string) => `${label} will be deleted permanently. This can’t be undone.`,
    },
    solarReturn: {
      save: "Save solar return",
      saved: "Solar return saved.",
      savedFor: (year: number, place: string) => `In your journal: ${year}, ${place}.`,
      notSavedYet: "This year and place aren’t in your journal yet.",
      saveHere: "Save to my journal",
      saveSignIn: "Sign in or create an account to save this solar return to your journal.",
      saveHelp:
        "Saves this solar return to your journal, dated by its return moment. The Sun in it sits where it was at birth, which can reveal the birthday, so delete it too if you no longer want it kept.",
      saveHelpWithSummary:
        "Saves this solar return, and any summary shown, to your journal, dated by its return moment. The Sun in it sits where it was at birth, which can reveal the birthday, so delete it too if you no longer want it kept.",
      label: (year: number) => `Solar return ${year}`,
      // `label` is the return as the journal names it (year, date and person).
      deleteRow: (label: string) => `Delete ${label}`,
      confirmDeleteBody: (label: string) => `${label} will be deleted permanently. This can’t be undone.`,
      leaveTitle: "Save this solar return first?",
      leaveBody:
        "This solar return isn’t in your journal yet. If you continue without saving, you’ll have to pick its year and place again. Your saved birth details aren’t affected.",
    },
    saveFailed: "Couldn’t save this reading. Try again.",
    journalFull: "Your journal is full. Delete a reading to save a new one.",
    readFailed: "Couldn’t open this reading.",
    delete: "Delete reading",
    // `reading` is the reading's date (and person) as the journal shows it.
    deleteRow: (reading: string) => `Delete reading from ${reading}`,
    confirmDeleteTitle: "Delete this reading?",
    confirmDeleteBody: (reading: string) =>
      `The reading from ${reading} will be deleted permanently. This can’t be undone.`,
    deleted: "Reading deleted.",
    deleteFailed: "Couldn’t delete this reading. Try again.",
    back: "Back to my journal",
    previous: "Previous readings",
    next: "More readings",
    leaveTitle: "Save today’s transits first?",
    leaveBody:
      "Today’s transits aren’t in your journal yet. If you continue without saving, you’ll lose them. Your saved birth details aren’t affected.",
    leaveChartTitle: "Save these birth details first?",
    leaveChartBody:
      "This chart’s birth details aren’t saved. If you continue without saving, you’ll have to enter them again to see this chart.",
    saveChartTitle: "Save these birth details?",
    saveChartBody: "They’ll be in My data, so you can see this chart again without entering them.",
    leaveChartFailed: "Couldn’t save these details. Try again.",
    leaveDiscard: "Don’t save",
    leaveCancel: "Cancel",
  },
  es: {
    title: "Mi diario",
    readingTitle: "Lectura guardada",
    intro: "Vuelve a las lecturas de tránsitos, las revoluciones solares y las sinastrías que has elegido guardar.",
    empty: "Todavía no has guardado ninguna lectura.",
    noMore: "No hay más lecturas aquí.",
    savedToday: "Has guardado esta lectura hoy.",
    syncFailed: "No hemos podido actualizar la lectura guardada con lo que ves ahora.",
    unavailable: "El diario no está disponible en este momento.",
    loading: "Cargando tu diario…",
    save: "Guardar lectura",
    saved: "Lectura guardada.",
    saveHelp:
      "Guarda estos tránsitos en tu diario, con la fecha de hoy. Incluye las posiciones de los planetas al nacer, que pueden revelar la fecha de nacimiento: elimina también la lectura si ya no quieres guardarla.",
    saveHelpWithSummary:
      "Guarda estos tránsitos, y el resumen y las explicaciones que aparezcan, en tu diario, con la fecha de hoy. Incluye las posiciones de los planetas al nacer, que pueden revelar la fecha de nacimiento: elimina también la lectura si ya no quieres guardarla.",
    saveSignIn: "Inicia sesión o crea una cuenta para guardar esta lectura en tu diario.",
    synastry: {
      save: "Guardar comparación",
      saved: "Comparación guardada.",
      saveSignIn: "Inicia sesión o crea una cuenta para guardar esta comparación en tu diario.",
      saveHelp:
        "Guarda esta comparación en tu diario, con la fecha de hoy: los dos nombres tal como aparecen aquí y las dos cartas natales, que incluyen cuándo nació cada persona. Bórrala si ya no quieres conservarla.",
      saveHelpWithSummary:
        "Guarda esta comparación, y el resumen que aparezca, en tu diario, con la fecha de hoy: los dos nombres tal como aparecen aquí y las dos cartas natales, que incluyen cuándo nació cada persona. Bórrala si ya no quieres conservarla.",
      label: (a: string, b: string) => `Sinastría: ${a} y ${b}`,
      deleteRow: (label: string) => `Borrar ${label}`,
      confirmDeleteBody: (label: string) => `${label} se borrará de forma permanente. No se puede deshacer.`,
    },
    solarReturn: {
      save: "Guardar revolución solar",
      saved: "Revolución solar guardada.",
      savedFor: (year: number, place: string) => `En tu diario: ${year}, ${place}.`,
      notSavedYet: "Este año y este lugar todavía no están en tu diario.",
      saveHere: "Guardar en mi diario",
      saveSignIn: "Inicia sesión o crea una cuenta para guardar esta revolución solar en tu diario.",
      saveHelp:
        "Guarda esta revolución solar en tu diario, con la fecha de su momento de retorno. El Sol está donde estaba al nacer, lo que puede revelar el cumpleaños, así que bórrala también si ya no quieres conservarla.",
      saveHelpWithSummary:
        "Guarda esta revolución solar, y el resumen que aparezca, en tu diario, con la fecha de su momento de retorno. El Sol está donde estaba al nacer, lo que puede revelar el cumpleaños, así que bórrala también si ya no quieres conservarla.",
      label: (year: number) => `Revolución solar ${year}`,
      deleteRow: (label: string) => `Borrar ${label}`,
      confirmDeleteBody: (label: string) => `${label} se borrará de forma permanente. No se puede deshacer.`,
      leaveTitle: "¿Guardar antes esta revolución solar?",
      leaveBody:
        "Esta revolución solar todavía no está en tu diario. Si continúas sin guardar, tendrás que elegir de nuevo su año y su lugar. Tus datos de nacimiento guardados no se ven afectados.",
    },
    saveFailed: "No hemos podido guardar esta lectura. Inténtalo de nuevo.",
    journalFull: "Tu diario está lleno. Elimina una lectura para guardar una nueva.",
    readFailed: "No hemos podido abrir esta lectura.",
    delete: "Eliminar lectura",
    deleteRow: (reading: string) => `Eliminar la lectura del ${reading}`,
    confirmDeleteTitle: "¿Eliminar esta lectura?",
    confirmDeleteBody: (reading: string) =>
      `La lectura del ${reading} se eliminará permanentemente. No se puede deshacer.`,
    deleted: "Lectura eliminada.",
    deleteFailed: "No hemos podido eliminar esta lectura. Inténtalo de nuevo.",
    back: "Volver a mi diario",
    previous: "Lecturas anteriores",
    next: "Más lecturas",
    leaveTitle: "¿Guardar antes los tránsitos de hoy?",
    leaveBody:
      "Los tránsitos de hoy todavía no están en tu diario. Si sigues sin guardarlos, los perderás. Tus datos de nacimiento guardados no cambian.",
    leaveChartTitle: "¿Guardar antes estos datos de nacimiento?",
    leaveChartBody:
      "Los datos de nacimiento de esta carta no están guardados. Si sigues sin guardarlos, tendrás que volver a introducirlos para ver esta carta.",
    saveChartTitle: "¿Guardar estos datos de nacimiento?",
    saveChartBody: "Estarán en Mis datos, así podrás ver esta carta de nuevo sin volver a introducirlos.",
    leaveChartFailed: "No hemos podido guardar estos datos. Inténtalo de nuevo.",
    leaveDiscard: "No guardar",
    leaveCancel: "Cancelar",
  },
} as const;

/** Help under "Save reading": it mentions the summary only when summaries can be asked for (Gemini configured). */
export function saveHelp(language: Language, summaryEnabled: boolean): string {
  const copy = journalCopy[language];
  return summaryEnabled ? copy.saveHelpWithSummary : copy.saveHelp;
}
