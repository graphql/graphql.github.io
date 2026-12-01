import type { AstroIntegration } from "astro"

/**
 * Image optimisation.
 *
 * Images rendered with `@/lib/image` request resized variants from
 * `/_vercel/image?url=…&w=…&q=…`. On Vercel that is the platform's Image
 * Optimization service, configured through the adapter (`vercelImages`).
 *
 * Everywhere else — `astro dev` and the Node build used for local previews,
 * tests and self-hosting — this integration serves the same URL from an
 * endpoint of our own (`./image-endpoint.ts`, Sharp), so pages are identical
 * in every environment.
 */
export const IMAGE_SIZES = [
  16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048,
  3840,
]

export const REMOTE_IMAGE_HOSTS = ["avatars.sched.co"]

export const vercelImages = {
  sizes: IMAGE_SIZES,
  formats: ["image/webp" as const],
  minimumCacheTTL: 60,
  remotePatterns: REMOTE_IMAGE_HOSTS.map(hostname => ({
    protocol: "https" as const,
    hostname,
  })),
}

export function localImageOptimizer(): AstroIntegration {
  return {
    name: "graphql-org:local-image-optimizer",
    hooks: {
      "astro:config:setup": ({ injectRoute }) => {
        injectRoute({
          pattern: "/_vercel/image",
          entrypoint: new URL("./image-endpoint.ts", import.meta.url),
          prerender: false,
        })
      },
    },
  }
}
