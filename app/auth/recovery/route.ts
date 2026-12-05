import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { rateLimit, WindowRateLimiter } from "@/lib/rate-limit";
import {
  createRecoveryClient, isSameOrigin, RECOVERY_PATH, recoveryOrigin, recoveryResponse, setRecoveryForm,
} from "@/lib/supabase/recovery";

const requestLimit = new WindowRateLimiter(5, 60_000);
const unidentifiedLimit = new WindowRateLimiter(3, 60_000);
const emailInput = z.string().trim().max(254).pipe(z.email({ pattern: z.regexes.html5Email }));

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return recoveryResponse(403);

  const response = recoveryResponse(202);
  const form = await request.formData().catch(() => null);
  const email = emailInput.safeParse(form?.get("email"));
  if (!email.success || rateLimit(request, requestLimit, unidentifiedLimit)) return response;

  const supabase = createRecoveryClient(request, response);
  try {
    await supabase?.auth.resetPasswordForEmail(email.data, {
      redirectTo: new URL(RECOVERY_PATH, recoveryOrigin(request)).href,
    });
  } catch {
    // The result is deliberately identical for known and unknown addresses,
    // including provider errors.
  }
  return response;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const response = recoveryResponse(303);
    const supabase = createRecoveryClient(request, response);
    try {
      const result = await supabase?.auth.exchangeCodeForSession(code);
      // The SDK includes the stored PKCE redirect type at runtime; its public
      // exchange result type only declares the user and session.
      if (result?.data.session && "redirectType" in result.data && result.data.redirectType === "recovery") {
        setRecoveryForm(request, response, randomUUID());
        response.headers.set("Location", `${RECOVERY_PATH}/reset`);
        return response;
      }
    } catch {
      // Show the same message for unusable links and failed exchanges.
    }
  }

  const response = recoveryResponse(303);
  response.headers.set("Location", `${RECOVERY_PATH}/reset?invalid=1`);
  return response;
}
