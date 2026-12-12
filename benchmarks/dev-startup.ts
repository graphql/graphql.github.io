/**
 * How long a dev server takes to become useful.
 *
 *   tsx benchmarks/dev-startup.ts --cwd . --label astro --port 4399 \
 *     --routes "/,/learn/queries/,/conf/2026/" --runs 3 --out benchmarks/results/dev-astro.json \
 *     -- pnpm exec astro dev --port 4399
 *
 * For each run: caches are removed, the dev server is started, and the time
 * to the first successful response of each route is recorded (the first
 * request to a route includes compiling it), followed by a second request to
 * the same route (warm).
 */
import { spawn, spawnSync } from "node:child_process"
import { mkdir, rm, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { parseArgs } from "node:util"

const separator = process.argv.indexOf("--")
const command = process.argv.slice(separator + 1)
const { values } = parseArgs({
  args: process.argv.slice(2, separator),
  options: {
    cwd: { type: "string", default: "." },
    label: { type: "string" },
    port: { type: "string" },
    routes: { type: "string", default: "/" },
    runs: { type: "string", default: "3" },
    out: { type: "string" },
  },
})
if (!values.port || !values.out || !command.length) {
  throw new Error("usage: --port <n> --out <file.json> -- <dev command>")
}

const origin = `http://127.0.0.1:${values.port}`
const routes = values.routes!.split(",")
const CACHES = [
  ".next",
  ".astro",
  "node_modules/.astro",
  "node_modules/.vite",
  "node_modules/.cache",
]

async function timeRequest(url: string) {
  const start = performance.now()
  const response = await fetch(url)
  await response.arrayBuffer()
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return performance.now() - start
}

const runs = []
for (let run = 0; run < Number(values.runs); run++) {
  for (const cache of CACHES) {
    await rm(join(values.cwd!, cache), { recursive: true, force: true })
  }
  const started = performance.now()
  const child = spawn(command[0], command.slice(1), {
    cwd: values.cwd,
    stdio: "ignore",
    detached: true,
    env: {
      ...process.env,
      NEXT_TELEMETRY_DISABLED: "1",
      ASTRO_TELEMETRY_DISABLED: "1",
    },
  })
  try {
    // Ready = the server answers anything at all.
    let ready = 0
    for (;;) {
      try {
        await fetch(origin + "/__ready-probe__")
        ready = performance.now() - started
        break
      } catch {
        if (performance.now() - started > 180_000)
          throw new Error("dev server did not start")
        await new Promise(resolve => setTimeout(resolve, 50))
      }
    }
    const pages: Record<string, { first: number; second: number }> = {}
    for (const route of routes) {
      const first = await timeRequest(origin + route)
      const second = await timeRequest(origin + route)
      pages[route] = { first, second }
    }
    runs.push({ ready, pages })
    console.log(
      `${values.label} run ${run + 1}: ready ${(ready / 1000).toFixed(2)}s  ` +
        routes
          .map(
            route =>
              `${route} ${(pages[route].first / 1000).toFixed(2)}s/${Math.round(pages[route].second)}ms`,
          )
          .join("  "),
    )
  } finally {
    try {
      process.kill(-child.pid!, "SIGTERM")
    } catch {
      // already gone
    }
    // Some dev servers outlive the process that started them. The next run
    // must not meet the previous server, so wait for the port and, failing
    // that, stop whatever still holds it.
    for (let attempt = 0; attempt < 40; attempt++) {
      try {
        await fetch(origin, { signal: AbortSignal.timeout(500) })
      } catch (error) {
        if ((error as Error).name !== "TimeoutError") break
      }
      if (attempt === 8) {
        spawnSync("sh", [
          "-c",
          `lsof -ti tcp:${values.port} -sTCP:LISTEN | xargs kill`,
        ])
      }
      await new Promise(resolve => setTimeout(resolve, 250))
    }
  }
}

await mkdir(dirname(values.out), { recursive: true })
await writeFile(
  values.out,
  JSON.stringify(
    {
      label: values.label,
      command: command.join(" "),
      measuredAt: new Date().toISOString(),
      runs,
    },
    null,
    2,
  ),
)
