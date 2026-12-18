/**
 * Small page-wide behaviours for static markup, so that code blocks and
 * images do not need a framework island each. Loaded once by
 * `src/layouts/base.astro`.
 */

// Code blocks (`@/components/pre`): copy and word-wrap buttons.
document.addEventListener("click", async event => {
  const target = event.target as Element | null
  const copy = target?.closest<HTMLElement>("[data-copy-code]")
  if (copy) {
    const code = copy
      .closest("[data-code-block]")
      ?.querySelector("pre code")?.textContent
    copy.dataset.copied = ""
    setTimeout(() => delete copy.dataset.copied, 2000)
    try {
      await navigator.clipboard.writeText(code || "")
    } catch {
      console.error("Failed to copy!")
    }
    return
  }
  if (target?.closest("[data-toggle-word-wrap]")) {
    const { dataset } = document.documentElement
    if ("nextraWordWrap" in dataset) delete dataset.nextraWordWrap
    else dataset.nextraWordWrap = ""
  }
})

// Images (`@/lib/image`): drop the blur placeholder once the image paints.
const clearBlur = (image: HTMLImageElement) => {
  image.style.backgroundImage = ""
  image.style.backgroundSize = ""
  image.style.backgroundPosition = ""
  image.style.backgroundRepeat = ""
  image.removeAttribute("data-blur")
}
for (const image of document.querySelectorAll<HTMLImageElement>(
  "img[data-blur]",
)) {
  if (image.complete && image.naturalWidth) clearBlur(image)
}
document.addEventListener(
  "load",
  event => {
    const image = event.target
    if (image instanceof HTMLImageElement && "blur" in image.dataset) {
      clearBlur(image)
    }
  },
  true,
)

// `ImageLoaded`: reveal an element once the image it uses as a mask or
// background has been fetched.
for (const element of document.querySelectorAll<HTMLElement>(
  '[data-image-loaded]:not([data-loaded="true"])',
)) {
  const image = new Image()
  image.fetchPriority =
    (element.dataset.fetchPriority as HTMLImageElement["fetchPriority"]) ||
    "auto"
  image.addEventListener("load", () => {
    element.dataset.loaded = "true"
  })
  image.src = element.dataset.imageLoaded!
  if (image.complete) element.dataset.loaded = "true"
}

// Marks the document while the window is being resized, so sidebar
// transitions can be switched off (`[.resizing_&]:transition-none`).
let resizeTimer: number
window.addEventListener("resize", () => {
  document.body.classList.add("resizing")
  clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(() => {
    document.body.classList.remove("resizing")
  }, 200)
})
