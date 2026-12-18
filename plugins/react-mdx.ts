import { compile } from "@mdx-js/mdx"
import remarkGfm from "remark-gfm"
import type { Plugin } from "vite"

import { rehypePlugins, remarkPlugins, remarkSmartypants } from "./markdown"

const QUERY = "?react"
const SUFFIX = "?react-mdx.jsx"

/**
 * `import Snippet from "./snippet.mdx?react"` — an MDX file as a React
 * component.
 *
 * Astro compiles `.mdx` to Astro components, which only `.astro` files can
 * render. The code samples on the landing page, the conference FAQs and the
 * like are rendered in the middle of React trees (some of them hydrated), so
 * with `?react` a file goes through `@mdx-js/mdx` instead, with the same
 * remark/rehype pipeline as the content pages.
 */
export function reactMdx(): Plugin {
  return {
    name: "graphql-org:react-mdx",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (!source.endsWith(".mdx" + QUERY)) return
      const resolved = await this.resolve(
        source.slice(0, -QUERY.length),
        importer,
        { ...options, skipSelf: true },
      )
      // A different "extension" keeps Astro's own MDX plugin away from it.
      if (resolved) return resolved.id + SUFFIX
    },
    async load(id) {
      if (!id.endsWith(SUFFIX)) return
      const file = id.slice(0, -SUFFIX.length)
      this.addWatchFile(file)
      const source = await this.fs.readFile(file, { encoding: "utf8" })
      const compiled = await compile(
        { value: source, path: file },
        {
          jsxImportSource: "react",
          remarkPlugins: [
            remarkGfm,
            ...remarkPlugins({
              tabsModule: "@/components/docs/tabs",
              islands: false,
            }),
            remarkSmartypants,
          ],
          rehypePlugins: rehypePlugins(),
        },
      )
      return { code: String(compiled), map: null }
    },
  }
}
