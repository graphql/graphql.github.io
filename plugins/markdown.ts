/**
 * The one Markdown/MDX pipeline for the site.
 *
 * It is shared by content pages (compiled by Astro) and by `.mdx` snippets
 * imported into React components (compiled by `plugins/react-mdx.ts`), so a
 * code fence renders the same wherever it is written.
 *
 * Code-block handling follows what Nextra 3 did, because the site's styles and
 * its `<Pre>` component are written against that markup:
 * `rehype-pretty-code` (Shiki) for highlighting, plus `data-filename`,
 * `data-copy` and `data-word-wrap` attributes parsed from the fence meta.
 */
import path from "node:path"

import { remarkNpm2Yarn } from "@theguild/remark-npm2yarn"
import Slugger from "github-slugger"
import { imageSizeFromFile } from "image-size/fromFile"
import rehypeMermaid, { type RehypeMermaidOptions } from "rehype-mermaid"
import rehypePrettyCode, {
  type Options as PrettyCodeOptions,
} from "rehype-pretty-code"
import remarkSmartypants from "remark-smartypants"
import { bundledLanguages, getHighlighter } from "shiki"
import type { Pluggable } from "unified"
import { visit } from "unist-util-visit"

import darkTheme from "../src/_design-system/syntax/dark.json"
import lightTheme from "../src/_design-system/syntax/light.json"
import { remarkGraphiQLComment } from "../src/remark-graphiql-comment.js"

const CODE_BLOCK_FILENAME_REGEX = /filename="([^"]+)"/

const prettyCodeOptions: PrettyCodeOptions = {
  keepBackground: false,
  grid: false,
  onVisitLine(node) {
    // Keep empty lines from collapsing.
    if (node.children.length === 0) {
      node.children.push({ type: "text", value: " " })
    }
    delete node.properties["data-line"]
  },
  theme: {
    light: lightTheme,
    dark: darkTheme,
  } as unknown as PrettyCodeOptions["theme"],
  defaultLang: { block: "plaintext" },
  getHighlighter: options =>
    getHighlighter({ ...options, langs: Object.keys(bundledLanguages) }),
  filterMetaString: meta => meta.replace(CODE_BLOCK_FILENAME_REGEX, ""),
}

/** `filename="…"`, `copy` and `word-wrap=false` in the fence meta. */
const rehypeParseCodeMeta = () => (tree: any) => {
  visit(tree, { tagName: "pre" }, (node: any) => {
    const [code] = node.children
    const { meta = "" } = code.data || {}
    node.__filename = meta.match(CODE_BLOCK_FILENAME_REGEX)?.[1]
    node.properties["data-filename"] = node.__filename
    node.__hasWordWrap = !meta.includes("word-wrap=false")
    if (node.__hasWordWrap) node.properties["data-word-wrap"] = ""
    node.__hasCopyCode = /( |^)copy($| )/.test(meta)
    if (node.__hasCopyCode) node.properties["data-copy"] = ""
  })
}

/** Unwraps pretty-code's `<figure>` and carries the meta attributes over. */
const rehypeAttachCodeMeta = () => (tree: any) => {
  visit(tree, [{ tagName: "figure" }, { tagName: "span" }], (node: any) => {
    if (!("data-rehype-pretty-code-figure" in node.properties)) return
    const pre = Object.assign(node, node.children[0])
    delete pre.properties["data-theme"]
    if (pre.tagName === "pre") {
      const [code] = pre.children
      delete code.properties["data-theme"]
      delete code.properties["data-language"]
      if (pre.__hasWordWrap) pre.properties["data-word-wrap"] = ""
      if (pre.__filename) pre.properties["data-filename"] = pre.__filename
      if (pre.__hasCopyCode) pre.properties["data-copy"] = ""
    } else {
      delete node.children[0].properties.className
    }
  })
}

/**
 * JSX nodes created by other plugins (npm2yarn's tabs) can come without an
 * `attributes` array, which Astro's MDX analysis reads unconditionally.
 */
const remarkNormalizeJsxNodes = () => (tree: any) => {
  visit(tree, ["mdxJsxFlowElement", "mdxJsxTextElement"], (node: any) => {
    node.attributes ||= []
    node.children ||= []
  })
}

