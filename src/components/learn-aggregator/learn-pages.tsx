import meta from "../../content/learn/_meta"
import computerUrl from "./assets/computer.svg?url"
import hierarchyUrl from "./assets/hierarchy.svg?url"
import searchUrl from "./assets/search.svg?url"
import dnaUrl from "./assets/dna.svg?url"
import syncSquareUrl from "./assets/sync-square.svg?url"
import checkboxUrl from "./assets/checkbox.svg?url"
import cogDoubleUrl from "./assets/cog-double.svg?url"
import navLeftCircleUrl from "./assets/nav-left-circle.svg?url"
import zoomPageUrl from "./assets/zoom-page.svg?url"
import keyboardUrl from "./assets/keyboard.svg?url"
import shareUrl from "./assets/share.svg?url"
import globeUrl from "./assets/globe.svg?url"
import noteUrl from "./assets/note.svg?url"
import keyUrl from "./assets/key.svg?url"
import layerUrl from "./assets/layer.svg?url"
import solveUrl from "./assets/solve.svg?url"
import constructionUrl from "./assets/construction.svg?url"
import productCheckUrl from "./assets/product-check.svg?url"
import booksUrl from "./assets/books.svg?url"
import startupUrl from "./assets/startup.svg?url"
import safeUrl from "./assets/safe.svg?url"
import circuitUrl from "./assets/circuit.svg?url"
import penUrl from "./assets/pen.svg?url"
import handshakeUrl from "./assets/handshake.svg?url"
import wrenchUrl from "./assets/wrench.svg?url"
import mountainUrl from "./assets/mountain.svg?url"

export type LearnPagePath = Exclude<keyof typeof meta, `-- ${string}` | "index">

export interface LearnPageItem {
  title: string
  description: string
  icon: string
  section: "getting-started" | "best-practices" | "schema-governance"
  href: string
}

const _items: Record<
  LearnPagePath,
  Omit<LearnPageItem, "title" | "href"> | null
