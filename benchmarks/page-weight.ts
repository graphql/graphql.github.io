/**
 * What a browser downloads to show a page, per resource type.
 *
 *   tsx benchmarks/page-weight.ts --origin http://localhost:3200 --label next \
 *     --routes benchmarks/routes.txt --out benchmarks/results/page-weight-next.json
 *
 * Each route is loaded in a fresh Chromium context with an empty cache, the
 * page is scrolled to the bottom (so lazily loaded code and images count) and
 * every response body is measured. Sizes are reported raw and as Brotli and
 * gzip of the body computed here, so two servers with different compression
 * settings compare like for like. "initial" is everything requested before
 * the page is scrolled.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import { parseArgs } from "node:util"
import { brotliCompressSync, constants, gzipSync } from "node:zlib"

import { chromium } from "playwright"

const { values } = parseArgs({
  options: {
    origin: { type: "string" },
    label: { type: "string" },
    routes: { type: "string" },
    out: { type: "string" },
    viewport: { type: "string", default: "390x844" },
  },
})
if (!values.origin || !values.routes || !values.out) {
  throw new Error("usage: --origin <url> --routes <file> --out <file.json>")
}

const [width, height] = values.viewport!.split("x").map(Number)
const routes = (await readFile(values.routes, "utf8"))
  .split("\n")
  .map(line => line.trim())
  .filter(line => line && !line.startsWith("#"))

const COMPRESSIBLE = /javascript|json|css|html|xml|svg|text\//

type Kind = "document" | "script" | "stylesheet" | "font" | "image" | "other"

interface Bucket {
  requests: number
  raw: number
  gzip: number
  brotli: number
}

const emptyBuckets = () =>
  Object.fromEntries(
    (
      [
        "document",
        "script",
        "stylesheet",
        "font",
        "image",
        "other",
        "total",
      ] as const
    ).map(kind => [kind, { requests: 0, raw: 0, gzip: 0, brotli: 0 }]),
  ) as Record<Kind | "total", Bucket>

function kindOf(resourceType: string): Kind {
  switch (resourceType) {
    case "document":
    case "script":
    case "stylesheet":
    case "font":
    case "image":
      return resourceType
    default:
      return "other"
  }
}

const browser = await chromium.launch()
const results = []

for (const route of routes) {
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: "reduce",
  })
  const page = await context.newPage()
  const initial = emptyBuckets()
  const full = emptyBuckets()
  let scrolled = false
  const pending: Promise<void>[] = []

  page.on("response", response => {
    const request = response.request()
    const url = request.url()
    if (!url.startsWith("http") || response.status() >= 300) return
    // Same-origin only: third-party requests (analytics, embeds) are the same
    // for both builds and depend on the network.
    if (new URL(url).origin !== new URL(values.origin!).origin) return
    const wasScrolled = scrolled
    pending.push(
      response
        .body()
        .then(body => {
          const type = response.headers()["content-type"] || ""
          const compressible = COMPRESSIBLE.test(type)
          const sizes = {
            raw: body.length,
            gzip: compressible
              ? gzipSync(body, { level: 6 }).length
              : body.length,
            brotli: compressible
              ? brotliCompressSync(body, {
                  params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
                }).length
              : body.length,
          }
          const kind = kindOf(request.resourceType())
          for (const buckets of wasScrolled ? [full] : [initial, full]) {
            for (const key of [kind, "total"] as const) {
              buckets[key].requests += 1
              buckets[key].raw += sizes.raw
              buckets[key].gzip += sizes.gzip
              buckets[key].brotli += sizes.brotli
            }
          }
        })
        .catch(() => {}),
    )
  })

  await page.goto(new URL(route, values.origin).href, { waitUntil: "load" })
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(1500)
  scrolled = true
  await page.evaluate(`(async () => {
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
    const step = window.innerHeight
    for (let y = 0, steps = 0; y < document.documentElement.scrollHeight && steps < 120; y += step, steps++) {
      window.scrollTo(0, y)
      await sleep(80)
    }
  })()`)
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(1000)
  await Promise.all(pending)

  const domNodes = await page.evaluate("document.querySelectorAll('*').length")
  results.push({ route, initial, full, domNodes })
  const kb = (n: number) => (n / 1024).toFixed(1).padStart(8)
  console.log(
    `${route.padEnd(44)} initial: js ${kb(initial.script.brotli)} kB  html ${kb(initial.document.brotli)} kB  css ${kb(initial.stylesheet.brotli)} kB  total ${kb(initial.total.brotli)} kB (${String(initial.total.requests).padStart(3)} req)   after scroll: js ${kb(full.script.brotli)} kB  total ${kb(full.total.brotli)} kB`,
  )
  await context.close()
}

await browser.close()
await mkdir(dirname(values.out), { recursive: true })
await writeFile(
  values.out,
  JSON.stringify(
    {
      label: values.label,
      origin: values.origin,
      viewport: values.viewport,
      measuredAt: new Date().toISOString(),
      note: "Sizes in bytes. brotli = quality 5, gzip = level 6, computed from the response body.",
      results,
    },
    null,
    2,
  ),
)
