import { createHash } from "node:crypto";
import { NextRequest, type NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { recoveryFormId } from "@/lib/supabase/recovery";

vi.mock("@/lib/supabase/config", () => ({
  supabaseConfig: { url: "https://project.supabase.co", publishableKey: "sb_publishable_fixture" },
}));

import { GET, POST } from "./route";
import { POST as updatePassword } from "./update/route";

const origin = "https://phase.example";
const path = "/auth/recovery";
const sessionCookie = "phase-recovery-session";
const verifierCookie = "phase-recovery-session-code-verifier";
const normalSession = "sb-project-auth-token=normal-session";
const provider = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();

function post(pathname: string, fields: Record<string, string>, cookie = "", from = origin) {
  // Model a listener behind a proxy where the internal URL differs from the public origin.
  return new NextRequest(`https://internal.example${pathname}`, {
    method: "POST",
    headers: { origin: from, "x-forwarded-host": "phase.example", cookie },
    body: new URLSearchParams(fields),
  });
}

function cookieHeader(response: NextResponse) {
  return response.cookies
    .getAll()
    .filter(({ value }) => value)
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");
}

function callback(query: string, cookie = normalSession) {
  return new NextRequest(`${origin}${path}${query}`, { headers: { cookie } });
}

describe("password recovery", () => {
  beforeEach(() => {
    provider.mockReset();
    vi.stubGlobal("fetch", provider);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("returns the same response for delivery and provider refusal", async () => {
    provider
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(
        Response.json({ error_code: "user_not_found", message: "private details" }, { status: 404 })
      );

    for (const [index, email] of ["known@example.com", "unknown@example.com"].entries()) {
      const request = post(path, { email });
      request.headers.set("x-real-ip", `192.0.2.${index + 1}`);
      const response = await POST(request);
      expect(response.status).toBe(202);
      expect(await response.text()).toBe("");
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.cookies.get(verifierCookie)).toMatchObject({
        path,
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        maxAge: 3600,
      });
      const [url, init] = provider.mock.calls[index];
      expect(url).toBe(`https://project.supabase.co/auth/v1/recover?redirect_to=${encodeURIComponent(origin + path)}`);
      const body = JSON.parse(String(init?.body));
      expect(body).toMatchObject({ email, code_challenge_method: "s256" });
      expect(body.code_challenge).toMatch(/^[\w-]{43}$/);
    }
  });

  it("exchanges a recovery code with its verifier, updates only the recovered account, then clears recovery cookies", async () => {
    const user = { id: "recovery-user", email: "known@example.com", app_metadata: {}, user_metadata: {} };
    let challenge: string;
    provider.mockImplementation(async (url, init) => {
      const body = JSON.parse(String(init?.body));
      if (url.includes("/recover?")) {
        challenge = body.code_challenge;
        return Response.json({});
      }
      if (url.includes("grant_type=pkce")) {
        expect(body.auth_code).toBe("fixture-code");
        expect(createHash("sha256").update(body.code_verifier).digest("base64url")).toBe(challenge);
        return Response.json({
          access_token: "recovery-access-token",
          refresh_token: "fixture-refresh-token",
          expires_in: 3600,
          token_type: "bearer",
          user,
        });
      }
      expect(url).toBe("https://project.supabase.co/auth/v1/user");
      expect(init?.method).toBe("PUT");
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer recovery-access-token");
      expect(body).toMatchObject({ password: "A new fixture password!" });
      return Response.json(user);
    });

    const started = await POST(post(path, { email: user.email }, normalSession));
    const exchanged = await GET(callback("?code=fixture-code&next=https%3A%2F%2Fother.example", cookieHeader(started)));
    expect(exchanged.status).toBe(303);
    expect(exchanged.headers.get("location")).toBe(`${path}/reset`);
    expect(exchanged.headers.get("referrer-policy")).toBe("no-referrer");
    const formId = recoveryFormId(exchanged.cookies.getAll())!;
    expect(exchanged.cookies.get(sessionCookie)).toMatchObject({
      path,
      httpOnly: true,
      maxAge: 900,
    });

    const fields = { formId, password: "A new fixture password!", confirmation: "A new fixture password!" };
    const cookies = `${normalSession}; ${cookieHeader(exchanged)}`;
    expect((await updatePassword(post(`${path}/update`, fields, `${sessionCookie}=another-session`))).status).toBe(401);
    expect(
      (await updatePassword(post(`${path}/update`, { ...fields, confirmation: "different" }, cookies))).status
    ).toBe(400);
    expect(provider).toHaveBeenCalledTimes(2);

    provider.mockResolvedValueOnce(
      Response.json(
        {
          error_code: "weak_password",
          weak_password: { reasons: ["length"] },
          message: "provider-specific details",
        },
        { status: 422 }
      )
    );
    const weak = await updatePassword(post(`${path}/update`, fields, cookies));
    expect(weak.status).toBe(422);
    expect(await weak.text()).toBe("");
    expect(weak.cookies.getAll()).toEqual([]);

    const updated = await updatePassword(post(`${path}/update`, fields, cookies));
    expect(updated.status).toBe(204);
    expect(updated.cookies.get(sessionCookie)).toMatchObject({ value: "", maxAge: 0 });
    expect(updated.cookies.get("sb-project-auth-token")).toBeUndefined();
    expect((await updatePassword(post(`${path}/update`, fields, normalSession))).status).toBe(401);
    expect(provider).toHaveBeenCalledTimes(4);
  });

  it("rejects cross-origin submissions, missing verifiers, and expired codes", async () => {
    expect((await POST(post(path, { email: "known@example.com" }, "", "https://other.example"))).status).toBe(403);
    expect((await updatePassword(post(`${path}/update`, {}, "", "https://other.example"))).status).toBe(403);
    const noVerifier = await GET(callback("?code=fixture-code"));
    expect(noVerifier.headers.get("location")).toBe(`${path}/reset?invalid=1`);
    expect(provider).not.toHaveBeenCalled();

    provider
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(Response.json({ error_code: "flow_state_expired", message: "expired" }, { status: 422 }));
    const started = await POST(post(path, { email: "known@example.com" }));
    const expired = await GET(callback("?code=expired-code", cookieHeader(started)));
    expect(expired.headers.get("location")).toBe(`${path}/reset?invalid=1`);
    expect(expired.cookies.get(sessionCookie)).toBeUndefined();
  });
});
