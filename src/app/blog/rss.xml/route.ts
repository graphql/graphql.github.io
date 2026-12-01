import fs from "node:fs/promises"
import path from "node:path"

import matter from "gray-matter"
import { toString } from "hast-util-to-string"
import rehypeRaw from "rehype-raw"
import remarkGfm from "remark-gfm"
import remarkMdx from "remark-mdx"
import remarkParse from "remark-parse"
import remarkRehype from "remark-rehype"
import remarkSmartypants from "remark-smartypants"
import RSS from "rss"
import { unified } from "unified"

const SITE_URL = "https://graphql.org"
const BLOG_DIR = "./src/content/blog"

/** Plain text of a post, without code blocks, for the feed description. */
async function describe(content: string, isMdx: boolean) {
  const processor = unified()
    .use(remarkParse)
    .use(isMdx ? [remarkMdx] : [])
    .use(remarkGfm)
    .use(remarkSmartypants)
    .use(remarkRehype, {
      allowDangerousHtml: true,
      passThrough: [
        "mdxjsEsm",
        "mdxJsxFlowElement",
        "mdxJsxTextElement",
        "mdxFlowExpression",
        "mdxTextExpression",
      ],
    })
    .use(isMdx ? [] : [rehypeRaw])
  const tree = await processor.run(processor.parse(content))
  return toString({
    ...tree,
    children: tree.children.filter(
      node => (node as { tagName?: string }).tagName !== "pre",
    ),
  } as never).trimStart()
}

export async function GET() {
  const files = await fs.readdir(BLOG_DIR)

  const blogs = await Promise.all(
    files
      .filter(filename => /\.mdx?$/.test(filename))
      .map(async filename => {
        const filePath = path.join(BLOG_DIR, filename)
        const { data, content } = matter(await fs.readFile(filePath, "utf8"))
        return {
          title: data.title as string,
          tags: data.tags as string[],
          byline: data.byline as string,
          date: new Date(data.date),
          fileName: path.parse(filePath).name,
          description: await describe(content, filename.endsWith(".mdx")),
        }
      }),
  )

  blogs.sort((a, b) => b.date.getTime() - a.date.getTime())

  const feed = new RSS({
    title: "Blog | GraphQL",
    description: "Blog | GraphQL",
    generator: "Astro",
    feed_url: `${SITE_URL}/blog/rss.xml`,
    site_url: SITE_URL,
    // managingEditor: "info@graphql.org",
    // webMaster: "info@graphql.org",
    copyright: `Copyright © ${new Date().getFullYear()} The GraphQL Foundation. All rights reserved.`,
    language: "en-US",
    // Published date as last blog post date
    pubDate: blogs[0].date.toUTCString(),
    ttl: 60,
  })

  for (const blog of blogs) {
    feed.item({
      title: blog.title,
      description: blog.description.slice(0, 139) + "…",
      url: `${SITE_URL}/blog/${blog.fileName}`,
      categories: blog.tags,
      author: blog.byline,
      date: blog.date.toUTCString(),
    })
  }

  return new Response(feed.xml({ indent: true }), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
    },
  })
}
