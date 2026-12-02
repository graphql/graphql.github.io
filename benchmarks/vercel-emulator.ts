/**
 * Serves a `.vercel/output` folder the way Vercel routes requests, as far as
 * that can be reproduced without Vercel, so that redirects, rewrites and
 * headers can be checked before a deployment exists.
 *
 *   VERCEL=1 pnpm exec astro build
 *   tsx benchmarks/vercel-emulator.ts --output .vercel/output --port 4330
 *
 * The routing table is the adapter's `config.json` merged with `vercel.json`
 * by Vercel's own `@vercel/routing-utils` (`getTransformedRoutes`,
 * `mergeRoutes`). Requests are then matched as the Build Output API describes:
 * routes before `handle: filesystem` in order, then the file system, then the
 * routes after it.
 *
 * What it does not do:
 * - run functions: a request that reaches one is passed to `--functions`, an
 *   origin serving the same code (the Node build: `pnpm build && pnpm start`),
 *   or answers 200 with an `x-emulated-function` header when none is given;
 * - anything Vercel does outside the routing table (compression, caching,
 *   image optimisation, firewall).
 *
 * A rewrite to another origin is fetched from that origin, as Vercel would.
 *
 * Assumptions, to be confirmed on a real deployment:
 * - `dir/index.html` answers both `/dir/` and `/dir` (`--no-directory-index`
 *   turns the second off);
 * - a redirect keeps the query string of the request;
 * - `src` is matched without regard to case unless `caseSensitive` is set.
 */
import { readFileSync, readdirSync } from "node:fs"
import { createServer } from "node:http"
import { extname, join } from "node:path"
import { parseArgs } from "node:util"

import { getTransformedRoutes, mergeRoutes } from "@vercel/routing-utils"

const { values } = parseArgs({
  options: {
    output: { type: "string", default: ".vercel/output" },
    "vercel-json": { type: "string", default: "vercel.json" },
    port: { type: "string", default: "4330" },
    functions: { type: "string" },
    "no-directory-index": { type: "boolean", default: false },
    print: { type: "boolean", default: false },
  },
})

interface Route {
  src?: string
  dest?: string
  headers?: Record<string, string>
  methods?: string[]
  status?: number
  continue?: boolean
  check?: boolean
  caseSensitive?: boolean
  handle?: string
  has?: unknown
  missing?: unknown
}

const config = JSON.parse(
  readFileSync(join(values.output, "config.json"), "utf8"),
) as { routes: Route[] }
const user = getTransformedRoutes(
  JSON.parse(readFileSync(values["vercel-json"], "utf8")),
)
if (user.error) throw new Error(JSON.stringify(user.error))

const routes = mergeRoutes({
  userRoutes: user.routes,
  builds: [
    {
      use: "@astrojs/vercel",
      entrypoint: "config.json",
      routes: config.routes,
    },
  ],
} as never) as Route[]

if (values.print) {
  for (const route of routes) console.log(JSON.stringify(route))
  process.exit()
}

/** Routes grouped by the `handle` they follow; `""` is everything before the first. */
const phases = new Map<string, Route[]>([["", []]])
let phase = ""
for (const route of routes) {
  if (route.handle) phases.set((phase = route.handle), [])
  else phases.get(phase)!.push(route)
  if (route.has || route.missing) {
    console.warn("has/missing is not emulated:", JSON.stringify(route))
  }
}

const staticDir = join(values.output, "static")
// Exact names, so that a case-insensitive disk does not answer for `/LEARN/`.
const files = new Set(
  readdirSync(staticDir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry =>
      join(entry.parentPath, entry.name)
        .slice(staticDir.length)
        .replaceAll("\\", "/"),
    ),
)
const functions = new Set(
  readdirSync(join(values.output, "functions"), {
    recursive: true,
    withFileTypes: true,
  })
    .filter(entry => entry.name.endsWith(".func"))
    .map(entry =>
      join(entry.parentPath, entry.name)
        .slice(join(values.output, "functions").length)
        .replaceAll("\\", "/")
        .replace(/\.func$/, ""),
    ),
)

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".json": "application/json",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/vnd.microsoft.icon",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".pdf": "application/pdf",
  ".zip": "application/zip",
  ".vtt": "text/vtt",
}

