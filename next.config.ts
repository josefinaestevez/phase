import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security-headers";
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
    const headers = securityHeaders({
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      isDev: process.env.NODE_ENV === "development",
      vercel: process.env.VERCEL,
      vercelEnv: process.env.VERCEL_ENV,
    });
    return [{ source: "/:path*", headers }];
  },
};

export default nextConfig;
