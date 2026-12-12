/**
 * Lighthouse lab runs for a list of routes on one origin.
 *
 *   tsx benchmarks/lighthouse.ts --origin http://127.0.0.1:3201 --label next \
 *     --routes benchmarks/routes.txt --runs 5 --out benchmarks/results/lighthouse-next.json
 *
 * Default Lighthouse mobile settings (simulated slow 4G, 4× CPU slowdown).
 * Each route is run `--runs` times and the median of every metric is kept,
 * together with all individual values.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import { parseArgs } from "node:util"

import * as chromeLauncher from "chrome-launcher"
import lighthouse from "lighthouse"
import { chromium } from "playwright"

const { values } = parseArgs({
  options: {
    origin: { type: "string" },
    label: { type: "string" },
    routes: { type: "string" },
    runs: { type: "string", default: "5" },
    out: { type: "string" },
    preset: { type: "string", default: "mobile" },
  },
})
if (!values.origin || !values.routes || !values.out) {
  throw new Error("usage: --origin <url> --routes <file> --out <file.json>")
}

const routes = (await readFile(values.routes, "utf8"))
  .split("\n")
  .map(line => line.trim())
  .filter(line => line && !line.startsWith("#"))
const runs = Number(values.runs)

const METRICS = {
  performance: (lhr: any) => Math.round(lhr.categories.performance.score * 100),
  fcp: (lhr: any) => lhr.audits["first-contentful-paint"].numericValue,
  lcp: (lhr: any) => lhr.audits["largest-contentful-paint"].numericValue,
  tbt: (lhr: any) => lhr.audits["total-blocking-time"].numericValue,
  cls: (lhr: any) => lhr.audits["cumulative-layout-shift"].numericValue,
  speedIndex: (lhr: any) => lhr.audits["speed-index"].numericValue,
  tti: (lhr: any) => lhr.audits["interactive"].numericValue,
  jsBootup: (lhr: any) => lhr.audits["bootup-time"].numericValue,
  mainThread: (lhr: any) =>
    lhr.audits["mainthread-work-breakdown"].numericValue,
  transferBytes: (lhr: any) => lhr.audits["total-byte-weight"].numericValue,
  requests: (lhr: any) =>
    lhr.audits["network-requests"].details?.items?.length ?? 0,
  domSize: (lhr: any) => lhr.audits["dom-size"]?.numericValue ?? 0,
} as const

const median = (numbers: number[]) => {
  const sorted = [...numbers].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

const chrome = await chromeLauncher.launch({
  chromePath: chromium.executablePath(),
  chromeFlags: ["--headless=new", "--no-first-run", "--disable-gpu"],
})

const results = []
for (const route of routes) {
  const samples: Record<string, number[]> = Object.fromEntries(
    Object.keys(METRICS).map(key => [key, []]),
  )
  for (let run = 0; run < runs; run++) {
    const result = await lighthouse(new URL(route, values.origin).href, {
      port: chrome.port,
      output: "json",
      logLevel: "error",
      onlyCategories: ["performance"],
      ...(values.preset === "desktop" && {
        formFactor: "desktop",
        screenEmulation: {
          mobile: false,
          width: 1350,
          height: 940,
          deviceScaleFactor: 1,
          disabled: false,
        },
        throttling: {
          rttMs: 40,
          throughputKbps: 10240,
          cpuSlowdownMultiplier: 1,
          requestLatencyMs: 0,
          downloadThroughputKbps: 0,
          uploadThroughputKbps: 0,
        },
      }),
    })
    if (!result) throw new Error(`Lighthouse returned nothing for ${route}`)
    for (const [key, read] of Object.entries(METRICS)) {
      samples[key].push(read(result.lhr))
    }
  }
  const medians = Object.fromEntries(
    Object.entries(samples).map(([key, numbers]) => [key, median(numbers)]),
  )
  results.push({ route, median: medians, samples })
  console.log(
    `${route.padEnd(44)} perf ${String(medians.performance).padStart(3)}  FCP ${(medians.fcp / 1000).toFixed(2)}s  LCP ${(medians.lcp / 1000).toFixed(2)}s  TBT ${Math.round(medians.tbt).toString().padStart(5)}ms  CLS ${medians.cls.toFixed(3)}  SI ${(medians.speedIndex / 1000).toFixed(2)}s  JS ${Math.round(medians.jsBootup)}ms  ${(medians.transferBytes / 1024).toFixed(0)} kB`,
  )
}

await chrome.kill()
await mkdir(dirname(values.out), { recursive: true })
await writeFile(
  values.out,
  JSON.stringify(
    {
      label: values.label,
      origin: values.origin,
      preset: values.preset,
      runs,
      measuredAt: new Date().toISOString(),
      results,
    },
    null,
    2,
  ),
)
