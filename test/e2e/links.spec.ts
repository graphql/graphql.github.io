import { readFileSync } from "node:fs"
import { expect, test } from "@playwright/test"

import {
  bareSource,
  compileRedirects,
  firstRedirect,
} from "../../plugins/redirects"

/**
 * Every internal link on every page of the sitemap arrives: the target does
 * not answer 404, and a `#fragment` names an element in the target's HTML.
 * Internal destinations of the redirects in `vercel.json` are checked the
 * same way.
 *
 * It reads the whole site, so it runs against a production build only: in CI,
 * or locally with `pnpm build && pnpm start` running and `CHECK_LINKS=1`.
 *
 * That server applies the redirects of `vercel.json` only where it knew the
 * path when the site was built, and none of its rewrites. Where it answers
 * 404, the rules of `vercel.json` are applied here, as Vercel would.
 *
 * Requests go through `fetch`, not Playwright's `request`, which would keep
 * every response body (videos and zips included) for the trace.
 */

const SITE = "https://graphql.org"

// Fragments that only exist once the page runs, or that come from text
// written in Sched and published as it is.
const allowedMissingFragments = new Set([
  "/conf/2025/schedule/#current-time-marker",
  "/conf/2026/schedule/#current-time-marker",
  "/day/2026/schedule/#current-time-marker",
  "/conf/2023/sessions/6543e60efc3f0c20d24a40cffef29558/#1",
  "/conf/2023/sessions/edcb92ba1f2478b935124038ec1b20f0/#2",
  "/conf/2024/schedule/6fd1c120b48d6c62c4544ccbf27a665a/#GraphQL",
])

const { redirects = [], rewrites = [] } = JSON.parse(
  readFileSync("vercel.json", "utf-8"),
) as Record<"redirects" | "rewrites", { source: string; destination: string }[]>
const redirectRules = compileRedirects(redirects)
const rewriteRules = compileRedirects(rewrites)

const decode = (text: string) =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")

async function each<T>(items: T[], work: (item: T) => Promise<void>) {
  const queue = [...items]
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
        await work(item)
      }
    }),
  )
}

test.describe.configure({ timeout: 10 * 60 * 1000 })

test.skip(
  !process.env.CI && !process.env.CHECK_LINKS,
  "reads every page: set CHECK_LINKS=1 against a production build",
)

test("internal links and redirects arrive", async ({ baseURL }) => {
  const get = (path: string) =>
    fetch(new URL(path, baseURL), {
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    })

  /**
   * The response for `path`, following the rules of `vercel.json` where the
   * server does not. `undefined`: it leaves the site, which is not checked.
   */
  async function arrive(path: string) {
    for (let hops = 0; hops < 5; hops++) {
      const response = await get(path)
      const location = response.headers.get("location")
      if (location) {
        await response.body?.cancel()
        const next = new URL(location, new URL(path, SITE))
        if (next.origin !== SITE && next.origin !== new URL(baseURL!).origin) {
          return undefined
        }
        path = next.pathname
        continue
      }
      if (response.status !== 404) return response
      const bare = bareSource(path)
      const rule =
        firstRedirect(redirectRules, bare) ?? firstRedirect(rewriteRules, bare)
      if (!rule) return response
      await response.body?.cancel()
      if (!rule.destination.startsWith("/")) return undefined
      path = rule.destination
    }
    throw new Error(`more than 5 redirects from ${path}`)
  }

  async function sitemapPaths(path: string): Promise<string[]> {
    const xml = await (await get(path)).text()
    const paths = [...xml.matchAll(/<loc>([^<]+)/g)].map(
      match => new URL(match[1]).pathname,
    )
    if (!xml.includes("<sitemapindex")) return paths
    return (await Promise.all(paths.map(sitemapPaths))).flat()
  }

  /** target path → fragment → where it is linked from */
  const links = new Map<string, Map<string, Set<string>>>()
  const add = (url: URL, from: string) => {
    const fragments = links.get(url.pathname) ?? new Map()
    links.set(url.pathname, fragments)
    const fragment = decodeURIComponent(url.hash.slice(1))
    fragments.set(fragment, (fragments.get(fragment) ?? new Set()).add(from))
  }

  const pages = await sitemapPaths("/sitemap-index.xml")
  expect(pages.length).toBeGreaterThan(500)
  await each(pages, async page => {
    const html = await (await get(page)).text()
    for (const [, raw] of html.matchAll(/<a\b[^>]*?\bhref="([^"]*)"/g)) {
      const href = decode(raw)
      if (/^(mailto|tel|javascript):/i.test(href)) continue
      let url: URL
      try {
        url = new URL(href, SITE + page)
      } catch {
        continue
      }
      if (url.origin === SITE) add(url, page)
    }
  })

  for (const { source, destination } of redirects) {
    // External destinations, and ones built from parameters.
    if (!destination.startsWith("/") || destination.includes(":")) continue
    add(new URL(destination, SITE), `vercel.json ${source}`)
  }

  const problems: string[] = []
  await each([...links], async ([target, fragments]) => {
    const from = [...new Set([...fragments.values()].flatMap(s => [...s]))]
    const example = `${from.length} source(s), e.g. ${from[0]}`
    let response: Response | undefined
    try {
      response = await arrive(target)
    } catch (error) {
      problems.push(`${String(error).split("\n")[0]} ${target}  ← ${example}`)
      return
    }
    if (!response) return
    if (response.status >= 400) {
      await response.body?.cancel()
      problems.push(`${response.status} ${target}  ← ${example}`)
      return
    }
    const wanted = [...fragments.keys()].filter(
      fragment =>
        fragment && !allowedMissingFragments.has(`${target}#${fragment}`),
    )
    if (
      !wanted.length ||
      !response.headers.get("content-type")?.startsWith("text/html")
    ) {
      await response.body?.cancel()
      return
    }
    const html = await response.text()
    const ids = new Set(
      [...html.matchAll(/\b(?:id|name)="([^"]+)"/g)].map(match =>
        decode(match[1]),
      ),
    )
    for (const fragment of wanted) {
      if (ids.has(fragment)) continue
      const sources = [...fragments.get(fragment)!]
      problems.push(
        `# ${target}#${fragment}  ← ${sources.length} source(s), e.g. ${sources[0]}`,
      )
    }
  })

  expect(problems.sort()).toEqual([])
})
