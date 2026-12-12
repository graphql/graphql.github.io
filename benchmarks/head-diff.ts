/**
 * Compares what two builds say about every page: status, `<title>`, the ids
 * of its headings (what `#fragment` links point at), and the meta tags search
 * engines and link previews read.
 *
 *   tsx benchmarks/head-diff.ts --a http://localhost:3200 --b http://127.0.0.1:4321 \
 *     --sitemap http://127.0.0.1:4321/sitemap-index.xml --out benchmarks/results/head-diff.json
 *
 * Paths come from a sitemap, or from `--routes <file>`.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import { parseArgs } from "node:util"

const { values } = parseArgs({
  options: {
    a: { type: "string" },
    b: { type: "string" },
    sitemap: { type: "string" },
    routes: { type: "string" },
    out: { type: "string" },
    concurrency: { type: "string", default: "8" },
  },
})
if (!values.a || !values.b || !(values.sitemap || values.routes)) {
  throw new Error("usage: --a <origin> --b <origin> --sitemap <url>")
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

const paths = values.routes
  ? (await readFile(values.routes, "utf8"))
      .split("\n")
      .map(line => line.trim())
      .filter(line => line && !line.startsWith("#"))
  : await sitemapPaths(values.sitemap!)

const decode = (text: string) =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")

const META = [
  "description",
  "og:title",
  "og:description",
  "og:image",
  "og:type",
  "og:url",
  "twitter:card",
  "twitter:title",
  "twitter:image",
  "robots",
]

async function read(origin: string, path: string) {
  const response = await fetch(origin + path)
  const html = await response.text()
  const head = html.slice(0, html.indexOf("</head>") + 1 || undefined)
  const fields: Record<string, string> = {
    status: String(response.status),
    // Where the path ends up after redirects, without a trailing slash: the
    // two builds may disagree on the slash and still serve the same page.
    resolved: new URL(response.url).pathname.replace(/\/$/, ""),
    title: decode(head.match(/<title[^>]*>([^<]*)<\/title>/)?.[1] ?? ""),
    canonical:
      head
        .match(/<link[^>]+rel="canonical"[^>]*>/)?.[0]
        .match(/href="([^"]*)"/)?.[1] ?? "",
    h1: decode(
      (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    ),
    // What `#fragment` links can point at.
    anchors: [...html.matchAll(/<h[1-6]\b[^>]*?\bid="([^"]+)"/g)]
      .map(match => decode(match[1]))
      .sort()
      .join(" "),
  }
  for (const name of META) {
    const tag = [...head.matchAll(/<meta\b(?:[^>"]|"[^"]*")*>/g)].find(match =>
      new RegExp(`(?:name|property)="${name}"`).test(match[0]),
    )?.[0]
    let content = decode(tag?.match(/content="([^"]*)"/)?.[1] ?? "")
    // Image URLs carry each build's own origin, cache-busting hash and
    // naming for generated images (`opengraph-image?hash` against
    // `opengraph-image.png`).
    if (name.endsWith("image")) {
      content = content
        .replace(/^https?:\/\/[^/]+/, "")
        .replace(/\?.*$/, "")
        .replace(/^\/_next\/static\/media\//, "/")
        .replace(/^\/_astro\//, "/")
        .replace(/\.[\w-]{8}(\.\w+)$/, "$1")
        .replace(/\/(opengraph|twitter)-image(\.png)?$/, "/$1-image")
    }
    if (name === "og:url") content = content.replace(/\/$/, "")
    fields[name] = content
  }
  return fields
}

const differences: {
  path: string
  field: string
  a: string
  b: string
}[] = []
let done = 0
const queue = [...paths]
await Promise.all(
  Array.from({ length: Number(values.concurrency) }, async () => {
    for (let path = queue.shift(); path; path = queue.shift()) {
      const [a, b] = await Promise.all([
        read(values.a!, path),
        read(values.b!, path),
      ])
      for (const field of Object.keys(a)) {
        // An anchor only matters if `a` has it and `b` does not: links to it
        // would break. Extra ones in `b` are fine.
        if (field === "anchors") {
          const kept = new Set(b.anchors.split(" "))
          if (a.anchors.split(" ").every(id => !id || kept.has(id))) continue
        }
        if (a[field] !== b[field]) {
          differences.push({ path, field, a: a[field], b: b[field] })
        }
      }
      if (++done % 200 === 0) console.error(`${done}/${paths.length}`)
    }
  }),
)

const byField: Record<string, number> = {}
for (const difference of differences) {
  byField[difference.field] = (byField[difference.field] ?? 0) + 1
}
const pagesWithDifferences = new Set(differences.map(d => d.path)).size
console.log(
  `${paths.length} pages compared; ${paths.length - pagesWithDifferences} identical in every field checked`,
)
for (const [field, count] of Object.entries(byField).sort(
  (x, y) => y[1] - x[1],
)) {
  const sample = differences.find(difference => difference.field === field)!
  console.log(
    `  ${field}: ${count} pages differ, e.g. ${sample.path}\n      a: ${sample.a.slice(0, 110)}\n      b: ${sample.b.slice(0, 110)}`,
  )
}

if (values.out) {
  await mkdir(dirname(values.out), { recursive: true })
  await writeFile(
    values.out,
    JSON.stringify(
      {
        a: values.a,
        b: values.b,
        measuredAt: new Date().toISOString(),
        pages: paths.length,
        identical: paths.length - pagesWithDifferences,
        fields: [
          "status",
          "resolved",
          "title",
          "canonical",
          "h1",
          "anchors",
          ...META,
        ],
        byField,
        // Up to ten examples per field; the counts above are complete.
        examples: Object.fromEntries(
          Object.keys(byField).map(field => [
            field,
            differences
              .filter(difference => difference.field === field)
              .slice(0, 10),
          ]),
        ),
      },
      null,
      2,
    ),
  )
}
