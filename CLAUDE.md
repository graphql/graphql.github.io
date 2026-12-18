# CLAUDE.md

graphql.org source. Astro 7 — routes in `src/pages/`, content (MDX) in
`src/content/`, React components rendered to static HTML and hydrated as
islands only where interactive. TypeScript, Tailwind, pnpm.

Main branch `source`. Trailing slashes enforced. Redirects in `vercel.json`.

Commands live in `package.json`.

Design rules: @DESIGN.md.

## Layout of the repo

- `src/pages/` — routes: `.astro` pages and `.ts` endpoints. Thin: pick a
  layout, pass metadata, render components.
- `src/content/` — every prose page (Learn, FAQ, Community, blog). The `_meta`
  file in a folder orders and titles its pages; it drives navbar, sidebar,
  breadcrumbs and prev/next (`plugins/page-map.ts`,
  `src/components/docs/normalize-pages.ts`).
- `src/layouts/` — `base.astro` (html, head, fonts, theme, analytics),
  `docs-layout.astro` (content pages), `main-layout.astro` (site chrome).
- `src/app/` — page components and sections for the non-content routes
  (resources, community, conf, day), plus the request handlers behind the
  endpoints. Plain React; not a router.
- `plugins/` — build-time code: the Markdown pipeline shared by content and
  `.mdx` snippets, the page map, redirects, blur placeholders.

## Rules

Rules people break. Everything else should match surrounding code.

**Islands**

- A component is static HTML unless it is given a `client:*` directive in an
  `.astro` or content `.mdx` file. Hydrate the smallest thing that needs it.
- `client:paint` (ours: hydrate once the page has finished painting or the
  visitor touches it, see `plugins/client-paint.ts`) for anything at the top
  of a page, `client:visible` below the fold. Not `client:load` or
  `client:idle`: both fetch island code while the stylesheet is still
  downloading.
- Heavy things — CodeMirror, schemas, editors — are `client:visible` islands
  or load through `dynamic()` from `@/lib/dynamic` plus a viewport check,
  never at module scope. See
  `src/components/index-page/how-it-works/index.tsx`.
- Islands are separate React roots: no context across them. Shared state goes
  in a module-level store (`src/components/use-menu.tsx`, `src/lib/theme.ts`).
- Island props are serialized into the page. Plain data only, and not much of
  it.

**React**

- No `useCallback`. React Compiler ready. `useMemo` only if measured.
- No `renderX()`. No two-line helpers. No extracting single-use code. Inline
  it.

**Content**

People cite this site. A number needs a source you can link, or it stays off
the page. Uncited "up to N%" is worse than silence. Reviewers catch it.

Content pages are `.mdx`. JSX passed to a component as a prop is written as a
named slot (`<Button slot="cta">`), on one line.

**TypeScript**

`@/` alias for `src`. Strict. Named exports. No explicit return types.

## Working here

`pnpm dev` serves on :4321. Check whether one is already running first. Leave
it up. `pnpm build && pnpm start` runs the production build (Node adapter
locally, Vercel adapter when `VERCEL` is set).

## Gotchas

- `mermaid-isomorphic` is patched. Check `patches/`.
- `import Icon from "./icon.svg?svgr"` is a React component. `.mdx?raw` gives
  raw source. `.mdx` files outside `src/content`
  compile to React components (`plugins/react-mdx.ts`).
- Links and images: `@/lib/link` and `@/lib/image`.
- `vercel.json` sources match literally, and every page URL gets its trailing
  slash before a rewrite runs. A rule with `:params`, a rewrite or a header
  rule ends in `{/}?` so that both forms match. A relative link in content
  (`./queries`) is relative to the file, not to the page's URL.
- The first matching redirect wins. `plugins/redirects.test.ts` fails when a
  rule can never run; `test/e2e/links.spec.ts` (CI, or `CHECK_LINKS=1` against
  `pnpm start`) fails on any internal link or redirect that ends on a 404 or a
  missing anchor.
- `prebuild` fetches GitHub stats and syncs the landing schema and working
  groups. Cold build needs network.
- Search is Pagefind, indexed after the build (`postbuild`). In dev it serves
  the index from the last build.
