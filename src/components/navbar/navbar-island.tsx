import { pageMap } from "virtual:page-map/nav"

import { normalizePages } from "@/components/docs/normalize-pages"
import { PathnameProvider } from "@/lib/navigation"

import { Navbar } from "./navbar"
import { topLevelNavbarItems } from "./top-level-items"

/**
 * Island entry for the site navbar.
 *
 *   <NavbarIsland pathname={Astro.url.pathname} client:paint />
 *
 * `scope="content"` derives the items from the content tree for the current
 * route (content pages); the default uses the top-level `_meta` only.
 */
export function NavbarIsland({
  pathname,
  scope = "site",
}: {
  pathname: string
  scope?: "site" | "content"
}) {
  const items =
    scope === "content"
      ? normalizePages({
          list: pageMap,
          route: pathname.replace(/\/$/, "") || "/",
        }).topLevelNavbarItems
      : topLevelNavbarItems
  return (
    <PathnameProvider pathname={pathname}>
      <Navbar items={items} />
    </PathnameProvider>
  )
}
