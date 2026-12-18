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
  const rules = compileRedirects(redirects)

  const paths = new Set(
    rules
      .filter(({ redirect }) => !redirect.source.includes(":"))
      .flatMap(({ redirect }) =>
        expandAlternation(bareSource(redirect.source)),
      ),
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
    const match = firstRedirect(rules, path)
    if (!match) continue
    result[path] = {
      status: (match.redirect.statusCode ??
        (match.redirect.permanent === false ? 307 : 308)) as 308,
      destination: match.destination,
    }
  }
  return result
}

export type CompiledRedirect = ReturnType<typeof compileRedirects>[number]

/**
 * The redirects of `vercel.json` as patterns, in order. `statusCode: 200`
 * entries are rewrites (proxies), which only Vercel serves, and are left out.
 */
export function compileRedirects(redirects: VercelRedirect[]) {
  return redirects
    .filter(redirect => redirect.statusCode !== 200)
    .map(redirect => {
      const names: string[] = []
      const pattern = new RegExp(
        "^" +
          bareSource(redirect.source)
            .replace(/[.+?^${}[\]\\]/g, "\\$&")
            // `(a|b)` is already a group; it must not shift the parameters.
            .replace(/\((?!\?)/g, "(?:")
            // `:name(a|b)` limits the parameter to `a` or `b`.
            .replace(
              /\/:(\w+)(?:\(\?:([^)]*)\))?(\\\+|\*)?/g,
              (_, name, choices, modifier) => {
                names.push(name)
                return choices
                  ? `/(${choices})`
                  : modifier === "*"
                    ? "(?:/(.*))?"
                    : modifier
                      ? "/(.+)"
                      : "/([^/]+)"
              },
            ) +
          "$",
      )
      return { redirect, names, pattern }
    })
}

/** The first rule that matches `path` (no trailing slash), as on Vercel. */
export function firstRedirect(rules: CompiledRedirect[], path: string) {
  for (const { redirect, names, pattern } of rules) {
    const match = path.match(pattern)
    if (!match) continue
    return {
      redirect,
      destination: names.reduce(
        (destination, name, index) =>
          destination.replace(
            new RegExp(`:${name}[*+]?`),
            match[index + 1] ?? "",
          ),
        redirect.destination,
      ),
    }
  }
}

/** `{/}?` is how a source says "with or without the trailing slash". */
export function bareSource(source: string) {
  return source.replace(/\{\/\}\?$/, "").replace(/(.)\/$/, "$1")
}

/** `/a/(x|y)` → `/a/x`, `/a/y` */
export function expandAlternation(source: string): string[] {
  const match = source.match(/\(([^()]+)\)/)
  if (!match) return [source]
  return match[1]
    .split("|")
    .flatMap(option => expandAlternation(source.replace(match[0], option)))
}
