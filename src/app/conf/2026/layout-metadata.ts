import type { Metadata } from "@/lib/metadata"

/**
 * Metadata of the GraphQLConf 2026 layout (`layout.astro`). Pages that set
 * their own `openGraph` or `keywords` spread the values from here, because a
 * page's key replaces the layout's as a whole.
 */
export const metadata = {
  description:
    "Join the official GraphQL Conference by the GraphQL Foundation in Fremont, California, from May 19-20, 2026. Discover the future of GraphQL with leading experts, workshops, and networking opportunities.",
  openGraph: {
    siteName: "GraphQLConf 2026",
    type: "website",
    // Pages without a social image of their own use the conference one.
    images: [
      {
        url: "/conf/2026/opengraph-image.png",
        width: 1200,
        height: 630,
        type: "image/png",
      },
    ],
  },
  title: {
    default: "",
    template: "%s | GraphQLConf 2026",
  },
  keywords: ["GraphQL", "GraphQLConf", "GraphQLConf 2026"],
} satisfies Metadata
