import type { Metadata } from "@/lib/metadata"

/**
 * Metadata of the 2024 site's layout (`./layout.astro`); pages layer theirs on
 * top. It lives in a module of its own because session and speaker pages read
 * its keywords and its social image.
 */
export const metadata = {
  description:
    "The official GraphQL conference hosted by the GraphQL Foundation.",
  openGraph: {
    images: [
      {
        url: "/img/og-graphql-conf-2024.jpeg",
        alt: "GraphQLConf 2024 hosted by the GraphQL Foundation. September 10-12, 2024. San Francisco Bay Area, California",
      },
    ],
  },
  title: {
    default: "",
    template: "%s | GraphQLConf 2024",
  },
  keywords: ["GraphQL", "GraphQLConf", "GraphQLConf 2024"],
} satisfies Metadata
