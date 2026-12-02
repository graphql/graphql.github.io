import { writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"

import type { AstroIntegration } from "astro"

/**
 * Writes `sitemap.xml` with every prerendered page.
 *
 * One flat file at `/sitemap.xml`, the URL search engines already know for
 * this site. Redirect stubs and the 404 page are left out.
 */
export function sitemap({
  exclude = [],
}: { exclude?: RegExp[] } = {}): AstroIntegration {
  let site = ""
  return {
    name: "graphql-org:sitemap",
    hooks: {
      "astro:config:done": ({ config }) => {
        if (!config.site) throw new Error("`site` is required for the sitemap")
        site = config.site.replace(/\/$/, "")
      },
      "astro:build:done": async ({ pages, dir, logger }) => {
        const lastmod = new Date().toISOString()
        const urls = pages
          .map(page => `/${page.pathname}`)
          .filter(
            pathname =>
              // Pages end with a slash; endpoints (feeds, images) do not.
              pathname.endsWith("/") &&
              pathname !== "/404/" &&
              !exclude.some(pattern => pattern.test(pathname)),
          )
          // A last segment with a dot in it (`/speakers/jane.doe/`) reads as
          // a file name: Vercel serves that page without the slash and
          // redirects the other form, as Next.js did.
          .map(pathname => pathname.replace(/(\/[^/]+\.\w+)\/$/, "$1"))
          .sort()
        const xml =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          urls
            .map(
              pathname =>
                `<url><loc>${site}${encodeURI(pathname)}</loc><lastmod>${lastmod}</lastmod><changefreq>daily</changefreq><priority>0.7</priority></url>`,
            )
            .join("\n") +
          `\n</urlset>\n`
        await writeFile(fileURLToPath(new URL("sitemap.xml", dir)), xml)
        logger.info(`sitemap.xml: ${urls.length} URLs`)
      },
    },
  }
}
