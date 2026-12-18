import { readFile } from "node:fs/promises"
import path from "node:path"

import fg from "fast-glob"
import matter from "gray-matter"

import { renderMarkdown } from "@/lib/render-markdown"

import githubInfo from "../../../scripts/get-github-info/github-stats.json"
import slugMap from "../../code/slug-map.json"
import { readmeComponents } from "./readme-components"

export interface PackageInfo {
  name: string
  description: string
  url: string
  github: string
  npm: string
  gem?: string
}

export interface CodePageLibrary {
  /** Path of the entry under `src/code`, without the extension. */
  id: string
  tags: string[]
  frontMatter: PackageInfo
  stars?: number
  formattedStars?: string
  lastRelease?: string
  license?: string
  /** Whether the entry has a README (see `./readmes.ts`). */
  hasReadme: boolean
}

export interface CodePageTag {
  tag: string
  count: number
  name: string
}

/**
 * Reads every library entry under `src/code`: front matter, tags derived from
 * the folder it is in, GitHub stats and the README rendered to HTML.
 */
export async function getCodePageData() {
  // Sorted: the glob returns files in whatever order the disk yields them,
  // and that order decides how libraries with equal stars are listed. Ties
  // therefore come out in a different order than on the Next.js site, on
  // purpose.
  const filePaths = (await fg("./src/code/**/*.md")).sort()
  const readmes: Record<string, string> = {}
  const allTags: Record<string, number> = Object.create(null)

  const libraries = await Promise.all(
    filePaths.map(async (filePath): Promise<CodePageLibrary> => {
      const relative = path.relative("./src/code", filePath)
      let segments = relative.split("/").slice(0, -1)
      // Do not add `language-support` as tag
      if (segments[0] === "language-support") segments = segments.slice(1)
      // Do not add all folders as tags under `tools` folder
      if (segments[0] === "tools") segments.splice(1, 1)

      const { data, content } = matter(await readFile(filePath, "utf8"))
      const frontMatter = data as PackageInfo
      const id = relative.replace(/\.md$/, "")
      const hasReadme = content.trim().length > 0

      for (const tag of segments) {
        if (tag.includes("_")) {
          throw new Error(
            `Tag ${tag} contains an underscore, which is not allowed.`,
          )
        }
        allTags[tag] = (allTags[tag] ?? 0) + 1
      }
      if (
        frontMatter.url &&
        frontMatter.github &&
        frontMatter.url
          .toLowerCase()
          .replace(/\/$/, "")
          .endsWith(frontMatter.github.toLowerCase())
      ) {
        throw new Error(
          `Remove frontmatter.url since URL "${frontMatter.url}" ends with the same slug as the GitHub repo "${frontMatter.github}".`,
        )
      }

      if (hasReadme) {
        readmes[id] = await renderMarkdown(content, {
          components: readmeComponents,
          theme: { light: "github-light", dark: "github-dark" },
        })
      }

      const stars = (
        githubInfo as Record<
          string,
          | {
              stars: number
              formattedStars: string
              formattedLastRelease: string
              license: string
            }
          | undefined
        >
      )[frontMatter.github]
      return {
        id,
        tags: segments,
        frontMatter,
        ...(stars && {
          stars: stars.stars,
          formattedStars: stars.formattedStars,
          lastRelease: stars.formattedLastRelease,
          license: stars.license,
        }),
        hasReadme,
      }
    }),
  )

  const tags: CodePageTag[] = Object.entries(allTags)
    .map(([tag, count]) => ({
      tag,
      count,
      name: (slugMap as Record<string, string>)[tag] ?? tag,
    }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))

  return {
    // Most starred first; ties stay in path order.
    libraries: libraries.sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0)),
    tags,
    readmes,
  }
}
