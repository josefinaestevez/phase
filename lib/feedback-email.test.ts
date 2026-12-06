import { describe, expect, it, vi } from "vitest";
import type { Resend } from "resend";
import { isSafeReplyTo, sendFeedbackEmail } from "./feedback-email";

type Send = Resend["emails"]["send"];

function stubEmails(...results: Awaited<ReturnType<Send>>[]) {
  const send = vi.fn<Send>();
  for (const result of results) send.mockResolvedValueOnce(result);
  return { send };
}

const ok = { data: { id: "1" }, error: null, headers: null } as Awaited<ReturnType<Send>>;
const validationError = {
  data: null,
  error: { name: "validation_error", message: "Invalid `reply_to` field.", statusCode: 422 },
  headers: null,
} as Awaited<ReturnType<Send>>;
const serverError = {
  data: null,
  error: { name: "application_error", message: "boom", statusCode: 500 },
  headers: null,
} as Awaited<ReturnType<Send>>;

describe("isSafeReplyTo", () => {
  it.each(["me@example.com", "first.last+tag@mail.example.co"])("accepts %s", (email) => {
    expect(isSafeReplyTo(email)).toBe(true);
  });

  it.each(["me@localhost", "josé@example.com", "a@b.com <evil@x.com>", "not an email"])("rejects %s", (email) => {
    expect(isSafeReplyTo(email)).toBe(false);
  });
});

describe("sendFeedbackEmail", () => {
  it("sends the type in the subject and the message, replying to the reader", async () => {
    const emails = stubEmails(ok);

    await sendFeedbackEmail(emails, "team@example.com", { type: "bug", message: "Broken", email: "me@example.com" });

    const [payload] = emails.send.mock.calls[0];
    expect(payload).toMatchObject({ to: "team@example.com", subject: "[Phase] Bug Report", replyTo: "me@example.com" });
    expect(payload.text).toContain("Broken");
  });

  it("labels each type and marks an anonymous sender", async () => {
    const emails = stubEmails(ok, ok);

    await sendFeedbackEmail(emails, "team@example.com", { type: "idea", message: "Hello" });
    await sendFeedbackEmail(emails, "team@example.com", { type: "general", message: "Hello" });

    expect(emails.send.mock.calls.map(([payload]) => payload.subject)).toEqual([
      "[Phase] New Idea",
      "[Phase] General Feedback",
    ]);
    expect(emails.send.mock.calls[0][0].text).toContain("From: anonymous");
    expect(emails.send.mock.calls[0][0].replyTo).toBeUndefined();
  });

  it("omits replyTo for lenient addresses but keeps them in the body", async () => {
    const emails = stubEmails(ok);

    await sendFeedbackEmail(emails, "team@example.com", { type: "bug", message: "Broken", email: "josé@example.com" });

    expect(emails.send).toHaveBeenCalledTimes(1);
    const [payload] = emails.send.mock.calls[0];
    expect(payload.replyTo).toBeUndefined();
    expect(payload.text).toContain("From: josé@example.com");
  });

  it("retries once without replyTo when Resend rejects it", async () => {
    const emails = stubEmails(validationError, ok);

    await sendFeedbackEmail(emails, "team@example.com", { type: "idea", message: "Hello", email: "me@example.com" });

    expect(emails.send).toHaveBeenCalledTimes(2);
    expect(emails.send.mock.calls[0][0].replyTo).toBe("me@example.com");
    expect(emails.send.mock.calls[1][0].replyTo).toBeUndefined();
    expect(emails.send.mock.calls[1][0].text).toContain("From: me@example.com");
  });

  it("throws when the send fails without a replyTo to drop", async () => {
    const emails = stubEmails(validationError);

    await expect(sendFeedbackEmail(emails, "team@example.com", { type: "general", message: "Hi" })).rejects.toThrow(
      "Invalid `reply_to` field.",
    );
    expect(emails.send).toHaveBeenCalledTimes(1);
  });

  it("does not retry other errors", async () => {
    const emails = stubEmails(serverError);

    await expect(
      sendFeedbackEmail(emails, "team@example.com", { type: "bug", message: "Hi", email: "me@example.com" }),
    ).rejects.toThrow("boom");
    expect(emails.send).toHaveBeenCalledTimes(1);
  });
});
