import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

/** The public pages. Languages share an address (a cookie picks one), so each appears once. */
const PUBLIC_PATHS = ["/", "/transits", "/chart", "/solar-return", "/glossary"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map((path) => ({ url: new URL(path, siteUrl()).href }));
}
