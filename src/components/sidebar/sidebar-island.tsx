import { pageMap } from "virtual:page-map/nav"

import { normalizePages, type Heading } from "@/components/docs/normalize-pages"
import { PathnameProvider } from "@/lib/navigation"

import { directories, docsDirectories } from "../navbar/top-level-items"
import { Sidebar } from "./index"

/**
 * Island entry for the sidebar (which is also the mobile menu).
 *
 *   <SidebarIsland pathname={Astro.url.pathname} toc={toc} client:paint />
 *
 * `scope="content"` builds the tree for the current route from the content
 * tree; the default is the site-wide menu used as a popover on other pages.
 */
export function SidebarIsland({
  pathname,
  scope = "site",
  toc = [],
  asPopover = false,
  includePlaceholder = false,
}: {
  pathname: string
  scope?: "site" | "content"
  toc?: Heading[]
  asPopover?: boolean
  includePlaceholder?: boolean
}) {
  const normalized =
    scope === "content"
      ? normalizePages({
          list: pageMap,
          route: pathname.replace(/\/$/, "") || "/",
        })
      : null
  return (
    <PathnameProvider pathname={pathname}>
      <Sidebar
        docsDirectories={
          (normalized?.docsDirectories ?? docsDirectories) as never
        }
        fullDirectories={(normalized?.directories ?? directories) as never}
        toc={toc}
        asPopover={asPopover}
        includePlaceholder={includePlaceholder}
      />
    </PathnameProvider>
  )
}