/** `## Heading [#custom-id]` */
const remarkCustomHeadingId = () => (tree: any) => {
  visit(tree, "heading", (node: any) => {
    const lastChild = node.children.at(-1)
    if (!lastChild || lastChild.type !== "text") return
    const matched = lastChild.value.match(/\s*\[#([^]+?)]\s*$/)
    if (!matched) return
    node.data ||= {}
    ;(node.data.hProperties ||= {}).id = matched[1]
    lastChild.value = lastChild.value.slice(0, matched.index)
  })
}

const flatten = (node: any): string =>
  node.children
    .map((child: any) =>
      "children" in child
        ? flatten(child)
        : "value" in child
          ? child.value
          : "",
    )
    .join("")

/**
 * Gives h2–h6 a GitHub-style id and records them as the page's table of
 * contents (`toc`) together with the page title taken from the first h1
 * (`h1`). Both land in the front matter that `render()` returns.
 */
const remarkHeadings = () => (tree: any, file: any) => {
  const slugger = new Slugger()
  const toc: { depth: number; value: string; id: string }[] = []
  let h1: string | undefined
  visit(tree, "heading", (node: any, _index, parent: any) => {
    if (node.depth === 1) {
      // The title keeps the quotes as typed: smartypants has already curled
      // them for the page, and a `<title>` should match what people search.
      h1 ??= flatten(node).replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      return
    }
    node.data ||= {}
    const properties = (node.data.hProperties ||= {})
    if (parent?.name === "Tab" || parent?.name === "Tabs.Tab") {
      delete properties.id
      return
    }
    const value = flatten(node)
    properties.id = slugger.slug(properties.id || value)
    toc.push({ depth: node.depth, value, id: properties.id })
  })
  const frontmatter = (file.data.astro ||= {}).frontmatter || {}
  file.data.astro.frontmatter = { ...frontmatter, toc, h1 }
}

const ZOOMABLE_IMAGE_COMPONENT = "ZoomableImage"
const ZOOMABLE_IMAGE_PATH = "@/components/docs/zoomable-image"

const esmImport = (specifier: object, source: string) => ({
  type: "mdxjsEsm",
  value: "",
  data: {
    estree: {
      type: "Program",
      sourceType: "module",
      body: [
        {
          type: "ImportDeclaration",
          source: {
            type: "Literal",
            value: source,
            raw: JSON.stringify(source),
          },
          specifiers: [specifier],
        },
      ],
    },
  },
})

/**
 * Markdown images become `<ZoomableImage>`: sized (so the page does not jump
 * when they load), lazy, and click-to-zoom.
 *
 * `![alt](./shot.png)` is bundled like any imported asset; `![alt](/img/x.png)`
 * refers to `public/`. Either way the dimensions are read from the file here,
 * at build time. Remote images are left unsized.
 */
const remarkImages = () => async (tree: any, file: any) => {
  const definitions = new Map<string, string>()
  visit(tree, "definition", (node: any) => {
    definitions.set(node.identifier, node.url)
  })

  const images: any[] = []
  visit(tree, ["image", "imageReference"], (node: any) => {
    images.push(node)
  })
  if (!images.length) return

  const publicDir = path.join(file.cwd || process.cwd(), "public")
  const imports = new Map<string, string>()

  await Promise.all(
    images.map(async node => {
      const url = decodeURI(
        node.type === "image"
          ? node.url
          : (definitions.get(node.identifier) ?? ""),
      )
      if (!url) return

      const attributes: any[] = [
        { type: "mdxJsxAttribute", name: "client:visible", value: null },
      ]
      if (node.alt) {
        attributes.push({
          type: "mdxJsxAttribute",
          name: "alt",
          value: node.alt,
        })
      }

      if (/^https?:\/\//.test(url)) {
        attributes.push({ type: "mdxJsxAttribute", name: "src", value: url })
      } else {
        const isPublic = url.startsWith("/")
        const filePath = isPublic
          ? path.join(publicDir, url)
          : path.resolve(path.dirname(file.path), url)
        const { width, height } = await imageSizeFromFile(filePath)
        attributes.push(
          { type: "mdxJsxAttribute", name: "width", value: String(width) },
          { type: "mdxJsxAttribute", name: "height", value: String(height) },
        )
        if (isPublic) {
          attributes.push({ type: "mdxJsxAttribute", name: "src", value: url })
        } else {
          // Bundled: `import __img0 from "./shot.png?url"`
          const specifier = url.startsWith(".") ? url : `./${url}`
          let local = imports.get(specifier)
          if (!local) {
            local = `__img${imports.size}`
            imports.set(specifier, local)
          }
          attributes.push({
            type: "mdxJsxAttribute",
            name: "src",
            value: {
              type: "mdxJsxAttributeValueExpression",
              value: local,
              data: {
                estree: {
                  type: "Program",
                  sourceType: "module",
                  body: [
                    {
                      type: "ExpressionStatement",
                      expression: { type: "Identifier", name: local },
                    },
                  ],
                },
              },
            },
          })
        }
      }

      for (const key of Object.keys(node)) {
        if (key !== "position") delete node[key]
      }
      Object.assign(node, {
        type: "mdxJsxTextElement",
        name: ZOOMABLE_IMAGE_COMPONENT,
        attributes,
        children: [],
      })
    }),
  )

  tree.children.unshift(
    esmImport(
      {
        type: "ImportSpecifier",
        imported: { type: "Identifier", name: ZOOMABLE_IMAGE_COMPONENT },
        local: { type: "Identifier", name: ZOOMABLE_IMAGE_COMPONENT },
      },
      ZOOMABLE_IMAGE_PATH,
    ),
    ...[...imports].map(([specifier, local]) =>
      esmImport(
        {
          type: "ImportDefaultSpecifier",
          local: { type: "Identifier", name: local },
        },
        `${specifier}?url`,
      ),
    ),
  )
}

/**
 * Links from one content file to another.
 *
 * A file extension is dropped (`./queries.mdx` → `./queries`), and a relative
 * link is resolved against the file it is written in: in `learn/schema.mdx`,
 * `./queries` means `/learn/queries`. Left as written, a browser would
 * resolve it against the page's URL, `/learn/schema/`, and end up at
 * `/learn/schema/queries`.
 */
const remarkContentLinks = () => (tree: any, file: any) => {
  const source = file.path
    ?.replaceAll("\\", "/")
    .match(/\/src\/content\/(.+)\.mdx?$/)?.[1]
  const page = source && "/" + source.replace(/(^|\/)index$/, "")
  visit(tree, "link", (node: any) => {
    if (/^([a-z][a-z\d+.-]*:|\/\/)/i.test(node.url)) return
    node.url = node.url.replace(/\.mdx?(?:(?=[#?])|$)/, "")
    if (page && /^[^/#?]/.test(node.url)) {
      const { pathname, search, hash } = new URL(node.url, `http://_${page}`)
      node.url = pathname + search + hash
    }
  })
}

const mermaidOptions: RehypeMermaidOptions = {
  mermaidConfig: {
    fontFamily: "var(--font-sans)", // monospace is far too wide here
    theme: "null",
    look: "classic",
    flowchart: { defaultRenderer: "elk", padding: 6 },
    themeCSS: `
      .node rect {
        fill: var(--mermaid-node-fill);
        stroke: var(--mermaid-node-stroke);
      }
      .label text, span {
        fill: hsl(var(--color-neu-900));
        color: hsl(var(--color-neu-900));
      }
      .flowchart-link {
        stroke: var(--mermaid-arrow);
      }
      .marker {
        stroke: var(--mermaid-arrow);
        fill: var(--mermaid-arrow);
      }
    `,
  },
}

export interface PipelineOptions {
  /**
   * Module that `npm2yarn` fences import their `Tabs` from. The generated
   * import is `import { Tabs, Tab } from <tabsModule>`.
   */
  tabsModule: string
  /**
   * Whether components the pipeline inserts get Astro hydration directives.
   * True for content pages; false when the output is a React component.
   */
  islands?: boolean
}

export function remarkPlugins({
  tabsModule,
  islands = true,
}: PipelineOptions): Pluggable[] {
  return [
    [remarkGraphiQLComment, { island: islands }],
    [
      remarkNpm2Yarn,
      {
        packageName: tabsModule,
        tabNamesProp: "items",
        storageKey: "selectedPackageManager",
      },
    ],
    remarkNormalizeJsxNodes,
    ...(islands ? [remarkImages] : []),
    remarkCustomHeadingId,
    remarkHeadings,
    remarkContentLinks,
  ]
}

export function rehypePlugins(): Pluggable[] {
  return [[rehypeMermaid, mermaidOptions], ...codeBlockPlugins()]
}

/**
 * Just the code-block part of the pipeline. `theme` defaults to the site's
 * syntax themes.
 */
export function codeBlockPlugins(
  theme: PrettyCodeOptions["theme"] = prettyCodeOptions.theme,
): Pluggable[] {
  return [
    rehypeParseCodeMeta,
    [rehypePrettyCode, { ...prettyCodeOptions, theme }],
    rehypeAttachCodeMeta,
  ]
}

/** Astro applies smartypants itself; the React-MDX compiler needs it listed. */
export { remarkSmartypants }
