import type { NextConfig } from "next";
import { API_CONTENT_SECURITY_POLICY, securityHeaders } from "./lib/security-headers";
import { isSupabasePublishableKey } from "./lib/supabase/key";

const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (publicKey && !isSupabasePublishableKey(publicKey)) {
  throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key (sb_publishable_…).");
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // geo-tz reads its data files relative to __dirname, which breaks when bundled.
  serverExternalPackages: ["geo-tz"],
  poweredByHeader: false,
  async headers() {
    // Pages get a per-request Content-Security-Policy with a nonce from proxy.ts (lib/security-headers.ts).
    return [
      { source: "/:path*", headers: securityHeaders() },
      { source: "/api/:path*", headers: [{ key: "Content-Security-Policy", value: API_CONTENT_SECURITY_POLICY }] },
    ];
  },
};

export default nextConfig;
