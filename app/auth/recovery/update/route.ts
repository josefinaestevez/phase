import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import {
  clearRecoverySession,
  createRecoveryClient,
  isSameOrigin,
  RECOVERY_FORM_HEADER,
  recoveryFormId,
  recoveryResponse,
} from "@/lib/supabase/recovery";

const invalidSessionCodes = new Set([
  "session_not_found",
  "session_expired",
  "refresh_token_not_found",
  "refresh_token_already_used",
  "bad_jwt",
]);

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return recoveryResponse(403);

  const form = await request.formData().catch(() => null);
  const formId = recoveryFormId(request.cookies.getAll());
  if (!formId || form?.get("formId") !== formId) return recoveryResponse(401);

  const password = form.get("password");
  if (typeof password !== "string" || !password || password !== form.get("confirmation")) {
    return recoveryResponse(400);
  }

  const response = recoveryResponse(204);
  const supabase = createRecoveryClient(request, response);
  if (!supabase) return recoveryResponse(401);

  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (!error) {
      clearRecoverySession(request, response);
      return response;
    }

    if (error.status === 401 || isAuthSessionMissingError(error) || invalidSessionCodes.has(error.code ?? "")) {
      clearRecoverySession(request, response);
      return new NextResponse(null, { status: 401, headers: response.headers });
    }

    // Supabase may have refreshed the session before rejecting the password.
    // Keep the new cookies and allow the same form to retry with that session.
    const refreshedFormId = recoveryFormId(response.cookies.getAll());
    if (refreshedFormId) response.headers.set(RECOVERY_FORM_HEADER, refreshedFormId);
    const status = error.code === "weak_password" || error.code === "same_password" ? 422 : 502;
    return new NextResponse(null, { status, headers: response.headers });
  } catch {
    return recoveryResponse(502);
  }
}
