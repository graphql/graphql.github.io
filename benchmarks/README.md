# Benchmarks

Tools for comparing two builds of this site — in practice, the Next.js build
from before the move to Astro and the Astro build after it. Everything here
takes origins and directories as arguments, so the comparison can be repeated
by anyone on their own machine.

Results from the run that accompanied the migration are in
[`results/`](./results) and summarised in
[`notes/AstroMigration.md`](../notes/AstroMigration.md).

## Setting up

The measuring tools (Lighthouse, pixelmatch) are not dependencies of the site.
They install into this folder:

```sh
pnpm --dir benchmarks install --ignore-workspace
```

Scripts are run from the repository root, as shown below.

## The two builds

```sh
# "Before": the last commit on Next.js, in a separate clone.
git clone https://github.com/graphql/graphql.github.io before
cd before && git checkout 57c6f6e9 && pnpm install
pnpm exec next build && pnpm exec next start -p 3200

# "After": this branch.
pnpm install && pnpm build && PORT=4321 pnpm start
```

Use a full clone for "before", not a `git worktree`: Nextra reads commit dates
for the "Last updated" line and cannot do that from a worktree.

Both sides use the same Node.js version and the same committed data files; the
`prebuild` data sync is skipped on both (it talks to GitHub and Sched and is
the same code either way).

## What is measured, and how

| Script               | Measures                                                                                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build-time.sh`      | Cold production build: wall clock, CPU time, peak memory (`/usr/bin/time -l`). Output and caches are deleted before every run.                              |
| `page-weight.ts`     | Everything a browser downloads for a page, by resource type. Empty cache, then scrolled to the bottom so lazily loaded code and images count.               |
| `lighthouse.ts`      | Lighthouse performance category, default mobile settings (simulated slow 4G, 4× CPU slowdown). Median of N runs, all samples kept.                          |
| `dev-startup.ts`     | Dev server: time until it answers, and first and second response per route, from cold caches.                                                               |
| `visual-diff.ts`     | Full-page screenshots of both origins, desktop and mobile, light and dark, compared pixel by pixel. `first-diff.ts` and `crop.ts` help locate a difference. |
| `head-diff.ts`       | Status, title, `<h1>`, heading ids and the meta tags that search engines and link previews read, for every page in a sitemap, on both origins.              |
| `route-diff.ts`      | Where every path of the Next.js build ends up on two origins: pages with and without the trailing slash, generated images, `public/`, endpoints, redirects. |
| `link-check.ts`      | Every internal link on every page of one origin: targets that answer 404, and `#fragment`s that no element in the target carries.                           |
| `proxy.mjs`          | Not a measurement: a reverse proxy that applies the same Brotli/gzip to both servers.                                                                       |
| `vercel-emulator.ts` | Not a measurement: serves a `.vercel/output` folder through the routing table Vercel would build from it and `vercel.json`.                                 |

Things worth knowing when reading the numbers:

- **Compression.** `next start` gzips responses; the Astro Node server does
  not compress at all. In production both sit behind Vercel's CDN. So
  `page-weight.ts` ignores what the server sent and reports the size of each
  response body compressed here (Brotli quality 5 and gzip level 6), and
  Lighthouse is pointed at `proxy.mjs` in front of each server.
