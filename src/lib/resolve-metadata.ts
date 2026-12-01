import {
  DEFAULT_SOCIAL_IMAGE,
  SITE_DESCRIPTION,
  SITE_URL,
} from "@/social-metadata"

import type { Metadata, SocialImage } from "./metadata"

/** Site-wide defaults. A page's metadata is layered on top of this. */
export const rootMetadata: Metadata = {
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "GraphQL",
    images: [DEFAULT_SOCIAL_IMAGE],
  },
  twitter: {
    site: "@graphql",
    card: "summary_large_image",
  },
  metadataBase: new URL(SITE_URL),
  keywords: ["GraphQL"],
  applicationName: "GraphQL.ORG",
  title: {
    default: "GraphQL",
    template: "%s | GraphQL",
  },
}

export interface ResolvedMetadata {
  title: string
  description?: string
  keywords?: string
  applicationName?: string
  canonical?: string
  robots?: string
  alternates: { type: string; href: string; title?: string }[]
  openGraph: {
    title: string
    description?: string
    url?: string
    siteName?: string
    type?: string
    publishedTime?: string
    images: SocialImage[]
  }
  twitter: {
    card?: string
    site?: string
    creator?: string
    title: string
    description?: string
    images: SocialImage[]
  }
  other: Record<string, string>
}

const absolute = (value: string | URL, base: URL) => new URL(value, base).href

function toImages(
  images: NonNullable<Metadata["openGraph"]>["images"],
  base: URL,
): SocialImage[] {
  if (!images) return []
  return (Array.isArray(images) ? images : [images]).map(image =>
    typeof image === "string" || image instanceof URL
      ? { url: absolute(image, base) }
      : { ...image, url: absolute(image.url, base) },
  )
}

/**
 * Layers metadata objects (site defaults first, the page last) and fills in
 * what was left out, following the rules the site's metadata was written
 * against: each top-level key is replaced as a whole by the innermost layer
 * that sets it, titles go through the nearest `template`, and Open Graph and
 * Twitter fall back to the page title, description and each other's images.
 */
export function resolveMetadata(...layers: (Metadata | undefined)[]) {
  let template: string | undefined
  let title = ""
  const merged: Metadata = {}

  const apply = (value: string) =>
    template ? template.replace("%s", value) : value

  for (const layer of layers) {
    if (!layer) continue
    const { title: layerTitle, ...rest } = layer
    Object.assign(merged, rest)
    if (layerTitle === undefined) continue
    if (typeof layerTitle === "string") {
      title = apply(layerTitle)
    } else if ("absolute" in layerTitle) {
      title = layerTitle.absolute
    } else {
      // A layer's template applies to the layers after it, not to itself.
      title = apply(layerTitle.default)
      if (layerTitle.template) template = layerTitle.template
    }
  }

  const base = merged.metadataBase || new URL(SITE_URL)
  const description = merged.description || undefined
  const openGraph = merged.openGraph || {}
  const twitter = merged.twitter || {}
  const ogImages = toImages(openGraph.images, base)
  const twitterImages = toImages(twitter.images, base)

  const alternates: ResolvedMetadata["alternates"] = []
  for (const [type, value] of Object.entries(merged.alternates?.types || {})) {
    for (const entry of typeof value === "string" ? [{ url: value }] : value) {
      alternates.push({
        type,
        href: absolute(entry.url, base),
        title: "title" in entry ? entry.title : undefined,
      })
    }
  }

  const robots =
    typeof merged.robots === "string"
      ? merged.robots
      : merged.robots
        ? [
            merged.robots.index === false ? "noindex" : "index",
            merged.robots.follow === false ? "nofollow" : "follow",
          ].join(", ")
        : undefined

  return {
    title,
    description,
    keywords: Array.isArray(merged.keywords)
      ? merged.keywords.join(",")
      : merged.keywords,
    applicationName: merged.applicationName,
    canonical: merged.alternates?.canonical
      ? absolute(merged.alternates.canonical, base)
      : undefined,
    robots,
    alternates,
    openGraph: {
      title: openGraph.title || title,
      description: openGraph.description || description,
      url: openGraph.url ? absolute(openGraph.url, base) : undefined,
      siteName: openGraph.siteName,
      type: openGraph.type,
      publishedTime: openGraph.publishedTime,
      images: ogImages,
    },
    twitter: {
      card:
        twitter.card || (ogImages.length ? "summary_large_image" : undefined),
      site: twitter.site,
      creator: twitter.creator,
      title: twitter.title || openGraph.title || title,
      description: twitter.description || openGraph.description || description,
      images: twitterImages.length ? twitterImages : ogImages,
    },
    other: merged.other || {},
  } satisfies ResolvedMetadata
}
