import { defineCollection } from "astro:content"
import { glob } from "astro/loaders"
import { z } from "astro/zod"

/**
 * Every Markdown page under `src/content` that is rendered by the generic
 * content route (`src/pages/[...slug].astro`). Navigation order and titles
 * come from the `_meta` files next to the content.
 */
const pages = defineCollection({
  loader: glob({
    base: "./src/content",
    pattern: "**/*.mdx",
    // Keep file names as they are: they are the URLs.
    generateId: ({ entry }) => entry.replace(/\.mdx?$/, ""),
  }),
  schema: z.looseObject({
    title: z.string().optional(),
    sidebarTitle: z.string().optional(),
    description: z.string().optional(),
    canonical: z.string().optional(),
    image: z.string().optional(),
    // Blog posts
    date: z.union([z.string(), z.date()]).optional(),
    byline: z.string().optional(),
    tags: z.array(z.string()).optional(),
    featured: z.boolean().optional(),
  }),
})

export const collections = { pages }
