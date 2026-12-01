import cn from "clsx"
import type { ReactElement, ReactNode } from "react"
import { useState } from "react"

import { Search, type SearchResult } from "./search"

/**
 * Search box backed by Pagefind.
 *
 * The index is built from the generated HTML after `astro build` (see the
 * `build` script) and lives in `/pagefind/`. Nothing is downloaded until the
 * input is focused; after that Pagefind fetches only the index chunks a query
 * needs.
 */

interface PagefindSubResult {
  title: string
  url: string
  excerpt: string
}

interface PagefindDocument {
  url: string
  excerpt: string
  meta: { title?: string }
  sub_results: PagefindSubResult[]
}

interface Pagefind {
  init(): Promise<void>
  options(options: Record<string, unknown>): Promise<void>
  debouncedSearch(
    query: string,
    options?: Record<string, unknown>,
    debounceMs?: number,
  ): Promise<{
    results: { id: string; data(): Promise<PagefindDocument> }[]
  } | null>
}

const PAGES = 5
const SECTIONS_PER_PAGE = 5

let pagefindPromise: Promise<Pagefind> | undefined
const loadPagefind = () =>
  (pagefindPromise ??= (async () => {
    // Not part of the bundle: Pagefind writes this file into the build output.
    const url = "/pagefind/pagefind.js"
    const pagefind: Pagefind = await import(/* @vite-ignore */ url)
    await pagefind.options({ excerptLength: 24 })
    await pagefind.init()
    return pagefind
  })())

const decoder =
  typeof document === "undefined" ? null : document.createElement("textarea")
const decode = (html: string) => {
  if (!decoder) return html
  decoder.innerHTML = html
  return decoder.value
}

/** Pagefind marks matches with `<mark>`; render them the way the site does. */
function Excerpt({ html }: { html: string }): ReactElement {
  const parts = html.split(/<mark>(.*?)<\/mark>/g)
  return (
    <>
      {parts.map((part, index) =>
        index % 2 ? (
          <span key={index} className="text-neu-900 underline">
            {decode(part)}
          </span>
        ) : (
          decode(part)
        ),
      )}
    </>
  )
}

function toResults(documents: PagefindDocument[]): SearchResult[] {
  const results: SearchResult[] = []
  documents.forEach((document, pageIndex) => {
    const pageTitle = document.meta.title
    // Pagefind returns a section per heading; when a page has none, it is one.
    const sections = document.sub_results.length
      ? document.sub_results
      : [
          {
            title: pageTitle || "",
            url: document.url,
            excerpt: document.excerpt,
          },
        ]
    sections.slice(0, SECTIONS_PER_PAGE).forEach((section, sectionIndex) => {
      const prefix: ReactNode = sectionIndex === 0 && (
        <div
          className={cn(
            "_mx-2.5 _mb-2 [&:not(:first-child)]:_mt-6 _select-none _border-b _border-black/10 _px-2.5 _pb-1.5 _text-xs _font-semibold _uppercase _text-gray-500 dark:_border-white/20 dark:_text-gray-300",
            "contrast-more:_border-gray-600 contrast-more:_text-gray-900 contrast-more:dark:_border-gray-50 contrast-more:dark:_text-gray-50",
          )}
        >
          {pageTitle}
        </div>
      )
      results.push({
        id: `${pageIndex}_${sectionIndex}`,
        route: section.url,
        prefix,
        children: (
          <>
            <div className="_text-base _font-semibold _leading-5">
              {section.title}
            </div>
            {section.excerpt && (
              <div className="excerpt mt-1 text-sm leading-[1.35rem] text-gray-600 dark:text-gray-400 contrast-more:dark:text-gray-50">
                <Excerpt html={section.excerpt} />
              </div>
            )}
          </>
        ),
      })
    })
  })
  return results
}

export function SiteSearch({
  className,
  setMenu,
}: {
  className?: string
  setMenu: (state: false) => void
}): ReactElement {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [results, setResults] = useState<SearchResult[]>([])
  const [search, setSearch] = useState("")

  const preload = async () => {
    if (pagefindPromise) return
    setLoading(true)
    try {
      await loadPagefind()
    } catch {
      pagefindPromise = undefined
      setError(true)
    }
    setLoading(false)
  }

  const handleChange = async (value: string) => {
    setSearch(value)
    if (!value) {
      setResults([])
      return
    }
    try {
      const pagefind = await loadPagefind()
      const found = await pagefind.debouncedSearch(value, {}, 120)
      // `null`: a newer keystroke superseded this search.
      if (!found) return
      const documents = await Promise.all(
        found.results.slice(0, PAGES).map(result => result.data()),
      )
      setResults(toResults(documents))
    } catch {
      setError(true)
    }
  }

  return (
    <Search
      loading={loading}
      error={error}
      value={search}
      onChange={handleChange}
      onActive={preload}
      className={className}
      results={results}
      setMenu={setMenu}
    />
  )
}
