import type { Metadata } from "@/lib/metadata"

/**
 * Metadata of the GraphQLConf 2025 layout (`layout.astro`). Pages that set
 * their own `openGraph` or `keywords` spread the values from here, because a
 * page's key replaces the layout's as a whole.
 */
export const metadata = {
  description:
    "Join the official GraphQL Conference by the GraphQL Foundation in Amsterdam, Netherlands, from September 8-10, 2025. Discover the future of GraphQL with leading experts, workshops, and networking opportunities.",
  openGraph: {
    siteName: "GraphQLConf 2025",
    type: "website",
    // Pages without a social image of their own use the conference one.
    images: [
      {
        url: "/conf/2025/opengraph-image.png",
        width: 1200,
        height: 630,
        type: "image/png",
      },
    ],
  },
  title: {
    default: "",
    template: "%s | GraphQLConf 2025",
  },
  keywords: ["GraphQL", "GraphQLConf", "GraphQLConf 2025"],
} satisfies Metadata
