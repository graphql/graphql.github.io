import type { ClientDirective } from "astro"

/** No larger paint for this long: the page has finished appearing. */
const QUIET = 500
/** Longest wait after first paint, however slow the rest of the page is. */
const LIMIT = 2500
const INPUT = ["pointerdown", "pointermove", "keydown", "touchstart", "wheel"]

type Reason = "settled" | "input"
let ready: Promise<Reason> | undefined

/**
 * Resolves when the page has painted and its largest paint has settled, or
 * as soon as the visitor does anything. One promise for every island.
 */
function whenReady() {
  return (ready ??= new Promise<Reason>(resolve => {
    const listener = { capture: true, passive: true }
    const input = () => finish("input")
    function finish(reason: Reason) {
      for (const type of INPUT) removeEventListener(type, input, listener)
      resolve(reason)
    }
    for (const type of INPUT) addEventListener(type, input, listener)

    const types =
      typeof PerformanceObserver === "undefined"
        ? []
        : (PerformanceObserver.supportedEntryTypes ?? [])
    const reportsPaint = types.includes("paint")
    if (reportsPaint) {
      let painted = false
      let loaded = document.readyState === "complete"
      let quiet = false
      let timer: ReturnType<typeof setTimeout> | undefined
      const check = () => {
        if (painted && quiet && loaded) finish("settled")
      }
      const settle = () => {
        quiet = false
        clearTimeout(timer)
        timer = setTimeout(() => {
          quiet = true
          check()
        }, QUIET)
      }
      new PerformanceObserver((list, observer) => {
        if (!list.getEntriesByName("first-contentful-paint").length) return
        observer.disconnect()
        painted = true
        settle()
        setTimeout(() => finish("settled"), LIMIT)
      }).observe({ type: "paint", buffered: true })
      if (types.includes("largest-contentful-paint")) {
        new PerformanceObserver(() => {
          if (painted) settle()
        }).observe({ type: "largest-contentful-paint", buffered: true })
      }
      addEventListener(
        "load",
        () => {
          loaded = true
          check()
        },
        { once: true },
      )
    }

    // `load` is not proof of a paint: with everything cached it fires before
    // the first frame is on screen. Here it only arms a fallback, for
    // browsers that do not report paints and for tabs opened in the
    // background, which do not paint until they are shown.
    const fallback = () =>
      setTimeout(() => finish("settled"), reportsPaint ? LIMIT + 500 : 100)
    if (document.readyState === "complete") fallback()
    else addEventListener("load", fallback, { once: true })
  }))
}

const directive: ClientDirective = load => {
  void whenReady().then(reason => {
    const hydrate = async () => (await load())()
    if (reason === "input" || !("requestIdleCallback" in window)) {
      void hydrate()
    } else {
      requestIdleCallback(hydrate, { timeout: 2000 })
    }
  })
}

export default directive
