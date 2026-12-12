/**
 * Follows every internal link on every page of a site and lists the ones that
 * do not arrive: the target answers 404, or the link has a `#fragment` that no
 * element in the target's HTML carries.
 *
 *   tsx benchmarks/link-check.ts --origin http://127.0.0.1:4321 \
 *     --sitemap http://127.0.0.1:4321/sitemap-index.xml --out benchmarks/results/links-astro.json
 *
 * The sitemap only says which pages to read, so the sitemap of one build can
 * be used to crawl another (`--origin http://localhost:3200`). Links written
 * as `https://graphql.org/...` count as internal.
 */
import { mkdir, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import { parseArgs } from "node:util"

const { values } = parseArgs({
  options: {
    origin: { type: "string" },
    sitemap: { type: "string" },
    site: { type: "string", default: "https://graphql.org" },
    out: { type: "string" },
    concurrency: { type: "string", default: "8" },
  },
})
if (!values.origin || !values.sitemap) {
  throw new Error("usage: --origin <origin> --sitemap <url>")
}
const origin = values.origin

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
    Array.from({ length: Number(values.concurrency) }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
        await work(item)
      }
    }),
  )
}

/**
 * Page paths from a sitemap, following a sitemap index to its sitemaps. The
 * host in `<loc>` is ignored, so a production sitemap can list pages of a
 * local build.
 */
async function sitemapPaths(url: string): Promise<string[]> {
  const xml = await (await fetch(url)).text()
  const locations = [...xml.matchAll(/<loc>([^<]+)/g)].map(match => match[1])
  if (!xml.includes("<sitemapindex")) {
    return locations.map(location => new URL(location).pathname)
  }
  const nested = await Promise.all(
    locations.map(location =>
      sitemapPaths(new URL(new URL(location).pathname, url).href),
    ),
  )
  return nested.flat()
}

const pages = await sitemapPaths(values.sitemap)

/** target path → fragment → pages that link to it */
const links = new Map<string, Map<string, string[]>>()
await each(pages, async page => {
  const html = await (await fetch(origin + page)).text()
  for (const [, raw] of html.matchAll(/<a\b[^>]*?\bhref="([^"]*)"/g)) {
    const href = decode(raw)
    if (/^(mailto|tel|javascript):/i.test(href)) continue
    let url: URL
    try {
      url = new URL(href, values.site + page)
    } catch {
      continue
    }
    if (url.origin !== values.site) continue
    const fragments = links.get(url.pathname) ?? new Map<string, string[]>()
    links.set(url.pathname, fragments)
    const fragment = decodeURIComponent(url.hash.slice(1))
    fragments.set(fragment, [...(fragments.get(fragment) ?? []), page])
  }
})

const broken: { target: string; status: number; from: string[] }[] = []
const missingFragments: { target: string; from: string[] }[] = []
await each([...links], async ([target, fragments]) => {
  const response = await fetch(origin + target)
  const from = [...new Set([...fragments.values()].flat())].sort()
  if (response.status >= 400) {
    await response.body?.cancel()
    broken.push({ target, status: response.status, from })
    return
  }
  const wanted = [...fragments.keys()].filter(Boolean)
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
    if (!ids.has(fragment)) {
      missingFragments.push({
        target: `${target}#${fragment}`,
        from: [...new Set(fragments.get(fragment))].sort(),
      })
    }
  }
})
broken.sort((a, b) => a.target.localeCompare(b.target))
missingFragments.sort((a, b) => a.target.localeCompare(b.target))

console.log(
  `${origin}: ${pages.length} pages, ${links.size} distinct internal targets, ` +
    `${broken.length} broken, ${missingFragments.length} fragments not in the HTML`,
)
for (const { target, status, from } of broken) {
  console.log(
    `  ${status} ${target}  ← ${from.length} page(s), e.g. ${from[0]}`,
  )
}
for (const { target, from } of missingFragments) {
  console.log(`  # ${target}  ← ${from.length} page(s), e.g. ${from[0]}`)
}

if (values.out) {
  await mkdir(dirname(values.out), { recursive: true })
  await writeFile(
    values.out,
    JSON.stringify(
      {
        origin,
        measuredAt: new Date().toISOString(),
        pages: pages.length,
        targets: links.size,
        // `pages` is how many pages carry the link; `from` names five.
        broken: broken.map(link => ({
          ...link,
          pages: link.from.length,
          from: link.from.slice(0, 5),
        })),
        missingFragments: missingFragments.map(link => ({
          ...link,
          pages: link.from.length,
          from: link.from.slice(0, 5),
        })),
      },
      null,
      2,
    ),
  )
}
