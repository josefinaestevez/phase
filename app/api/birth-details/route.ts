import { NextResponse } from "next/server";
import { validateTransitRequest, validationErrorBody } from "@/lib/validation";

/** Checks submitted or saved details before opening results or writing a profile. */
export async function POST(request: Request) {
  const validation = validateTransitRequest(await request.json().catch(() => undefined));
  if (!validation.ok) {
    return NextResponse.json(validationErrorBody(validation), { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
