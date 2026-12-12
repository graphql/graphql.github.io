import { forwardRef } from "react"

type AnchorAttributes = Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  "href"
>

export interface LinkProps extends AnchorAttributes {
  href: string | URL
  /**
   * Opt out of the hover prefetch that Astro applies to internal links.
   */
  prefetch?: boolean
}

const NOT_A_PATH = /^([a-z][a-z\d+.-]*:|\/\/|#|\?)/i

/**
 * Every page URL on the site ends with a slash (`trailingSlash: "always"`).
 * Adds it to internal hrefs written without one, so links never go through a
 * redirect: `/learn/queries#fields` → `/learn/queries/#fields`.
 */
export function withTrailingSlash(href: string) {
  if (NOT_A_PATH.test(href)) return href
  const [, path, rest] = href.match(/^([^?#]*)(.*)$/)!
  if (!path || path.endsWith("/")) return href
  // Files (`/feed.xml`, `/img/logo.svg`) keep their name.
  if (/\.[^/]+$/.test(path)) return href
  return `${path}/${rest}`
}

/**
 * Internal link. A plain anchor: navigation is a document load, which Astro's
 * prefetch (see `astro.config.ts`) warms up on hover.
 */
const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { href, prefetch, ...rest },
  ref,
) {
  return (
    <a
      ref={ref}
      href={withTrailingSlash(typeof href === "string" ? href : href.href)}
      data-astro-prefetch={prefetch === false ? "false" : undefined}
      {...rest}
    />
  )
})

export default Link
