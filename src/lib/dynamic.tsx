import { lazy, Suspense, useEffect, useState, type ComponentType } from "react"

interface DynamicOptions {
  loading?: () => React.ReactNode
  /**
   * `false`: render nothing on the server and wait until after hydration to
   * load the component. For components that only make sense in a browser.
   */
  ssr?: boolean
}

/**
 * `React.lazy` with a fallback. For heavy children (CodeMirror editors and
 * the like) deep inside a hydrated tree that should not be part of their
 * parent's bundle.
 *
 * When the component can sit directly in an `.astro` or `.mdx` file, prefer
 * an island that waits for the viewport instead: `<Editor client:visible />`.
 */
export function dynamic<P extends object>(
  load: () => Promise<ComponentType<P> | { default: ComponentType<P> }>,
  { loading, ssr = true }: DynamicOptions = {},
) {
  const Lazy = lazy(async () => {
    const loaded = await load()
    return "default" in loaded ? loaded : { default: loaded }
  })
  return function Dynamic(props: P) {
    const [mounted, setMounted] = useState(ssr)
    useEffect(() => setMounted(true), [])
    const fallback = loading?.() ?? null
    if (!mounted) return fallback
    return (
      <Suspense fallback={fallback}>
        <Lazy {...props} />
      </Suspense>
    )
  }
}
