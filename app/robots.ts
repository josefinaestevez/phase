import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    // These three aren't crawled at all. The signed-in pages stay crawlable so their noindex tag can be read.
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/", "/feedback"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
