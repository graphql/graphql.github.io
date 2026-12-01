import { evaluate } from "@mdx-js/mdx"
import type { ComponentType } from "react"
import * as runtime from "react/jsx-runtime"
import { renderToStaticMarkup } from "react-dom/server"
import rehypeRaw from "rehype-raw"
import remarkGfm from "remark-gfm"
import remarkSmartypants from "remark-smartypants"

import { codeBlockPlugins } from "../../plugins/markdown"

/**
 * Renders a Markdown string to HTML at build time, with code fences
 * highlighted like everywhere else on the site.
 *
 * For Markdown that is data rather than a page — library READMEs on the code
 * page, for instance. `components` maps elements to React components, which
 * are rendered to static markup.
 */
export async function renderMarkdown(
  source: string,
  {
    components,
    theme,
  }: {
    components?: Record<string, ComponentType<any>>
    theme?: Parameters<typeof codeBlockPlugins>[0]
  } = {},
) {
  const { default: Content } = await evaluate(source, {
    ...runtime,
    format: "md",
    remarkPlugins: [remarkGfm, remarkSmartypants],
    rehypePlugins: [rehypeRaw, ...codeBlockPlugins(theme)],
  })
  return renderToStaticMarkup(<Content components={components} />)
}
