import { readdirSync, readFileSync } from "node:fs"

interface VercelRedirect {
  source: string
  destination: string
  permanent?: boolean
  statusCode?: number
}

type AstroRedirects = Record<
  string,
  { status: 301 | 302 | 303 | 307 | 308; destination: string }
>

/**
 * Redirects are maintained in `vercel.json`, and Vercel applies them. This
 * turns them into Astro's `redirects` as well, for two reasons: `astro dev`
 * and the local production server follow them too, and no page is built at a
 * path that a redirect covers (the `/graphql-js/*` pages moved to
 * graphql-js.org, and their `.mdx` files are still here).
 *
 * As on Vercel, the first rule that matches a path wins. A rule with
 * parameters (`/foundation/:path*`) can only be applied to the paths known
 * when the site is built: content pages and the sources of other rules. For
 * any other path it works on Vercel only.
 */
export function redirectsFromVercelJson(
  path: string | URL,
  { contentDir }: { contentDir?: string | URL } = {},
): AstroRedirects {
  const { redirects = [] } = JSON.parse(readFileSync(path, "utf-8")) as {
    redirects?: VercelRedirect[]
  }
  // `statusCode: 200` entries are rewrites (proxies); only Vercel serves those.
  const real = redirects.filter(redirect => redirect.statusCode !== 200)
  // `{/}?` is how a source says "with or without the trailing slash".
  const bare = (source: string) =>
    source.replace(/\{\/\}\?$/, "").replace(/(.)\/$/, "$1")

  const rules = real.map(redirect => {
    const names: string[] = []
    const pattern = new RegExp(
      "^" +
        bare(redirect.source)
          .replace(/[.+?^${}[\]\\]/g, "\\$&")
          // `(a|b)` is already a group; it must not shift the parameters.
          .replace(/\((?!\?)/g, "(?:")
          .replace(/\/:(\w+)(\\\+|\*)?/g, (_, name, modifier) => {
            names.push(name)
            return modifier === "*"
              ? "(?:/(.*))?"
              : modifier
                ? "/(.+)"
                : "/([^/]+)"
          }) +
        "$",
    )
    return { redirect, names, pattern }
  })

  const paths = new Set(
    real
      .filter(redirect => !redirect.source.includes(":"))
      .flatMap(redirect => expandAlternation(bare(redirect.source))),
  )
  if (contentDir) {
    for (const file of readdirSync(contentDir, { recursive: true })) {
      if (!String(file).endsWith(".mdx")) continue
      paths.add(
        "/" +
          String(file)
            .replaceAll("\\", "/")
            .replace(/\.mdx$/, "")
            .replace(/(^|\/)index$/, "")
            .replace(/\/$/, ""),
      )
    }
  }

  const result: AstroRedirects = {}
  for (const path of paths) {
    for (const { redirect, names, pattern } of rules) {
      const match = path.match(pattern)
      if (!match) continue
      result[path] = {
        status: (redirect.statusCode ??
          (redirect.permanent === false ? 307 : 308)) as 308,
        destination: names.reduce(
          (destination, name, index) =>
            destination.replace(
              new RegExp(`:${name}[*+]?`),
              match[index + 1] ?? "",
            ),
          redirect.destination,
        ),
      }
      break
    }
  }
  return result
}

/** `/a/(x|y)` → `/a/x`, `/a/y` */
function expandAlternation(source: string): string[] {
  const match = source.match(/\(([^()]+)\)/)
  if (!match) return [source]
  return match[1]
    .split("|")
    .flatMap(option => expandAlternation(source.replace(match[0], option)))
}
