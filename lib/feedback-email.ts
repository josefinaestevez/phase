import type { Resend } from "resend";
import type { FeedbackRequest } from "@/lib/schemas";

const TYPE_LABELS: Record<FeedbackRequest["type"], string> = {
  bug: "Bug Report",
  idea: "New Idea",
  general: "General Feedback",
};

const REPLY_TO_PATTERN = /^[^\s@<>()]+@[^\s@<>()]+\.[A-Za-z]{2,}$/;

/** Conservative check so Resend's strict reply_to validation never rejects the send. */
export function isSafeReplyTo(email: string): boolean {
  return /^[\x21-\x7e]+$/.test(email) && REPLY_TO_PATTERN.test(email);
}

/** Sends feedback, retrying once without replyTo if Resend rejects the address. */
export async function sendFeedbackEmail(
  emails: Pick<Resend["emails"], "send">,
  to: string,
  { type, message, email }: FeedbackRequest,
): Promise<void> {
  const payload = {
    from: "Phase Feedback <onboarding@resend.dev>",
    to,
    subject: `[Phase] ${TYPE_LABELS[type]}`,
    text: [`Type: ${TYPE_LABELS[type]}`, `From: ${email ?? "anonymous"}`, "", message].join("\n"),
  };
  const replyTo = email && isSafeReplyTo(email) ? email : undefined;

  let { error } = await emails.send({ ...payload, replyTo });
  if (error?.name === "validation_error" && replyTo) {
    ({ error } = await emails.send(payload));
  }
  if (error) throw new Error(error.message);
}
