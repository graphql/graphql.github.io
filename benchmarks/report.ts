/**
 * Prints the Markdown tables in `notes/AstroMigration.md` from the files in
 * `benchmarks/results/`, so the write-up never drifts from the measurements.
 *
 *   tsx benchmarks/report.ts [build|weight|lighthouse|dev]
 */
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

const dir = join(import.meta.dirname, "results")
const read = (file: string) =>
  existsSync(join(dir, file))
    ? JSON.parse(readFileSync(join(dir, file), "utf8"))
    : undefined
const only = process.argv[2]

const median = (numbers: number[]) => {
  const sorted = [...numbers].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}
const mean = (numbers: number[]) =>
  numbers.reduce((sum, value) => sum + value, 0) / numbers.length
const kB = (bytes: number) => Math.round(bytes / 1024).toLocaleString("en")
const change = (before: number, after: number) => {
  if (!before) return "—"
  const percent = Math.round(((after - before) / before) * 100)
  return `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${Math.abs(percent)}%`
}
const table = (head: string[], rows: (string | number)[][]) =>
  [head, head.map(() => "---"), ...rows]
    .map(row => `| ${row.join(" | ")} |`)
    .join("\n")

if ((!only || only === "build") && existsSync(join(dir, "build-time.tsv"))) {
  const runs = readFileSync(join(dir, "build-time.tsv"), "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map(line => line.split("\t"))
  const column = (label: string, index: number) =>
    runs.filter(run => run[0] === label).map(run => Number(run[index]))
  const row = (name: string, index: number, unit: string, digits = 0) => {
    const next = median(column("next", index))
    const astro = median(column("astro", index))
    return [
      name,
      `${next.toFixed(digits)} ${unit}`,
      `${astro.toFixed(digits)} ${unit}`,
      change(next, astro),
    ]
  }
  console.log(
    `### Build (median of ${column("next", 2).length} cold builds)\n\n` +
      table(
        ["", "Next.js 14 + Nextra 3", "Astro 7", "Change"],
        [
          row("Wall clock", 2, "s", 1),
          row("CPU time", 3, "s"),
          row("Peak memory", 4, "MB"),
        ],
      ) +
      "\n",
  )
}

const weightNext = read("page-weight-next.json")
const weightAstro = read("page-weight-astro.json")
if ((!only || only === "weight") && weightNext && weightAstro) {
  const rows = weightNext.results.flatMap((next: any) => {
    const astro = weightAstro.results.find(
      (result: any) => result.route === next.route,
    )
    return astro ? [{ route: next.route, next, astro }] : []
  })
  const cell = (
    entry: any,
    phase: "initial" | "full",
    type: string,
    side: "next" | "astro",
  ) => entry[side][phase][type]?.brotli ?? 0
  const pair = (entry: any, phase: "initial" | "full", type: string) =>
    `${kB(cell(entry, phase, type, "next"))} → ${kB(cell(entry, phase, type, "astro"))}`
  const average = (phase: "initial" | "full", type: string) => {
    const next = mean(
      rows.map((entry: any) => cell(entry, phase, type, "next")),
    )
    const astro = mean(
      rows.map((entry: any) => cell(entry, phase, type, "astro")),
    )
    return `**${kB(next)} → ${kB(astro)}** (${change(next, astro)})`
  }
  console.log(
    `### Page weight (kB, Brotli, Next.js → Astro)\n\n` +
      table(
        [
          "Page",
          "JavaScript on load",
          "JavaScript after scrolling",
          "HTML",
          "Everything after scrolling",
        ],
        [
          ...rows.map((entry: any) => [
            `\`${entry.route}\``,
            pair(entry, "initial", "script"),
            pair(entry, "full", "script"),
            pair(entry, "initial", "document"),
            pair(entry, "full", "total"),
          ]),
          [
            `**Average of ${rows.length}**`,
            average("initial", "script"),
            average("full", "script"),
            average("initial", "document"),
            average("full", "total"),
          ],
        ],
      ) +
      "\n",
  )
}

const lighthouseNext = read("lighthouse-next.json")
const lighthouseAstro = read("lighthouse-astro.json")
if ((!only || only === "lighthouse") && lighthouseNext && lighthouseAstro) {
  const seconds = (ms: number) => (ms / 1000).toFixed(2)
  console.log(
    `### Lighthouse, mobile (median of ${lighthouseNext.runs} and ${lighthouseAstro.runs} runs, Next.js → Astro)\n\n` +
      table(
        [
          "Page",
          "Performance score",
          "First contentful paint (s)",
          "Largest contentful paint (s)",
          "Total blocking time (ms)",
          "Speed index (s)",
          "Time to interactive (s)",
        ],
        lighthouseNext.results.flatMap((next: any) => {
          const astro = lighthouseAstro.results.find(
            (result: any) => result.route === next.route,
          )
          if (!astro) return []
          const a = next.median
          const b = astro.median
          return [
            [
              `\`${next.route}\``,
              `${a.performance} → ${b.performance}`,
              `${seconds(a.fcp)} → ${seconds(b.fcp)}`,
              `${seconds(a.lcp)} → ${seconds(b.lcp)}`,
              `${Math.round(a.tbt)} → ${Math.round(b.tbt)}`,
              `${seconds(a.speedIndex)} → ${seconds(b.speedIndex)}`,
              `${seconds(a.tti)} → ${seconds(b.tti)}`,
            ],
          ]
        }),
      ) +
      "\n",
  )
}

const devNext = read("dev-next.json")
const devAstro = read("dev-astro.json")
if ((!only || only === "dev") && devNext && devAstro) {
  const seconds = (ms: number) => `${(ms / 1000).toFixed(2)} s`
  const over = (data: any, pick: (run: any) => number) =>
    seconds(median(data.runs.map(pick)))
  console.log(
    `### Dev server, from cold caches (median of ${devNext.runs.length} starts)\n\n` +
      table(
        ["", "Next.js 14 + Nextra 3", "Astro 7"],
        [
          [
            "Server answers",
            over(devNext, run => run.ready),
            over(devAstro, run => run.ready),
          ],
          ...Object.keys(devNext.runs[0].pages).flatMap(route => [
            [
              `First request for \`${route}\``,
              over(devNext, run => run.pages[route].first),
              over(devAstro, run => run.pages[route].first),
            ],
            [
              `Second request for \`${route}\``,
              over(devNext, run => run.pages[route].second),
              over(devAstro, run => run.pages[route].second),
            ],
          ]),
        ],
      ) +
      "\n",
  )
}