- **Images.** Both builds resize images on demand locally the way Vercel does
  in production (`/_next/image` and Astro's `/_image`, both Sharp).
- **Same-origin only.** `page-weight.ts` leaves out third-party requests
  (analytics, embeds); they are identical in both builds.
- **Lab, not field.** These are lab measurements on one machine. They say how
  much work each build asks of a browser, not what real visitors experience;
  field data would come from CrUX after a deployment.
- **Noise.** Lighthouse scores move by a few points between runs; that is why
  the median of several runs is reported and the samples are kept.
- **Timing a build deletes it.** `build-time.sh` and `dev-startup.ts` clear
  the build output and caches of the folder they run in. Rebuild before
  serving that folder again.
- **The proxy caches.** Like a CDN, `proxy.mjs` keeps every response in
  memory. Restart it after rebuilding a site, or it keeps serving the old
  pages. Load each page once before measuring so no run pays for compression.

## Running

```sh
# Page weight
pnpm exec tsx benchmarks/page-weight.ts --origin http://localhost:3200 --label next \
  --routes benchmarks/routes.txt --out benchmarks/results/page-weight-next.json
pnpm exec tsx benchmarks/page-weight.ts --origin http://127.0.0.1:4321 --label astro \
  --routes benchmarks/routes.txt --out benchmarks/results/page-weight-astro.json

# Lighthouse, through the compressing proxy
node benchmarks/proxy.mjs --target http://localhost:3200 --port 3201 &
node benchmarks/proxy.mjs --target http://127.0.0.1:4321 --port 4322 &
pnpm exec tsx benchmarks/lighthouse.ts --origin http://127.0.0.1:3201 --label next \
  --routes benchmarks/routes-lighthouse.txt --runs 5 --out benchmarks/results/lighthouse-next.json
pnpm exec tsx benchmarks/lighthouse.ts --origin http://127.0.0.1:4322 --label astro \
  --routes benchmarks/routes-lighthouse.txt --runs 5 --out benchmarks/results/lighthouse-astro.json

# Build time: cold builds, alternating so both see the same machine
for run in 1 2 3; do
  benchmarks/build-time.sh ../before next 1 benchmarks/results/build-time.tsv -- pnpm exec next build
  benchmarks/build-time.sh . astro 1 benchmarks/results/build-time.tsv -- pnpm exec astro build
done

# Dev server
pnpm exec tsx benchmarks/dev-startup.ts --cwd ../before --label next --port 3299 \
  --routes "/,/learn/queries/,/conf/2026/" --out benchmarks/results/dev-next.json \
  -- pnpm exec next dev -p 3299
pnpm exec tsx benchmarks/dev-startup.ts --cwd . --label astro --port 4399 \
  --routes "/,/learn/queries/,/conf/2026/" --out benchmarks/results/dev-astro.json \
  -- pnpm exec astro dev --port 4399

# The tables in notes/AstroMigration.md, from the files in results/
pnpm exec tsx benchmarks/report.ts

# Page metadata
pnpm exec tsx benchmarks/head-diff.ts --a http://localhost:3200 --b http://127.0.0.1:4321 \
  --sitemap http://127.0.0.1:4321/sitemap-index.xml --out benchmarks/results/head-diff.json

# Visual comparison
pnpm exec tsx benchmarks/visual-diff.ts --a http://localhost:3200 --b http://127.0.0.1:4321 \
  --routes benchmarks/routes.txt --out benchmarks/.out/visual

# Every path, against the branch as Vercel would route it (see below)
VERCEL=1 pnpm exec astro build
pnpm exec tsx benchmarks/vercel-emulator.ts --output .vercel/output --port 4330 \
  --functions http://127.0.0.1:4321 &
pnpm exec tsx benchmarks/route-diff.ts --next-build ../before --bodies \
  --a http://localhost:3200 --b http://127.0.0.1:4330 --out benchmarks/results/route-diff.json
pnpm exec tsx benchmarks/route-diff.ts --next-build ../before \
  --only "page,page without trailing slash,generated file,endpoint,redirect,rewrite,probe" \
  --concurrency 4 --a https://graphql.org --b http://127.0.0.1:4330 \
  --out benchmarks/results/route-diff-live.json

# Internal links
pnpm exec tsx benchmarks/link-check.ts --origin http://localhost:3200 \
  --sitemap http://127.0.0.1:4321/sitemap-index.xml --out benchmarks/results/links-next.json
pnpm exec tsx benchmarks/link-check.ts --origin http://127.0.0.1:4330 \
  --sitemap http://127.0.0.1:4321/sitemap-index.xml --out benchmarks/results/links-astro.json
```

## Paths, redirects and the Vercel emulator

`route-diff.ts` does not trust a sitemap. It reads the manifests of a
`next build` (`--next-build`) for every page and generated file, walks its
`public/` folder, takes every redirect and rewrite Next.js compiled from
`next.config.js` and `vercel.json`, and adds a few requests that test a rule
instead of a list (an unknown page, upper case, a query string, `index.html`).
Rules with parameters are tried with values real pages use and with one that
no page uses. Each request is followed to where it ends, on both origins.

The local Node server is not a fair stand-in for production here: pattern
redirects, the two proxies and the CORS headers exist only in `vercel.json`,
and Vercel applies them. `vercel-emulator.ts` fills that gap as far as it can
be filled offline. It builds the routing table the way `vercel build` does,
with Vercel's own `@vercel/routing-utils`, from the adapter's `config.json`
and `vercel.json`, and matches requests against it as the Build Output API
documents. It passes requests for functions to the Node build and fetches
external rewrites from their origin.

It is still an emulation. Its assumptions are listed at the top of the file;
the one that matters most is that Vercel serves `dir/index.html` for `/dir`
without a trailing slash, which the 113 speaker pages with a dot in their ID
rely on. Once a preview deployment exists, point `--b` at it and the
comparison is against the real thing.
