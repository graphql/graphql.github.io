/**
 * @file Turns the page map (`virtual:page-map`) into navigation: sidebar tree,
 * navbar items, breadcrumb path, previous/next order and the page's theme.
 *
 * Vendored from Nextra 3.3.1 (MIT) — `nextra/normalize-pages` — so the `_meta`
 * file semantics contributors rely on stay exactly the same. The only change
 * is the validation rule noted below, which the repo used to carry as a patch.
 */
import type { ReactNode } from "react"

export interface PageTheme {
  breadcrumb: boolean
  collapsed: boolean
  footer: boolean
  layout: "default" | "full" | "raw"
  navbar: boolean
  pagination: boolean
  sidebar: boolean
  timestamp: boolean
  toc: boolean | Heading[]
  typesetting: "default" | "article"
  topContent?: React.FC<{ frontMatter: FrontMatter }> | ReactNode
  bottomContent?: React.FC<{ frontMatter: FrontMatter }> | ReactNode
}

export interface Heading {
  depth: number
  value: string
  id: string
}

export type FrontMatter = Record<string, any>

export type Display = "normal" | "hidden" | "children"

export interface MetaRecord {
  [key: string]: any
}

export type PageMapItem =
  | { data: MetaRecord }
  | { name: string; route: string; frontMatter?: FrontMatter }
  | { name: string; route: string; children: PageMapItem[] }

interface BaseItem {
  name: string
  route: string
  frontMatter?: FrontMatter
  title: string
  type: string
  display?: Display
  withIndexPage?: boolean
  isUnderCurrentDocsTree?: boolean
}

export interface Item extends BaseItem {
  children: Item[]
  theme?: Partial<PageTheme>
}

export interface PageItem extends BaseItem {
  href?: string
  newWindow?: boolean
  children?: PageItem[]
  firstChildRoute?: string
}

export interface MenuItem extends BaseItem {
  items?: Record<
    string,
    string | { title?: ReactNode; href?: string; newWindow?: boolean }
  >
  children?: PageItem[]
}

export interface DocsItem extends BaseItem {
  children: DocsItem[]
  firstChildRoute?: string
}

export interface NormalizedResult {
  activeType?: string
  activeIndex: number
  activeThemeContext: PageTheme
  activePath: Item[]
  directories: Item[]
  flatDirectories: Item[]
  docsDirectories: DocsItem[]
  flatDocsDirectories: DocsItem[]
  topLevelNavbarItems: (PageItem | MenuItem)[]
}

const DEFAULT_PAGE_THEME: PageTheme = {
  breadcrumb: true,
  collapsed: false,
  footer: true,
  layout: "default",
  navbar: true,
  pagination: true,
  sidebar: true,
  timestamp: true,
  toc: true,
  typesetting: "default",
}

function extendMeta(_meta: any = {}, fallback: any, metadata: any = {}) {
  const theme = {
    ...fallback.theme,
    ..._meta.theme,
    ...metadata.theme,
  }
  return {
    ...fallback,
    ..._meta,
    display: metadata.display || _meta.display || fallback.display,
    theme,
  }
}

function findFirstRoute(items: any[]): string | undefined {
  for (const item of items) {
    if (item.route) return item.route
    if (item.children) {
      const route = findFirstRoute(item.children)
      if (route) return route
    }
  }
}

