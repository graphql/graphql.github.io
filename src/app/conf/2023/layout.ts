import type { Metadata } from "@/lib/metadata"

/**
 * Metadata of the 2023 site's layout (`./layout.astro`); pages layer theirs on
 * top. It lives in a module of its own because session and speaker pages read
 * its keywords — those of 2025 and 2026 included.
 */
export const metadata = {
  description:
    "The official GraphQL conference hosted by the GraphQL Foundation.",
  openGraph: {
    images: [
      {
        url: "/img/conf/social-pk.jpg",
        alt: "GraphQLConf 2023 hosted by the GraphQL Foundation. September 19-21, 2023. San Francisco Bay Area, California",
      },
    ],
  },
  title: {
    default: "",
    template: "%s | GraphQLConf 2023",
  },
  keywords: ["GraphQL", "GraphQLConf", "GraphQLConf 2023"],
} satisfies Metadata
