import { NextResponse } from "next/server";
import { Resend } from "resend";
import { sendFeedbackEmail } from "@/lib/feedback-email";
import { createIpLimit } from "@/lib/shared-limit";
import { feedbackRequestSchema } from "@/lib/schemas";

// 5 per 10 minutes per IP; requests without an IP share one tighter bucket.
const ipLimit = createIpLimit("feedback", { windowMs: 10 * 60_000, limit: 5, unidentifiedLimit: 2 });

export async function POST(request: Request): Promise<NextResponse> {
  const limited = await ipLimit(request);
  if (limited) return limited;

  const body: unknown = await request.json().catch(() => undefined);
  const parsed = feedbackRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.FEEDBACK_TO_EMAIL;
  if (!apiKey || !to) {
    return NextResponse.json({ error: "Feedback not configured" }, { status: 503 });
  }

  try {
    await sendFeedbackEmail(new Resend(apiKey).emails, to, parsed.data);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Feedback email failed:", err);
    return NextResponse.json({ error: "Could not send feedback" }, { status: 500 });
  }
}
