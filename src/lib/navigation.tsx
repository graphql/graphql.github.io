import { createContext, useContext, useSyncExternalStore } from "react"

const PathnameContext = createContext<string | null>(null)

/**
 * Islands are separate React roots, so the current pathname is handed to each
 * root that needs it (`<Navbar pathname={Astro.url.pathname} client:paint />`)
 * and republished here for everything underneath.
 */
export function PathnameProvider({
  pathname,
  children,
}: {
  pathname: string
  children: React.ReactNode
}) {
  return (
    <PathnameContext.Provider value={pathname}>
      {children}
    </PathnameContext.Provider>
  )
}

const subscribe = () => () => {}

/** Current pathname, with the trailing slash the site always uses. */
export function usePathname() {
  const fromContext = useContext(PathnameContext)
  const fromLocation = useSyncExternalStore(
    subscribe,
    () => window.location.pathname,
    () => "/",
  )
  return fromContext ?? fromLocation
}

/** Pathname without the trailing slash — the shape page-map routes use. */
export function useRoute() {
  return usePathname().replace(/\/$/, "") || "/"
}
