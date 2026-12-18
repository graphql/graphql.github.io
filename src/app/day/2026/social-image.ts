import type { Metadata } from "@/lib/metadata"

/** Format of the cards rendered by `components/og-images`. */
export const contentType = "image/png"
export const size = {
  width: 1200,
  height: 630,
}

/**
 * `openGraph` for a page whose social card is generated next to it, at
 * `<page>/opengraph-image.png` (the endpoints in `src/pages/day/2026`).
 *
 * A page's `openGraph` replaces the layout's as a whole, so the fields
 * `src/app/day/layout.astro` sets are repeated here.
 */
export function openGraphWithImage(pagePath: string) {
  return {
    siteName: "GraphQL Day",
    type: "website",
    images: [
      { url: `${pagePath}opengraph-image.png`, ...size, type: contentType },
    ],
  } satisfies Metadata["openGraph"]
}
