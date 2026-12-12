import { readdir, readFile } from "node:fs/promises"
import path from "node:path"

import matter from "gray-matter"
import title from "title"
import type { Plugin } from "vite"

/** Full page map: every page's front matter. Server-side use. */
const VIRTUAL_ID = "virtual:page-map"
/**
 * Navigation-only page map for code that ships to the browser (navbar,
 * sidebar): front matter is cut down to the fields titles are derived from.
 */
const NAV_VIRTUAL_ID = "virtual:page-map/nav"
const RESOLVED_ID = "\0" + VIRTUAL_ID
const RESOLVED_NAV_ID = "\0" + NAV_VIRTUAL_ID
const NAV_FRONT_MATTER_KEYS = ["title", "sidebarTitle"]
const MARKDOWN = /\.mdx?$/
const META = /^_meta\.(js|jsx|ts|tsx)$/

interface Options {
  /** Directory holding the content tree, relative to the project root. */
  contentDir: string
}

type Entry =
  | { meta: string }
  | { name: string; route: string; frontMatter: Record<string, unknown> }
  | { name: string; route: string; children: Entry[] }

/**
 * Builds the site's page map: the tree of content pages with their front
 * matter, plus each folder's `_meta` file. It is what the navbar, sidebar,
 * breadcrumbs and pagination are derived from.
 *
 * The shape (and the rules for turning it into navigation, see
 * `src/components/docs/normalize-pages.ts`) is the one Nextra 3 used, so
 * `_meta` files keep working exactly as contributors know them.
 */
export function pageMap({ contentDir }: Options): Plugin {
  let root = process.cwd()
  const metaFiles: string[] = []

  async function collect(dir: string, route: string): Promise<Entry[]> {
    const files = await readdir(dir, { withFileTypes: true })
    files.sort((a, b) => a.name.localeCompare(b.name))
    const entries = await Promise.all(
      files.map(async (file): Promise<Entry | undefined> => {
        const filePath = path.join(dir, file.name)
        const { name, ext } = path.parse(filePath)
        // Dynamic routes are generated, not listed.
        if (name.startsWith("[")) return
        if (file.isDirectory()) {
          const children = await collect(filePath, joinRoute(route, file.name))
          if (!children.length) return
          return {
            name: file.name,
            route: joinRoute(route, file.name),
            children,
          }
        }
        if (ext === ".md") {
          throw new Error(
            `Content pages are MDX: rename ${path.relative(root, filePath)} to .mdx. ` +
              "Plain .md files would be rendered without the site's components.",
          )
        }
        if (MARKDOWN.test(ext)) {
          const { data } = matter(await readFile(filePath, "utf8"))
          if (!data.title) {
            data.sidebarTitle ||= title(name.replaceAll(/[-_]/g, " "), {
              special: ["SSR"],
            })
          }
          return {
            name,
            route: joinRoute(route, name === "index" ? "" : name),
            frontMatter: data,
          }
        }
        if (META.test(file.name)) {
          metaFiles.push(filePath)
          return { meta: filePath }
        }
      }),
    )
    return entries.filter(entry => entry !== undefined)
  }

  return {
    name: "graphql-org:page-map",
    configResolved(config) {
      root = config.root
    },
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID
      if (id === NAV_VIRTUAL_ID) return RESOLVED_NAV_ID
    },
    async load(id) {
      if (id !== RESOLVED_ID && id !== RESOLVED_NAV_ID) return
      const slim = id === RESOLVED_NAV_ID
      metaFiles.length = 0
      const tree = await collect(path.resolve(root, contentDir), "/")
      const imports: string[] = []
      const serialize = (entries: Entry[]): string =>
        `[${entries
          .map(entry => {
            if ("meta" in entry) {
              const local = `meta${imports.length}`
              imports.push(`import ${local} from ${JSON.stringify(entry.meta)}`)
              return `{ data: ${local} }`
            }
            if ("children" in entry) {
              return `{ name: ${JSON.stringify(entry.name)}, route: ${JSON.stringify(entry.route)}, children: ${serialize(entry.children)} }`
            }
            if (!slim) return JSON.stringify(entry)
            return JSON.stringify({
              ...entry,
              frontMatter: Object.fromEntries(
                NAV_FRONT_MATTER_KEYS.filter(
                  key => key in entry.frontMatter,
                ).map(key => [key, entry.frontMatter[key]]),
              ),
            })
          })
          .join(",")}]`
      const body = serialize(tree)
      for (const file of metaFiles) this.addWatchFile(file)
      return `${imports.join("\n")}\nexport const pageMap = ${body}\n`
    },
    configureServer(server) {
      const contentRoot = path.resolve(root, contentDir)
      const invalidate = (file: string) => {
        if (!file.startsWith(contentRoot)) return
        let found = false
        for (const id of [RESOLVED_ID, RESOLVED_NAV_ID]) {
          const module = server.moduleGraph.getModuleById(id)
          if (!module) continue
          server.moduleGraph.invalidateModule(module)
          found = true
        }
        if (found) server.ws.send({ type: "full-reload" })
      }
      // Front matter feeds the page map, so content edits refresh it too.
      server.watcher.on("add", invalidate)
      server.watcher.on("unlink", invalidate)
      server.watcher.on("change", file => {
        if (MARKDOWN.test(file) || META.test(path.basename(file))) {
          invalidate(file)
        }
      })
    },
  }
}

function joinRoute(parent: string, segment: string) {
  return path.posix.join(parent, segment)
}
