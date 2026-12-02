/**
 * Asks two servers for every path the Next.js build answers — every page with
 * and without its trailing slash, generated images and feeds, every file in
 * `public/`, the endpoints, and the source of every redirect and rewrite in
 * `vercel.json` — and compares where each request ends up.
 *
 *   tsx benchmarks/route-diff.ts --next-build ../before \
 *     --a http://localhost:3200 --b http://127.0.0.1:4321 \
 *     --out benchmarks/results/route-diff.json
 *
 * `--next-build` is a checkout that has been built with `next build`: the
 * list of paths is read from its manifests, so nothing depends on a sitemap
 * being complete. `--only redirect,probe` limits the kinds that are requested
 * (useful against the live site), `--bodies` also compares a hash of every
 * non-HTML response.
 */
import { createHash } from "node:crypto"
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { parseArgs } from "node:util"

const { values } = parseArgs({
  options: {
    "next-build": { type: "string" },
    a: { type: "string" },
    b: { type: "string" },
    out: { type: "string" },
    only: { type: "string" },
    bodies: { type: "boolean", default: false },
    concurrency: { type: "string", default: "8" },
  },
})
if (!values["next-build"] || !values.a || !values.b) {
  throw new Error("usage: --next-build <dir> --a <origin> --b <origin>")
}
const dir = values["next-build"]

type Kind =
  | "page"
  | "page without trailing slash"
  | "generated file"
  | "public file"
  | "endpoint"
  | "redirect"
  | "rewrite"
  | "probe"

const json = async (file: string) =>
  JSON.parse(await readFile(join(dir, file), "utf8"))

// #region What the Next.js build serves

const prerender = (await json(".next/prerender-manifest.json")) as {
  routes: Record<string, { dataRoute: string | null }>
}
const pagesManifest = (await json(
  ".next/server/pages-manifest.json",
)) as Record<string, string>
const appRoutes = Object.values(
  (await json(".next/app-path-routes-manifest.json")) as Record<string, string>,
)

