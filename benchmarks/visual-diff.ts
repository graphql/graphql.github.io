/**
 * Side-by-side visual comparison of two running builds of the site.
 *
 *   tsx benchmarks/visual-diff.ts --a http://localhost:3100 --b http://localhost:4321 \
 *     --routes benchmarks/routes.txt --out benchmarks/.out/visual
 *
 * For every route × viewport × colour scheme it takes a full-page screenshot of
 * both origins, diffs them with pixelmatch and writes `a.png`, `b.png`,
 * `diff.png` plus a `report.json` with the share of differing pixels.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { parseArgs } from "node:util"

import { chromium, type Browser, type Page } from "playwright"
import pixelmatch from "pixelmatch"
import { PNG } from "pngjs"

const { values } = parseArgs({
  options: {
    a: { type: "string" },
    b: { type: "string" },
    routes: { type: "string" },
    out: { type: "string", default: "benchmarks/.out/visual" },
    viewports: { type: "string", default: "desktop,mobile" },
    schemes: { type: "string", default: "light,dark" },
    threshold: { type: "string", default: "0.1" },
    concurrency: { type: "string", default: "4" },
  },
})

if (!values.a || !values.b || !values.routes) {
  throw new Error("usage: --a <origin> --b <origin> --routes <file>")
}

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 820, height: 1180 },
  mobile: { width: 390, height: 844 },
} as const

const routes = (await readFile(values.routes, "utf8"))
  .split("\n")
  .map(line => line.trim())
  .filter(line => line && !line.startsWith("#"))

const viewports = values.viewports!.split(",") as (keyof typeof VIEWPORTS)[]
const schemes = values.schemes!.split(",") as ("light" | "dark")[]

interface Result {
  route: string
  viewport: string
  scheme: string
  width: number
  heightA: number
  heightB: number
  diffPixels: number
  diffRatio: number
  dir: string
  error?: string
}

// Runs in the page. Kept as a string: tsx/esbuild decorates named functions
// with a `__name` helper that does not exist in the browser.
const SETTLE_IN_PAGE = /* js */ `(async () => {
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  await Promise.race([document.fonts.ready, sleep(5000)])
  // Walk the page once so lazy images and viewport-gated islands load. The
  // height is re-read every step (pages grow as islands mount) and the walk is
  // capped so an ever-growing page cannot hang the run.
  const step = window.innerHeight
  for (let y = 0, steps = 0; y < document.documentElement.scrollHeight && steps < 80; y += step, steps++) {
    window.scrollTo(0, y)
    await sleep(150)
  }
  window.scrollTo(0, 0)
  // Lazy images that never enter the viewport never fire "load".
  await Promise.race([
    Promise.all(
      [...document.images]
        .filter(image => !image.complete)
        .map(image => new Promise(resolve => {
          image.addEventListener("load", resolve, { once: true })
          image.addEventListener("error", resolve, { once: true })
        })),
    ),
    sleep(4000),
  ])
})()`

async function settle(page: Page) {
  await page.evaluate(SETTLE_IN_PAGE)
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(250)
}

async function shoot(
  browser: Browser,
  origin: string,
  route: string,
  viewport: keyof typeof VIEWPORTS,
  scheme: "light" | "dark",
) {
  const context = await browser.newContext({
    viewport: VIEWPORTS[viewport],
    colorScheme: scheme,
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
  })
  // Both stacks key the theme on the same storage entry.
  await context.addInitScript(
    `try { localStorage.setItem("theme", ${JSON.stringify(scheme)}) } catch {}`,
  )
  const page = await context.newPage()
  try {
    await page.goto(new URL(route, origin).href, { waitUntil: "load" })
    await settle(page)
    return await page.screenshot({
      fullPage: true,
      animations: "disabled",
      caret: "hide",
    })
  } finally {
    await context.close()
  }
}

function pad(image: PNG, width: number, height: number) {
  if (image.width === width && image.height === height) return image
  const out = new PNG({ width, height })
  out.data.fill(255)
  PNG.bitblt(image, out, 0, 0, Math.min(image.width, width), image.height, 0, 0)
  return out
}

const browser = await chromium.launch()
const jobs = routes.flatMap(route =>
  viewports.flatMap(viewport =>
    schemes.map(scheme => ({ route, viewport, scheme })),
  ),
)
const results: Result[] = []
let cursor = 0

async function worker() {
  while (cursor < jobs.length) {
    const { route, viewport, scheme } = jobs[cursor++]
    const slug = route.replace(/^\/|\/$/g, "").replace(/\//g, "__") || "index"
    const dir = join(values.out!, `${slug}--${viewport}--${scheme}`)
    await mkdir(dir, { recursive: true })
    try {
      const [bufferA, bufferB] = await Promise.all([
        shoot(browser, values.a!, route, viewport, scheme),
        shoot(browser, values.b!, route, viewport, scheme),
      ])
      const a = PNG.sync.read(bufferA)
      const b = PNG.sync.read(bufferB)
      const width = Math.max(a.width, b.width)
      const height = Math.max(a.height, b.height)
      const diff = new PNG({ width, height })
      const diffPixels = pixelmatch(
        pad(a, width, height).data,
        pad(b, width, height).data,
        diff.data,
        width,
        height,
        { threshold: Number(values.threshold) },
      )
      await Promise.all([
        writeFile(join(dir, "a.png"), bufferA),
        writeFile(join(dir, "b.png"), bufferB),
        writeFile(join(dir, "diff.png"), PNG.sync.write(diff)),
      ])
      results.push({
        route,
        viewport,
        scheme,
        width,
        heightA: a.height,
        heightB: b.height,
        diffPixels,
        diffRatio: diffPixels / (width * height),
        dir,
      })
    } catch (error) {
      results.push({
        route,
        viewport,
        scheme,
        width: 0,
        heightA: 0,
        heightB: 0,
        diffPixels: -1,
        diffRatio: 1,
        dir,
        error: String(error),
      })
    }
    const last = results.at(-1)!
    console.log(
      `${(last.diffRatio * 100).toFixed(3).padStart(8)}%  ${String(last.heightA).padStart(6)} → ${String(last.heightB).padEnd(6)} ${viewport.padEnd(7)} ${scheme.padEnd(5)} ${route}${last.error ? `  ERROR ${last.error}` : ""}`,
    )
  }
}

await Promise.all(
  Array.from({ length: Number(values.concurrency) }, () => worker()),
)
await browser.close()

results.sort((x, y) => y.diffRatio - x.diffRatio)
await writeFile(
  join(values.out!, "report.json"),
  JSON.stringify(results, null, 2),
)
const identical = results.filter(result => result.diffPixels === 0).length
console.log(
  `\n${identical}/${results.length} screenshots pixel-identical; worst: ${(results[0].diffRatio * 100).toFixed(3)}% (${results[0].route}, ${results[0].viewport}, ${results[0].scheme})`,
)
