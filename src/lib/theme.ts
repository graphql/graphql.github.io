import { useSyncExternalStore } from "react"

/**
 * Light/dark theme, shared by every island on the page.
 *
 * The `<html>` class is applied before first paint by the inline script in
 * `src/layouts/theme-script.astro`; this module is the runtime half. Storage
 * key and class names match what `next-themes` used, so a returning visitor
 * keeps their preference.
 */
export type Theme = "light" | "dark" | "system"

const STORAGE_KEY = "theme"
const listeners = new Set<() => void>()

const systemQuery = () => window.matchMedia("(prefers-color-scheme: dark)")

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored
    }
  } catch {
    // storage can be unavailable (private mode, blocked cookies)
  }
  return "system"
}

function resolve(theme: Theme) {
  if (theme !== "system") return theme
  return systemQuery().matches ? "dark" : "light"
}

function apply(theme: Theme) {
  const resolved = resolve(theme)
  const root = document.documentElement
  // Same trick next-themes used with `disableTransitionOnChange`.
  const style = document.createElement("style")
  style.textContent = "*,*::before,*::after{transition:none!important}"
  document.head.appendChild(style)
  root.classList.remove("light", "dark")
  root.classList.add(resolved)
  root.style.colorScheme = resolved
  void getComputedStyle(document.body).opacity
  setTimeout(() => style.remove(), 1)
}

let wired = false
function wire() {
  if (wired) return
  wired = true
  systemQuery().addEventListener("change", () => {
    if (readTheme() === "system") apply("system")
    listeners.forEach(listener => listener())
  })
  window.addEventListener("storage", event => {
    if (event.key !== STORAGE_KEY) return
    apply(readTheme())
    listeners.forEach(listener => listener())
  })
}

function subscribe(listener: () => void) {
  wire()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // see readTheme
  }
  apply(theme)
  listeners.forEach(listener => listener())
}

export function useTheme() {
  const theme = useSyncExternalStore<Theme | undefined>(
    subscribe,
    readTheme,
    () => undefined,
  )
  const resolvedTheme = useSyncExternalStore<"light" | "dark" | undefined>(
    subscribe,
    () => resolve(readTheme()),
    () => undefined,
  )
  return { theme, resolvedTheme, setTheme }
}