const pages = new Set<string>()
const generated = new Set<string>()
for (const [route, file] of Object.entries(pagesManifest)) {
  if (file.endsWith(".html") && !/\/(_|\[)/.test(route)) pages.add(route)
}
for (const [route, { dataRoute }] of Object.entries(prerender.routes)) {
  // Nextra's `_meta` files are listed as pages; they are not.
  if (/\/_meta$/.test(route)) continue
  // A route handler that was prerendered (an image, a feed) has no data route.
  if (dataRoute) pages.add(route)
  else generated.add(route)
}
pages.delete("/404")
pages.delete("/500")

/** Rendered per request, so they need a query string to say anything. */
const ENDPOINT_SAMPLES: Record<string, string[]> = {
  "/og": ["", "?path=%2Flearn%2Fschema%2F&title=Schemas%20and%20Types"],
  "/api/contributors": [
    "",
    "?project=graphql-js",
    "?project=graphql-js&first=3",
    "?project=no-such-project",
  ],
  "/social/meetup-banner": ["", "?type=cfp"],
}
const endpoints = appRoutes
  .filter(
    route =>
      !route.includes("[") &&
      !(route in prerender.routes) &&
      route !== "/_not-found",
  )
  .flatMap(route =>
    (ENDPOINT_SAMPLES[route] ?? [""]).flatMap(query => [
      route + "/" + query,
      route + query,
    ]),
  )

const publicFiles = (
  await readdir(join(dir, "public"), { recursive: true, withFileTypes: true })
)
  .filter(entry => entry.isFile() && entry.name !== ".DS_Store")
  .map(entry =>
    join(entry.parentPath, entry.name)
      .slice(join(dir, "public").length)
      .replaceAll("\\", "/"),
  )

// #endregion

// #region Redirects and rewrites from vercel.json

interface Rule {
  source: string
  destination: string
  internal?: boolean
}
// What Next.js compiled from `next.config.js`, which reads `vercel.json`: the
// rules that are in effect, including the rewrites that only the config has.
const manifest = (await json(".next/routes-manifest.json")) as {
  redirects: Rule[]
  rewrites:
    | Rule[]
    | { beforeFiles: Rule[]; afterFiles: Rule[]; fallback: Rule[] }
}
const vercel = {
  redirects: [
    ...manifest.redirects.filter(rule => !rule.internal),
    // Left out of `next.config.js` (`statusCode: 200`), still given to Vercel.
    ...((await json("vercel.json")) as { redirects: Rule[] }).redirects.filter(
      rule => "statusCode" in rule && rule.statusCode === 200,
    ),
  ],
  rewrites: (Array.isArray(manifest.rewrites)
    ? manifest.rewrites
    : Object.values(manifest.rewrites).flat()
  ).filter(rule => !rule.source.endsWith("/_meta")),
}

const PARAM = /\/:(\w+)([*+])?/g

/** `/a/(x|y)` → `/a/x`, `/a/y` */
function alternatives(source: string): string[] {
  const match = source.match(/\(([^()]+)\)/)
  if (!match) return [source]
  return match[1]
    .split("|")
    .flatMap(option => alternatives(source.replace(match[0], option)))
}

/**
 * Concrete paths for a rule with parameters: values that real pages use (read
 * off the pages its destination points at), one that no page uses, and — for
 * `:path*` — none at all.
 */
function concrete({
  source,
  destination,
}: {
  source: string
  destination: string
}) {
  const params = [...source.matchAll(PARAM)]
  if (!params.length) return alternatives(source)

  const found = new Set<string>(["route-diff-probe"])
  if (destination.startsWith("/")) {
    const pattern = new RegExp(
      "^" +
        destination
          .replace(/[#?].*$/, "")
          .replace(/\/$/, "")
          .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
          .replace(/\/:\w+(\\\+|\*)?/g, (_, modifier) =>
            modifier ? "/(.+)" : "/([^/]+)",
          ) +
        "$",
    )
    for (const page of pages) {
      const value = page.match(pattern)?.[1]
      if (value && found.size < 4) found.add(value)
    }
  } else {
    found.add("a/b")
  }
  const [, , modifier] = params[0]
  const result = [...found]
    .filter(value => modifier || !value.includes("/"))
    .map(value => source.replace(PARAM, "/" + value))
  if (modifier === "*") result.push(source.replace(PARAM, "") || "/")
  return result
}

/** Each source as written, and with its trailing slash toggled. */
const bothForms = (path: string) =>
  path === "/"
    ? [path]
    : [path, path.endsWith("/") ? path.slice(0, -1) : path + "/"]

const redirects = [
  ...new Set((vercel.redirects ?? []).flatMap(concrete).flatMap(bothForms)),
]
const rewrites = [
  ...new Set((vercel.rewrites ?? []).flatMap(concrete).flatMap(bothForms)),
]

// #endregion

const firstPage =
  [...pages].find(page => page.startsWith("/learn/")) ?? "/learn"
const firstFile =
  publicFiles.find(file => file.endsWith(".png")) ?? "/favicon.ico"

/** Behaviour that is a rule, not a list: one request per rule. */
const probes = [
  "/route-diff-no-such-page/",
  "/route-diff-no-such-page",
  "/learn/route-diff-no-such-page/",
  "/conf/2025/speakers/route-diff-no-such-speaker/",
  "/conf/2025/schedule/route-diff-no-such-session/",
  "/tags/route-diff-no-such-tag/",
  "/resources/route-diff-no-such-category/",
  "/route-diff-no-such-file.png",
  firstPage + "/?utm_source=route-diff",
  firstPage + "?utm_source=route-diff",
  firstPage.toUpperCase() + "/",
  firstPage + ".html",
  firstPage + "/index.html",
  "//learn/",
  firstFile + "/",
  firstFile + "?v=1",
  "/_meta/",
  "/learn/_meta/",
  "/sitemap.xml",
  "/sitemap-index.xml",
  "/robots.txt",
  "/favicon.ico",
  "/404/",
  "/404.html",
  "/500/",
  "/_next/static/route-diff-no-such-file.js",
]

const all: [Kind, string][] = [
  ...[...pages].map(
    page => ["page", page === "/" ? "/" : page + "/"] as [Kind, string],
  ),
  ...[...pages]
    .filter(page => page !== "/")
    .map(page => ["page without trailing slash", page] as [Kind, string]),
  ...[...generated].map(path => ["generated file", path] as [Kind, string]),
  ...publicFiles.map(
    path => ["public file", encodeURI(path)] as [Kind, string],
  ),
  ...endpoints.map(path => ["endpoint", path] as [Kind, string]),
  ...redirects.map(path => ["redirect", path] as [Kind, string]),
  ...rewrites.map(path => ["rewrite", path] as [Kind, string]),
  ...probes.map(path => ["probe", path] as [Kind, string]),
]
const only = values.only?.split(",")
const requests = only ? all.filter(([kind]) => only.includes(kind)) : all

interface Outcome {
  /** Status of each redirect on the way. */
  hops: number[]
  /** `200 /learn/`, `404 /nope/`, or `→ https://elsewhere/` once it leaves the site. */
  end: string
  /** Media type of the final response. */
  type: string
  /** Every hop was a 301 or 308. */
  permanent?: boolean
  hash?: string
}

async function trace(origin: string, path: string): Promise<Outcome> {
  const hops: number[] = []
  let url = new URL(origin + path)
  let fragment = ""
  for (let hop = 0; hop < 8; hop++) {
    let response: Response | undefined
    let failure = ""
    // A dropped connection is not an answer: ask up to three times.
    for (let attempt = 0; attempt < 3 && !response; attempt++) {
      try {
        response = await fetch(url, {
          redirect: "manual",
          headers: { accept: "text/html,*/*;q=0.8" },
          signal: AbortSignal.timeout(60_000),
        })
      } catch (error) {
        failure = (error as Error).name
        await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)))
      }
    }
    if (!response) return { hops, end: `error ${failure}`, type: "" }
    const location = response.headers.get("location")
    if (response.status >= 300 && response.status < 400 && location) {
      await response.body?.cancel()
      hops.push(response.status)
      const next = new URL(location, url)
      if (next.origin !== url.origin) {
        return {
          hops,
          end: `→ ${next.href}`,
          type: "",
          permanent: hops.every(status => status === 301 || status === 308),
        }
      }
      fragment = next.hash
      url = next
      continue
    }
    const type = (response.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
    let hash: string | undefined
    if (values.bodies && response.status === 200 && type !== "text/html") {
      hash = createHash("sha1")
        .update(Buffer.from(await response.arrayBuffer()))
        .digest("hex")
    } else {
      await response.body?.cancel()
    }
    return {
      hops,
      end: `${response.status} ${url.pathname}${url.search}${fragment}`,
      type,
      hash,
      ...(hops.length && {
        permanent: hops.every(status => status === 301 || status === 308),
      }),
    }
  }
  return { hops, end: "redirect loop", type: "" }
}

/** What is different about `b`, or nothing. */
function compare(a: Outcome, b: Outcome) {
  const differences: string[] = []
  if (a.end !== b.end) {
    const [statusA, targetA = ""] = a.end.split(/ (.*)/)
    const [statusB, targetB = ""] = b.end.split(/ (.*)/)
    const bare = (target: string) => target.replace(/\/(?=$|[?#])/, "")
    if (statusA !== statusB) differences.push("status")
    else if (bare(targetA) === bare(targetB)) differences.push("trailing slash")
    else differences.push("target")
  } else {
    // Only meaningful when both end at the same place.
    if (a.type !== b.type) differences.push("content type")
    if (a.hash !== b.hash) differences.push("content")
  }
  if (
    (a.permanent ?? null) !== (b.permanent ?? null) &&
    a.hops.length &&
    b.hops.length
  ) {
    differences.push("permanent or temporary")
  }
  return differences
}

const results: {
  kind: Kind
  path: string
  a: Outcome
  b: Outcome
  differences: string[]
}[] = []
let done = 0
const queue = [...requests]
await Promise.all(
  Array.from({ length: Number(values.concurrency) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [kind, path] = next
      const [a, b] = await Promise.all([
        trace(values.a!, path),
        trace(values.b!, path),
      ])
      results.push({ kind, path, a, b, differences: compare(a, b) })
      if (++done % 500 === 0) console.error(`${done}/${requests.length}`)
    }
  }),
)
results.sort(
  (x, y) => x.kind.localeCompare(y.kind) || x.path.localeCompare(y.path),
)

const kinds = [...new Set(requests.map(([kind]) => kind))]
const summary = kinds.map(kind => {
  const ofKind = results.filter(result => result.kind === kind)
  const different = ofKind.filter(result => result.differences.length)
  const byDifference: Record<string, number> = {}
  for (const result of different) {
    for (const difference of result.differences) {
      byDifference[difference] = (byDifference[difference] ?? 0) + 1
    }
  }
  return {
    kind,
    requested: ofKind.length,
    same: ofKind.length - different.length,
    byDifference,
  }
})

console.log(`a: ${values.a}\nb: ${values.b}\n`)
for (const { kind, requested, same, byDifference } of summary) {
  console.log(
    `${kind}: ${same}/${requested} end up in the same place` +
      (same === requested
        ? ""
        : ` (${Object.entries(byDifference)
            .map(([difference, count]) => `${count} ${difference}`)
            .join(", ")})`),
  )
}
const different = results.filter(result => result.differences.length)
const show = (outcome: Outcome) =>
  [outcome.hops.join(" "), outcome.end, outcome.type]
    .filter(Boolean)
    .join(" · ")
const seen: Record<string, number> = {}
for (const result of different) {
  const group = `${result.kind}: ${result.differences.join(", ")}`
  seen[group] = (seen[group] ?? 0) + 1
  if (seen[group] > 6) continue
  console.log(
    `\n[${group}] ${result.path}\n    a: ${show(result.a)}\n    b: ${show(result.b)}`,
  )
}

if (values.out) {
  const kept: Record<string, number> = {}
  await mkdir(dirname(values.out), { recursive: true })
  await writeFile(
    values.out,
    JSON.stringify(
      {
        a: values.a,
        b: values.b,
        measuredAt: new Date().toISOString(),
        requested: requests.length,
        same: requests.length - different.length,
        summary,
        // Requests that did not end up in the same place on both: up to 25
        // of each kind of difference. The counts in `summary` are complete.
        different: different.filter(result => {
          const group = `${result.kind}: ${result.differences.join(", ")}`
          kept[group] = (kept[group] ?? 0) + 1
          return kept[group] <= 25
        }),
      },
      null,
      2,
    ),
  )
}
