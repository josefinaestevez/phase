import { NextResponse, type NextRequest } from "next/server";
import {
  clearRecoverySession, createRecoveryClient, isSameOrigin, RECOVERY_FORM_COOKIE, recoveryResponse,
} from "@/lib/supabase/recovery";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return recoveryResponse(403);

  const form = await request.formData().catch(() => null);
  const formId = request.cookies.get(RECOVERY_FORM_COOKIE)?.value;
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

    // Keep any refreshed cookies on a retryable failure.
    if (error.status === 401 || error.code === "session_not_found" || error.name === "AuthSessionMissingError") {
      return new NextResponse(null, { status: 401, headers: response.headers });
    }
    const status = error.code === "weak_password" || error.code === "same_password" ? 422 : 502;
    return new NextResponse(null, { status, headers: response.headers });
  } catch {
    return recoveryResponse(502);
  }
}
