import type { Language } from "@/lib/language";

const en = {
  title: "Feedback",
  intro: "Report a bug, suggest an idea, or tell us how Phase feels to use.",
  /** Footer link to the page. */
  link: "Feedback",
  type: "What kind of feedback?",
  types: { bug: "Bug", idea: "Idea", general: "General" },
  message: "Your message",
  messageHint: "At least 3 characters.",
  email: "Your email (optional)",
  emailHint: "Only if you’d like a reply. We use it for nothing else.",
  submit: "Send feedback",
  sending: "Sending…",
  error: "Something went wrong, so your feedback wasn’t sent. Please try again in a moment.",
  successTitle: "Thank you",
  successMessage: "Your feedback reached us. We read every message.",
  back: "Back to Phase",
};

export const feedbackCopy: Record<Language, typeof en> = {
  en,
  es: {
    title: "Comentarios",
    intro: "Cuéntanos un error, una idea, o cómo te resulta usar Phase.",
    link: "Comentarios",
    type: "¿Qué tipo de comentario?",
    types: { bug: "Error", idea: "Idea", general: "General" },
    message: "Tu mensaje",
    messageHint: "Al menos 3 caracteres.",
    email: "Tu correo (opcional)",
    emailHint: "Solo si quieres una respuesta. No lo usamos para nada más.",
    submit: "Enviar comentarios",
    sending: "Enviando…",
    error: "Algo salió mal y no se han enviado tus comentarios. Inténtalo de nuevo en un momento.",
    successTitle: "Gracias",
    successMessage: "Nos han llegado tus comentarios. Leemos cada mensaje.",
    back: "Volver a Phase",
  },
};
