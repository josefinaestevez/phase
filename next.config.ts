import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // geo-tz reads its data files relative to __dirname, which breaks when bundled.
  serverExternalPackages: ["geo-tz"],
};

export default nextConfig;
