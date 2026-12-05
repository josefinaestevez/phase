import type { Language } from "@/lib/language";

export const profilesCopy = {
  en: {
    title: "My data",
    signIn: "Sign in (top right) to see what Phase keeps for your account.",
    whose: "Whose birth details?",
    me: "Me",
    loading: "Loading saved people…",
    loadFailed: "Couldn’t load your saved people.",
    offer: "Keep these birth details for next time",
    someoneElse: "Someone else…",
    whoseResults: "Whose results",
    enteredDetails: "Entered details",
    changeDetails: "Change details",
    saveDetails: "Save details",
    update: (name: string) => `Update ${name}’s saved details`,
    updateMine: "Update my saved details",
    isMe: "These are my details",
    mine: "Mine",
    someoneElses: "Someone else’s",
    savedPerson: "Saved person",
    mineSaved: "We’ll save these as your details when you continue.",
    name: "Name",
    namePlaceholder: "e.g. Alex",
    yourNamePlaceholder: "Your name",
    whoIsThis: "Who is this for?",
    you: "you",
    rename: "Rename",
    renameLabel: (name: string) => `New name for ${name}`,
    saveName: "Save",
    cancel: "Cancel",
    renameFailed: "Couldn’t rename. Try again.",
    nameTaken: "You already saved someone with that name.",
    nameRequired: "Add a name to save these details.",
    storedNote:
      "We store the birth date, time (if given), place and its coordinates, so Phase can fill them in next time. Only you can see them, and you can delete them anytime in My data.",
    saved: "Details saved.",
    saveFailed: "Couldn’t save these details. Try again.",
    selfExists: "Your own details are already saved. Pick “Me” to update them.",
    duplicateName: "You already saved someone with that name. Pick them from “Whose birth details?” to update them.",
    intro: "Everything Phase keeps for your account. Only you can see it.",
    stored: [
      "Your email address, to sign you in.",
      "The birth details you chose to save, for you and the people you added.",
      "The readings you saved to your journal, with the date they were calculated and the planet positions at birth. Deleting a person doesn’t delete their readings; delete those in My journal, or use Delete my data.",
    ],
    // Replaces the last stored line while the day summary is shown (see storedItems).
    storedReadingsWithSummary:
      "The readings you saved to your journal, with the date they were calculated, the planet positions at birth and any summary shown when you saved them. Deleting a person doesn’t delete their readings; delete those in My journal, or use Delete my data.",
    // Shown only while a plain-words summary is on (lib/features.ts); see geminiNote.
    gemini: {
      day: "Day summaries are generated with the Google Gemini API free tier. We send it the calculated transits, not your name or email.",
      chart: "Chart summaries are generated with the Google Gemini API free tier. We send it the calculated chart positions, not your name or email.",
      both: "Summaries are generated with the Google Gemini API free tier. We send it the calculated transits and chart positions, not your name or email.",
    },
    people: "Saved people",
    noPeople: "You haven’t saved anyone yet. After a calculation, choose “Save details”.",
    born: "Born",
    deletePerson: (name: string) => `Delete ${name}`,
    confirmDeletePerson: (name: string) => `Delete the saved details for ${name}?`,
    deleteFailed: "Couldn’t delete. Try again.",
    deleteAll: "Delete my data",
    deleteAllHelp: "Removes every saved person and journal reading. Your sign-in stays, so you can start again.",
    confirmDeleteAll: "Permanently delete all saved people and readings? This can’t be undone.",
    deletedAll: "All your saved people and readings were deleted.",
  },
  es: {
    title: "Mis datos",
    signIn: "Inicia sesión (arriba a la derecha) para ver lo que Phase guarda en tu cuenta.",
    whose: "¿De quién son los datos de nacimiento?",
    me: "Yo",
    loading: "Cargando personas guardadas…",
    loadFailed: "No pudimos cargar tus personas guardadas.",
    offer: "Guardar estos datos de nacimiento para la próxima vez",
    someoneElse: "Otra persona…",
    whoseResults: "De quién son los resultados",
    enteredDetails: "Datos ingresados",
    changeDetails: "Cambiar datos",
    saveDetails: "Guardar datos",
    update: (name: string) => `Actualizar los datos guardados de ${name}`,
    updateMine: "Actualizar mis datos guardados",
    isMe: "Son mis datos",
    mine: "Míos",
    someoneElses: "De otra persona",
    savedPerson: "Persona guardada",
    mineSaved: "Los guardaremos como tus datos al continuar.",
    name: "Nombre",
    namePlaceholder: "p. ej., Alex",
    yourNamePlaceholder: "Tu nombre",
    whoIsThis: "¿Para quién es?",
    you: "tú",
    rename: "Cambiar nombre",
    renameLabel: (name: string) => `Nuevo nombre para ${name}`,
    saveName: "Guardar",
    cancel: "Cancelar",
    renameFailed: "No pudimos cambiar el nombre. Vuelve a intentarlo.",
    nameTaken: "Ya guardaste a alguien con ese nombre.",
    nameRequired: "Agrega un nombre para guardar estos datos.",
    storedNote:
      "Guardamos la fecha, la hora (si la indicas), el lugar de nacimiento y sus coordenadas para completarlos la próxima vez. Solo tú puedes verlos y puedes eliminarlos cuando quieras en Mis datos.",
    saved: "Datos guardados.",
    saveFailed: "No pudimos guardar estos datos. Vuelve a intentarlo.",
    selfExists: "Tus propios datos ya están guardados. Elige “Yo” para actualizarlos.",
    duplicateName: "Ya guardaste a alguien con ese nombre. Elígelo en “¿De quién son los datos de nacimiento?” para actualizarlo.",
    intro: "Todo lo que Phase guarda en tu cuenta. Solo tú puedes verlo.",
    stored: [
      "Tu correo electrónico, para iniciar sesión.",
      "Los datos de nacimiento que elegiste guardar, tuyos y de las personas que agregaste.",
      "Las lecturas que guardaste en tu diario, con la fecha en que se calcularon y las posiciones de los planetas al nacer. Eliminar a una persona no elimina sus lecturas: elimínalas en Mi diario o usa Eliminar mis datos.",
    ],
    storedReadingsWithSummary:
      "Las lecturas que guardaste en tu diario, con la fecha en que se calcularon, las posiciones de los planetas al nacer y el resumen que se veía al guardarlas. Eliminar a una persona no elimina sus lecturas: elimínalas en Mi diario o usa Eliminar mis datos.",
    gemini: {
      day: "Los resúmenes del día se generan con el nivel gratuito de la API de Google Gemini. Le enviamos los tránsitos calculados, no tu nombre ni tu correo.",
      chart: "Los resúmenes de la carta natal se generan con el nivel gratuito de la API de Google Gemini. Le enviamos las posiciones calculadas de la carta, no tu nombre ni tu correo.",
      both: "Los resúmenes se generan con el nivel gratuito de la API de Google Gemini. Le enviamos los tránsitos y las posiciones de la carta calculados, no tu nombre ni tu correo.",
    },
    people: "Personas guardadas",
    noPeople: "Todavía no guardaste a nadie. Después de un cálculo, elige “Guardar datos”.",
    born: "Nacimiento",
    deletePerson: (name: string) => `Eliminar a ${name}`,
    confirmDeletePerson: (name: string) => `¿Eliminar los datos guardados de ${name}?`,
    deleteFailed: "No pudimos eliminar. Vuelve a intentarlo.",
    deleteAll: "Eliminar mis datos",
    deleteAllHelp: "Elimina todas las personas y lecturas guardadas. Tu cuenta sigue activa para que puedas empezar de nuevo.",
    confirmDeleteAll: "¿Eliminar permanentemente todas las personas y lecturas guardadas? No se puede deshacer.",
    deletedAll: "Se eliminaron todas tus personas y lecturas guardadas.",
  },
} as const;

/**
 * The Gemini note for My data, matching the summaries that are shown (lib/features.ts).
 * Null while both are hidden, since the app doesn't request summaries then.
 */
export function geminiNote(language: Language, shown: { day: boolean; chart: boolean }): string | null {
  const note = profilesCopy[language].gemini;
  if (shown.day && shown.chart) return note.both;
  if (shown.day) return note.day;
  if (shown.chart) return note.chart;
  return null;
}

/** What My data lists as kept: saved readings mention their summary only while the day summary is shown. */
export function storedItems(language: Language, daySummaryShown: boolean): readonly string[] {
  const copy = profilesCopy[language];
  return daySummaryShown ? [...copy.stored.slice(0, -1), copy.storedReadingsWithSummary] : copy.stored;
}
