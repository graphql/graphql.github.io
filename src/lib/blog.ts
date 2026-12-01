import { pageMap } from "virtual:page-map"

import type { BlogMdxContent } from "@/components/blog-page/mdx-types"
import type { PageMapItem } from "@/components/docs/normalize-pages"

/** Every blog post, newest first. */
export function getBlogPosts(): BlogMdxContent[] {
  const blog = pageMap.find(
    (item): item is Extract<PageMapItem, { children: PageMapItem[] }> =>
      "children" in item && item.route === "/blog",
  )
  const posts: BlogMdxContent[] = []
  const collect = (items: PageMapItem[]) => {
    for (const item of items) {
      if ("children" in item) collect(item.children)
      else if ("frontMatter" in item && item.frontMatter) {
        posts.push({
          route: item.route,
          frontMatter: {
            ...(item.frontMatter as BlogMdxContent["frontMatter"]),
            date: new Date(item.frontMatter.date),
          },
        })
      }
    }
  }
  collect(blog?.children ?? [])
  return posts.sort(
    (a, b) => b.frontMatter.date.getTime() - a.frontMatter.date.getTime(),
  )
}

/** Tag → number of posts carrying it. */
export function getBlogTags(posts = getBlogPosts()) {
  const tags: Record<string, number> = {}
  for (const tag of posts.flatMap(post => post.frontMatter.tags)) {
    tags[tag] = (tags[tag] || 0) + 1
  }
  return tags
}
