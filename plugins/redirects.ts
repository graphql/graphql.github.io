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
 * Redirects are maintained in `vercel.json`, where Vercel applies them at the
 * edge. This turns them into Astro's `redirects`, so they also work in
 * `astro dev`, in the local production server, and for the URL with a
 * trailing slash (Vercel matches `source` literally).
 *
 * A redirect with parameters (`/graphql-js/:path*`) cannot be expressed for
 * prerendered routes, so it is applied to the content pages it matches, one
 * entry per page: those are the only prerendered pages it could shadow. For
 * every other URL it remains edge-only.
 */
export function redirectsFromVercelJson(
  path: string | URL,
  { contentDir }: { contentDir?: string | URL } = {},
): AstroRedirects {
  const { redirects = [] } = JSON.parse(readFileSync(path, "utf-8")) as {
    redirects?: VercelRedirect[]
  }
  const status = (redirect: VercelRedirect) =>
    (redirect.statusCode ?? (redirect.permanent === false ? 307 : 308)) as 308
  // `statusCode: 200` entries are rewrites (proxies); only Vercel serves those.
  const real = redirects.filter(redirect => redirect.statusCode !== 200)

  const result: AstroRedirects = {}
  for (const redirect of real) {
    if (redirect.source.includes(":")) continue
    for (const source of expandAlternation(redirect.source)) {
      result[source.replace(/(.)\/$/, "$1")] ??= {
        status: status(redirect),
        destination: redirect.destination,
      }
    }
  }

  if (contentDir) {
    const routes = readdirSync(contentDir, { recursive: true })
      .map(String)
      .filter(file => file.endsWith(".mdx"))
      .map(
        file =>
          "/" +
          file
            .replaceAll("\\", "/")
            .replace(/\.mdx$/, "")
            .replace(/(^|\/)index$/, ""),
      )
    for (const redirect of real) {
      if (!redirect.source.includes(":")) continue
      const names: string[] = []
      const pattern = new RegExp(
        "^" +
          redirect.source
            .replace(/\/$/, "")
            .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
            .replace(/\/:(\w+)(\\\+|\*)?/g, (_, name, modifier) => {
              names.push(name)
              return modifier === "*"
                ? "(?:/(.*))?"
                : modifier
                  ? "/(.+)"
                  : "/([^/]+)"
            }) +
          "/?$",
      )
      for (const route of routes) {
        const match = route.match(pattern)
        if (!match) continue
        result[route.replace(/(.)\/$/, "$1")] ??= {
          status: status(redirect),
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
