/**
 * Docs chrome settings. These used to be the Nextra `theme.config.tsx` plus
 * the theme's defaults; the components read them directly now.
 */
export const DOCS_REPOSITORY_BASE =
  "https://github.com/graphql/graphql.github.io/tree/source"

export const themeConfig = {
  docsRepositoryBase: DOCS_REPOSITORY_BASE,
  darkMode: true,
  i18n: [] as { locale: string }[],
  sidebar: {
    defaultMenuCollapseLevel: 1,
    autoCollapse: false,
    toggleButton: true,
  },
  toc: {
    backToTop: "Scroll to top",
    float: true,
    title: "On This Page",
  },
  editLink: {
    content: "Edit this page",
  },
  feedback: {
    content: "Question? Give us feedback →",
    labels: "feedback",
  },
  search: {
    placeholder: "Search…",
    loading: "Loading…",
    error: "Failed to load search index.",
    emptyResult: (
      <span className="_block _select-none _p-8 _text-center _text-sm _text-gray-400">
        No results found.
      </span>
    ),
  },
} as const

export function getFeedbackUrl(pageTitle: string) {
  const { origin, pathname } = new URL(DOCS_REPOSITORY_BASE)
  const [, owner, name] = pathname.split("/")
  return `${origin}/${owner}/${name}/issues/new?title=${encodeURIComponent(
    `Feedback for “${pageTitle}”`,
  )}&labels=${themeConfig.feedback.labels}`
}

export function getEditUrl(filePath: string) {
  return `${new URL(DOCS_REPOSITORY_BASE).href}/${filePath}`
}
