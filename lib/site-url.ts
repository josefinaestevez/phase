/** The address the site is served from, for metadata, the sitemap and robots.txt. */
export function siteUrl(): string {
  const deploymentHost = process.env.VERCEL_ENV === "preview" ? process.env.VERCEL_URL : undefined;
  return `https://${deploymentHost || process.env.VERCEL_PROJECT_PRODUCTION_URL || "phase-sandy.vercel.app"}`;
}
