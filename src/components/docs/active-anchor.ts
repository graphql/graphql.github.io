import { useSyncExternalStore } from "react"

/**
 * Which heading the reader is at, for the table of contents and the sidebar.
 *
 * Headings are static HTML and the consumers are separate islands, so this is
 * a module-level store over an IntersectionObserver rather than React context.
 * The activation rule is the one Nextra's theme used: the first heading inside
 * the top half of the viewport, otherwise the last one above it.
 */
export type ActiveAnchor = Record<
  string,
  {
    isActive?: boolean
    aboveHalfViewport: boolean
    index: number
    insideHalfViewport: boolean
  }
>

const EMPTY: ActiveAnchor = {}
let state: ActiveAnchor = EMPTY
let started = false
const listeners = new Set<() => void>()

function start() {
  if (started) return
  started = true

  const anchors = document.querySelectorAll<HTMLAnchorElement>(
    ".nextra-content :is(h2, h3, h4, h5, h6)[id] > a.subheading-anchor",
  )
  if (!anchors.length) return

  const slugs = new WeakMap<Element, [slug: string, index: number]>()
  anchors.forEach((anchor, index) => {
    slugs.set(anchor, [anchor.parentElement!.id, index + 1])
  })

  const navbarHeight = getComputedStyle(document.body).getPropertyValue(
    "--nextra-navbar-height",
  )
  const observer = new IntersectionObserver(
    entries => {
      const next: ActiveAnchor = { ...state }
      for (const entry of entries) {
        const slug = slugs.get(entry.target)
        if (!entry.rootBounds || !slug) continue
        const [id, index] = slug
        next[id] = {
          index,
          aboveHalfViewport:
            entry.boundingClientRect.y + entry.boundingClientRect.height <=
            entry.rootBounds.y + entry.rootBounds.height,
          insideHalfViewport: entry.intersectionRatio > 0,
        }
      }

      let activeSlug = ""
      let smallestIndexInViewport = Infinity
      let largestIndexAboveViewport = -1
      for (const slug in next) {
        next[slug] = { ...next[slug], isActive: false }
        if (
          next[slug].insideHalfViewport &&
          next[slug].index < smallestIndexInViewport
        ) {
          smallestIndexInViewport = next[slug].index
          activeSlug = slug
        }
        if (
          smallestIndexInViewport === Infinity &&
          next[slug].aboveHalfViewport &&
          next[slug].index > largestIndexAboveViewport
        ) {
          largestIndexAboveViewport = next[slug].index
          activeSlug = slug
        }
      }
      if (next[activeSlug]) next[activeSlug].isActive = true

      state = next
      listeners.forEach(listener => listener())
    },
    { rootMargin: `-${navbarHeight || "0px"} 0px -50%`, threshold: [0, 1] },
  )
  anchors.forEach(anchor => observer.observe(anchor))
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  start()
  return () => listeners.delete(listener)
}

export function useActiveAnchor() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => EMPTY,
  )
}
