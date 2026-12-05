import { NextResponse } from "next/server";
import { validateTransitRequest } from "@/lib/validation";

/** Checks submitted or saved details before opening results or writing a profile. */
export async function POST(request: Request) {
  const validation = validateTransitRequest(await request.json().catch(() => undefined));
  if (!validation.ok) {
    const { error, field, birthDateError } = validation;
    return NextResponse.json({ error, field, birthDateError }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