> = {
  introduction: {
    description:
      "Get a high-level overview of GraphQL and how it enables flexible, versionless APIs powered by a strong type system.",
    icon: computerUrl,
    section: "getting-started",
  },
  schema: {
    description:
      "Learn how GraphQL’s schema language defines the shape of your data using types.",
    icon: hierarchyUrl,
    section: "getting-started",
  },
  queries: {
    description:
      "Understand how to structure GraphQL queries to request exactly the data you need — including fields, variables and fragments.",
    icon: searchUrl,
    section: "getting-started",
  },
  mutations: {
    description:
      "Explore how to modify data with mutations, including how to update and remove records through your schema.",
    icon: dnaUrl,
    section: "getting-started",
  },
  subscriptions: {
    description:
      "Discover how GraphQL supports real-time data with subscriptions and how to use them effectively at scale.",
    icon: syncSquareUrl,
    section: "getting-started",
  },
  validation: {
    description:
      "See how GraphQL ensures query correctness through validation rules and how common errors are detected early.",
    icon: checkboxUrl,
    section: "getting-started",
  },
  execution: {
    description:
      "Learn how resolvers power GraphQL execution and how the server processes and returns data for each query.",
    icon: cogDoubleUrl,
    section: "getting-started",
  },
  response: {
    description:
      "Explore how GraphQL structures its responses, including data, errors and extensions for custom metadata.",
    icon: navLeftCircleUrl,
    section: "getting-started",
  },
  introspection: {
    description:
      "Use introspection to explore the schema itself — a powerful way to inspect types and fields dynamically.",
    icon: zoomPageUrl,
    section: "getting-started",
  },
  // ---
  "best-practices": {
    description:
      "Understand the context behind the GraphQL Best Practices lessons.",
    icon: keyboardUrl,
    section: "best-practices",
  },
  "thinking-in-graphs": {
    description:
      "Learn how to shift your mindset from RESTful endpoints to graph-based thinking, aligning your schema with business logic and legacy systems.",
    icon: shareUrl,
    section: "best-practices",
  },
  "serving-over-http": {
    description:
      "Explore how GraphQL operates over HTTP, including methods, headers, status codes and API endpoint design.",
    icon: globeUrl,
    section: "best-practices",
  },
  "file-uploads": {
    description:
      "Handle file uploads in GraphQL by wrapping them as mutations. Learn the recommended approach for integrating file handling into your API.",
    icon: noteUrl,
    section: "best-practices",
  },
  authorization: {
    description:
      "Understand how to secure your GraphQL APIs with type- and field-level authorization patterns.",
    icon: keyUrl,
    section: "best-practices",
  },
  pagination: {
    description:
      "Discover different pagination strategies in GraphQL, from simple slicing to fully connected edges and nodes.",
    icon: layerUrl,
    section: "best-practices",
  },
  "schema-design": {
    description:
      "Learn how to design clear, adaptable schemas — including versioning and thoughtful use of nullability.",
    icon: solveUrl,
    section: "best-practices",
  },
  "error-handling": {
    description:
      "Compare top-level errors and errors-as-data, and learn when to use each approach for exceptional versus expected failures.",
    icon: constructionUrl,
    section: "best-practices",
  },
  "global-object-identification": {
    description:
      "Use globally unique IDs and the Node interface to enable caching, refetching, and efficient schema traversal.",
    icon: productCheckUrl,
    section: "best-practices",
  },
  caching: {
    description:
      "Explore caching techniques and ID strategies that make client-side performance and object reuse more effective.",
    icon: booksUrl,
    section: "best-practices",
  },
  performance: {
    description:
      "Get practical tips for improving GraphQL performance — from preventing N+1 problems to monitoring and compression.",
    icon: startupUrl,
    section: "best-practices",
  },
  security: {
    description:
      "Protect your GraphQL API with best practices for query limits, input validation, introspection control and more.",
    icon: safeUrl,
    section: "best-practices",
  },
  federation: {
    description:
      "Learn how GraphQL federation enables modular, scalable APIs by composing services into a unified schema.",
    icon: circuitUrl,
    section: "best-practices",
  },
  "robust-applications": {
    description:
      "Build applications that gracefully handle schema evolution — unknown enum values, new union members, and nullable fields.",
    icon: productCheckUrl,
    section: "best-practices",
  },
  "debug-errors": {
    description:
      "Learn about common 'graphql-http' errors and how to debug them.",
    icon: constructionUrl,
    section: "best-practices",
  },
  "naming-design": {
    description:
      "Learn how to establish naming conventions and design standards for your GraphQL schema.",
    icon: penUrl,
    section: "best-practices",
  },
  "governance-ownership": {
    description:
      "Explore different models for schema ownership and governance, including centralized, federated and hybrid approaches.",
    icon: handshakeUrl,
    section: "schema-governance",
  },
  "governance-tooling": {
    description:
      "Learn about schema governance and best practices for managing your GraphQL schema.",
    icon: wrenchUrl,
    section: "schema-governance",
  },
  "schema-review": {
    description:
      "Establish review processes and automated validation to keep your GraphQL schema consistent, safe, and easy to evolve.",
    icon: checkboxUrl,
    section: "schema-governance",
  },
  "governance-versioning": {
    description:
      "Learn how to manage schema changes and versioning in GraphQL, ensuring smooth evolution of your API.",
    icon: mountainUrl,
    section: "schema-governance",
  },
}

const learnPages = _items as Record<LearnPagePath, LearnPageItem | null>

const pagesBySection: Record<LearnPageItem["section"], LearnPageItem[]> = {
  "getting-started": [],
  "best-practices": [],
  "schema-governance": [],
}

for (const path in learnPages) {
  const page = learnPages[path as LearnPagePath]
  if (page === null) continue
  const metaEntry = meta[path as keyof typeof meta]

  if (typeof metaEntry === "string") {
    page.title =
      metaEntry ||
      path.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())
  } else if (typeof metaEntry === "object" && "title" in metaEntry) {
    page.title = metaEntry.title
  } else {
    page.title = path.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())
  }

  page.href = `/learn/${path}/`

  pagesBySection[page.section].push(page)
}

export { learnPages, pagesBySection }