export function normalizePages({
  list: input,
  route,
  docsRoot = "",
  underCurrentDocsRoot = false,
  pageThemeContext = DEFAULT_PAGE_THEME,
}: {
  list: PageMapItem[]
  route: string
  docsRoot?: string
  underCurrentDocsRoot?: boolean
  pageThemeContext?: PageTheme
}): NormalizedResult {
  let meta: Record<string, any> = {}
  let metaKeys: string[] = []
  const items: any[] = []
  // The page map is a shared module: sort and normalise copies, not the source.
  const list = [...(input as any[])]

  list.sort((a, b) => {
    if ("data" in a) return -1
    if ("data" in b) return 1
    return a.name.localeCompare(b.name)
  })

  for (const [index, item] of list.entries()) {
    if ("data" in item) {
      meta = { ...item.data }
      metaKeys = Object.keys(meta).filter(key => key !== "*")
      for (const key of metaKeys) {
        if (typeof meta[key] !== "string") continue
        meta[key] = { title: meta[key] }
      }
      continue
    }
    const prevItem = list[index - 1]
    // A folder and a page with the same name: the page is the folder's index.
    if (prevItem && prevItem.name === item.name) {
      items[items.length - 1] = {
        ...prevItem,
        withIndexPage: true,
        frontMatter: item.frontMatter,
      }
      continue
    }
    items.push(item)
  }

  items.sort((a, b) => {
    const indexA = metaKeys.indexOf(a.name)
    const indexB = metaKeys.indexOf(b.name)
    if (indexA === -1 && indexB === -1) return a.name < b.name ? -1 : 1
    if (indexA === -1) return 1
    if (indexB === -1) return -1
    return indexA - indexB
  })

  for (const [index, metaKey] of metaKeys.entries()) {
    const metaItem = meta[metaKey]
    const item = items.find(candidate => candidate.name === metaKey)
    if (metaItem.type === "menu" && item) {
      item.items = metaItem.items
      for (const [key, value] of Object.entries<any>(item.items)) {
        if (
          !value.href &&
          item.children.every((child: any) => child.name !== key)
        ) {
          throw new Error(
            `Validation of "_meta" file has failed.\nThe field key "${metaKey}.items.${key}" in \`_meta\` file refers to a page that cannot be found, remove this key from "_meta" file.`,
          )
        }
      }
    }
    if (item) continue
    // An entry without a content page must say where it goes. `route` is
    // accepted here (upstream only allowed `href`): the navbar entries for
    // /conf and /resources point at pages that live outside the content tree.
    const isValid =
      metaItem.type === "separator" ||
      metaItem.type === "menu" ||
      metaItem.href ||
      metaItem.route
    if (!isValid) {
      throw new Error(
        `Validation of "_meta" file has failed.\nThe field key "${metaKey}" in \`_meta\` file refers to a page that cannot be found, remove this key from "_meta" file.`,
      )
    }
    const currentItem = items[index]
    if (currentItem && currentItem.name === metaKey) continue
    items.splice(index, 0, { name: metaKey, ...meta[metaKey] })
  }

  const directories: any[] = []
  const flatDirectories: any[] = []
  const docsDirectories: any[] = []
  const flatDocsDirectories: any[] = []
  const topLevelNavbarItems: any[] = []
  const { title: _title, href: _href, ...fallbackMeta } = meta["*"] || {}
  let activeType: string | undefined = fallbackMeta.type
  let activeIndex = 0
  let activeThemeContext = {
    ...pageThemeContext,
    ...fallbackMeta.theme,
  }
  let activePath: any[] = []

  for (const currentItem of items) {
    const extendedMeta = extendMeta(
      meta[currentItem.name],
      fallbackMeta,
      currentItem.frontMatter,
    )
    const { display, type = "doc" } = extendedMeta
    const extendedPageThemeContext = {
      ...pageThemeContext,
      ...extendedMeta.theme,
    }
    const isCurrentDocsTree = route.startsWith(docsRoot)
    const normalizedChildren =
      currentItem.children &&
      normalizePages({
        list: currentItem.children,
        route,
        docsRoot:
          type === "page" || type === "menu" ? currentItem.route : docsRoot,
        underCurrentDocsRoot: underCurrentDocsRoot || isCurrentDocsTree,
        pageThemeContext: extendedPageThemeContext,
      })
    const title =
      extendedMeta.title ||
      (type !== "separator" &&
        (currentItem.frontMatter?.sidebarTitle ||
          currentItem.frontMatter?.title ||
          currentItem.name))
    const getItem = () => ({
      ...currentItem,
      type,
      ...(title && { title }),
      ...(display && { display }),
      ...(normalizedChildren && { children: [] as any[] }),
    })
    const item = getItem()
    const docsItem = getItem()
    const pageItem = getItem()
    docsItem.isUnderCurrentDocsTree = isCurrentDocsTree
    if (type === "separator") {
      item.isUnderCurrentDocsTree = isCurrentDocsTree
    }
    if (currentItem.route === route) {
      activePath = [item]
      activeType = type
      activeThemeContext = {
        ...activeThemeContext,
        ...extendedPageThemeContext,
      }
      switch (type) {
        case "page":
        case "menu":
          activeIndex = topLevelNavbarItems.length
          break
        case "doc":
          activeIndex = flatDocsDirectories.length
      }
    }
    const isHidden = display === "hidden"
    if (normalizedChildren) {
      if (
        normalizedChildren.activeIndex !== undefined &&
        normalizedChildren.activeType !== undefined
      ) {
        activeThemeContext = normalizedChildren.activeThemeContext
        activeType = normalizedChildren.activeType
        if (isHidden) continue
        activePath = [
          item,
          // Do not include a folder which shows only its children
          ...normalizedChildren.activePath.filter(
            (child: Item) => child.display !== "children",
          ),
        ]
        switch (activeType) {
          case "page":
          case "menu":
            activeIndex =
              topLevelNavbarItems.length + normalizedChildren.activeIndex
            break
          case "doc":
            activeIndex =
              flatDocsDirectories.length + normalizedChildren.activeIndex
            break
        }
        if (currentItem.withIndexPage && type === "doc") {
          activeIndex++
        }
      }
      switch (type) {
        case "page":
        case "menu":
          pageItem.children.push(...normalizedChildren.directories)
          docsDirectories.push(...normalizedChildren.docsDirectories)
          if (normalizedChildren.flatDirectories.length) {
            const firstRoute = findFirstRoute(
              normalizedChildren.flatDirectories,
            )
            if (firstRoute) pageItem.firstChildRoute = firstRoute
            topLevelNavbarItems.push(pageItem)
          } else if (pageItem.withIndexPage) {
            topLevelNavbarItems.push(pageItem)
          }
          break
        case "doc":
          docsItem.children.push(...normalizedChildren.docsDirectories)
          if (item.withIndexPage && display !== "children") {
            flatDocsDirectories.push(docsItem)
          }
      }
      flatDirectories.push(...normalizedChildren.flatDirectories)
      flatDocsDirectories.push(...normalizedChildren.flatDocsDirectories)
      item.children.push(...normalizedChildren.directories)
    } else {
      if (isHidden) continue
      flatDirectories.push(item)
      switch (type) {
        case "page":
        case "menu":
          topLevelNavbarItems.push(pageItem)
          break
        case "doc": {
          const withHrefProp = "href" in item
          if (!withHrefProp) {
            flatDocsDirectories.push(docsItem)
          }
        }
      }
    }
    if (isHidden) continue
    if (type === "doc" && display === "children") {
      if (docsItem.children) {
        directories.push(...docsItem.children)
        docsDirectories.push(...docsItem.children)
      }
    } else {
      directories.push(item)
    }
    switch (type) {
      case "page":
      case "menu":
        docsDirectories.push(pageItem)
        break
      case "doc":
        if (display !== "children") {
          docsDirectories.push(docsItem)
        }
        break
      case "separator":
        docsDirectories.push(item)
    }
  }

  return {
    activeType,
    activeIndex,
    activeThemeContext,
    activePath,
    directories,
    flatDirectories,
    docsDirectories,
    flatDocsDirectories,
    topLevelNavbarItems,
  }
}