function onDisk(pathname: string) {
  let path: string
  try {
    path = decodeURIComponent(pathname)
  } catch {
    return
  }
  if (!path.startsWith("/")) path = "/" + path
  if (functions.has(path)) return { function: path }
  if (path.endsWith("/")) {
    return files.has(path + "index.html")
      ? { file: path + "index.html" }
      : undefined
  }
  if (files.has(path)) return { file: path }
  if (!values["no-directory-index"] && files.has(path + "/index.html")) {
    return { file: path + "/index.html" }
  }
}

const fill = (template: string, match: RegExpMatchArray) =>
  template.replace(/\$(\d+|[a-zA-Z]\w*)/g, (whole, name) =>
    /^\d+$/.test(name)
      ? (match[Number(name)] ?? "")
      : (match.groups?.[name] ?? whole),
  )

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://emulator")
  const headers: Record<string, string> = {}
  let path = url.pathname
  let status: number | undefined

  /** Answers with what another server says: an external rewrite, or a function. */
  const relay = async (target: string, marker: Record<string, string>) => {
    const chunks: Buffer[] = []
    for await (const chunk of request) chunks.push(chunk as Buffer)
    const upstream = await fetch(target, {
      method: request.method,
      redirect: "manual",
      headers: {
        accept: request.headers.accept ?? "*/*",
        ...(request.headers["content-type"] && {
          "content-type": request.headers["content-type"],
        }),
      },
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    })
    const location = upstream.headers.get("location")
    finish(
      upstream.status,
      {
        ...marker,
        "content-type": upstream.headers.get("content-type") ?? "",
        ...(location && { location }),
      },
      Buffer.from(await upstream.arrayBuffer()),
    )
  }

  const finish = (
    code: number,
    extra: Record<string, string> = {},
    body?: Buffer,
  ) => {
    response.writeHead(code, { ...headers, ...extra })
    response.end(request.method === "HEAD" ? undefined : body)
  }
  const serve = (found: NonNullable<ReturnType<typeof onDisk>>) => {
    if ("function" in found) {
      const marker = { "x-emulated-function": found.function! }
      return values.functions
        ? relay(values.functions + url.pathname + url.search, marker)
        : finish(status ?? 200, marker)
    }
    finish(
      status ?? 200,
      {
        "content-type":
          TYPES[extname(found.file).toLowerCase()] ??
          "application/octet-stream",
      },
      readFileSync(join(staticDir, found.file)),
    )
  }

  for (const [name, list] of phases) {
    if (name === "filesystem") {
      const found = onDisk(path)
      if (found) return serve(found)
    }
    for (const route of list) {
      if (route.methods && !route.methods.includes(request.method ?? "GET"))
        continue
      const match = path.match(
        new RegExp(route.src!, route.caseSensitive ? "" : "i"),
      )
      if (!match) continue

      for (const [key, value] of Object.entries(route.headers ?? {})) {
        if (key.toLowerCase() !== "location")
          headers[key.toLowerCase()] = fill(value, match)
      }
      const location = route.headers?.Location ?? route.headers?.location
      if (
        route.status &&
        route.status >= 300 &&
        route.status < 400 &&
        location
      ) {
        const target = fill(location, match)
        return finish(route.status, {
          location:
            url.search && !target.includes("?")
              ? target.replace(/(#.*)?$/, url.search + "$1")
              : target,
        })
      }
      if (route.status) status = route.status
      if (route.dest) {
        const dest = fill(route.dest, match)
        if (/^https?:\/\//.test(dest)) {
          return relay(dest + url.search, { "x-emulated-proxy": dest })
        }
        const found = onDisk(dest)
        if (found) return serve(found)
        if (route.check) {
          // The destination does not exist: the route did not apply.
          status = undefined
          continue
        }
        path = dest.startsWith("/") ? dest : "/" + dest
      }
      if (!route.continue) break
    }
  }
  finish(404, { "content-type": "text/plain" }, Buffer.from("Not found"))
}).listen(Number(values.port), "127.0.0.1", () => {
  console.log(
    `${routes.length} routes, ${files.size} files, ${functions.size} functions → http://127.0.0.1:${values.port}`,
  )
})
