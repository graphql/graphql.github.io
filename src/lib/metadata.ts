/**
 * Page metadata, rendered into `<head>` by `src/layouts/seo.astro`.
 *
 * The shape follows the subset of the Next.js Metadata API this site used, so
 * the metadata objects could move over unchanged.
 */
export interface SocialImage {
  url: string | URL
  width?: number
  height?: number
  type?: string
  alt?: string
}

export interface Metadata {
  title?: string | { absolute: string } | { default: string; template?: string }
  description?: string | null
  keywords?: string | string[]
  alternates?: {
    canonical?: string | URL
    types?: Record<string, string | { url: string; title?: string }[]>
  }
  robots?: string | { index?: boolean; follow?: boolean }
  openGraph?: {
    title?: string
    description?: string
    url?: string | URL
    siteName?: string
    type?: "website" | "article"
    images?: string | URL | SocialImage | (string | URL | SocialImage)[]
    publishedTime?: string
    authors?: string | string[]
  }
  twitter?: {
    card?: "summary" | "summary_large_image"
    site?: string
    creator?: string
    title?: string
    description?: string
    images?: string | URL | SocialImage | (string | URL | SocialImage)[]
  }
  icons?: unknown
  metadataBase?: URL
  applicationName?: string
  other?: Record<string, string>
}
