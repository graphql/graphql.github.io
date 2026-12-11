# Moving graphql.org from Next.js and Nextra to Astro

A proposal with a working branch behind it. This note is the case for it: why
change, what was measured, what it costs, and what is still unverified.

## In short

graphql.org is a content site: about 950 pages of documentation, blog posts
and conference material, with a handful of interactive pieces. It is built
with Next.js 14 and Nextra 3, which serve every one of those pages as a React
application.

The branch rebuilds the same site with [Astro](https://astro.build) 7. The
content files, the React components, the Tailwind setup, the URLs and the
design are the ones we have today. What changes is the tool that turns them
into pages: Astro renders everything to HTML at build time and sends
JavaScript only for the parts of a page that are interactive.

Three reasons to do it now:

1. **The current stack has stopped moving.** Next.js 14 is on Vercel's list of
   [unsupported versions](https://nextjs.org/support-policy). Nextra 3 had its
   last release, 3.3.1, in
   [December 2024](https://registry.npmjs.org/nextra). We carry three patches
   against our dependencies to keep it working.
2. **Upgrading in place is a rewrite of the same parts.** Nextra 4 runs on the
   App Router only, drops `theme.config` and replaces the search
   ([migration guide](https://the-guild.dev/blog/nextra-4)). Every content
   page, the docs layout and the search would be ported either way. The
   question is what to port them to.
3. **The result is a lighter, faster site that is cheaper to build.** Measured
   on this branch against the current `source` branch:

|                                                                         | Today                | Branch                |
| ----------------------------------------------------------------------- | -------------------- | --------------------- |
| Cold production build                                                   | 164 s                | 102 s                 |
| JavaScript a page downloads when it opens (average of 22 pages, Brotli) | 379 kB               | 164 kB                |
| Lighthouse performance score, mobile (8 pages)                          | 74 to 100, median 98 | 78 to 100, median 100 |
| Total blocking time (median of those pages)                             | 101 ms               | 31 ms                 |
| Time to interactive (median of those pages)                             | 7.7 s                | 5.1 s                 |
| Dev server, first render of the landing page                            | 14.6 s               | 5.4 s                 |
| Patches against dependencies                                            | 3                    | 1                     |

Nothing here is a claim about real visitors yet. These are lab measurements on
one machine; the method is below and the scripts are in
[`benchmarks/`](../benchmarks).

The same case on one page, with charts:
[`astro-migration/summary.pdf`](./astro-migration/summary.pdf), also
[as an image](./astro-migration/summary.png). `benchmarks/summary.ts` draws it
from the result files.

![The headline numbers and two charts from the summary](./astro-migration/overview.png)

## Why change anything

### The stack we are on

| Piece                     | Version              | State                                                                                                                                                                            |
| ------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js                   | 14.2.35              | [Unsupported](https://nextjs.org/support-policy) since the 14 line left maintenance. Current is 16.                                                                              |
| Nextra, nextra-theme-docs | 3.3.1                | Last 3.x release, [24 Dec 2024](https://registry.npmjs.org/nextra). Current is 4.                                                                                                |
| Routers                   | Pages **and** App    | Content pages run on the Pages Router through Nextra; everything else (community, resources, conference, GraphQL Day) runs on the App Router. Two root layouts, two font setups. |
| Patches                   | 3                    | `nextra`, `nextra-theme-docs`, `mermaid-isomorphic`.                                                                                                                             |
| Bundler config            | custom webpack, Less | Next.js 16 builds with Turbopack and [fails on a custom webpack config](https://nextjs.org/docs/app/guides/upgrading/version-16) unless `--webpack` is passed.                   |

Three things in the repository today that show the cost of this:

- **The patches.** `patches/nextra.patch` comments Mermaid out of Nextra's
  compiled output, swaps a router import, and adds
  `|| metaKey === 'conf'` to its page validation under a comment that reads
  `// workaround`. `patches/nextra-theme-docs.patch` re-exports the theme's
  private hooks so our own sidebar and table of contents can use them. Each
  one edits a dependency's `dist/` folder and has to be redone on every
  upgrade.
- **Two routers that drift apart.** Analytics is the clearest case. The
  `gtag` script is loaded by the App Router layout (`src/app/layout.tsx`).
  The Pages Router side (`src/pages/_app.tsx`) only registers a handler that
  calls `window.gtag` on navigation, and never loads the script. So the
  landing page, Learn and the blog are not counted. That looks like an
  accident of the split, not a decision.
- **A sitemap that is configured but not served.** `next-sitemap` runs after
  every build, yet `https://graphql.org/sitemap.xml` and
  `https://graphql.org/robots.txt` both answer 404 (checked 1 December 2026).

None of these is hard to fix on its own. They are what a site looks like when
the framework underneath it has two halves and can no longer be upgraded
without a rewrite.

### Staying on Next.js means porting the content half anyway

The supported path is Next.js 16 with Nextra 4. According to the
[Nextra 4 migration guide](https://the-guild.dev/blog/nextra-4), that means:

- moving every MDX page from the Pages Router to the App Router;
- replacing `theme.config.tsx` with layout props;
- replacing FlexSearch with Pagefind;
- redoing our patches against new internals;
- moving to React 19, and off `next-with-less` and the custom webpack rules.

That is the same list of work as this branch, with one difference in where it
lands. Nextra 4's own release line is not healthy at the moment: the last
published version is 4.6.1 from
[December 2025](https://registry.npmjs.org/nextra); an open issue says the
[release workflow has been failing](https://github.com/shuding/nextra/issues/5010)
since then; and there are open reports of
[builds failing on Next.js 16.2.5 and later](https://github.com/shuding/nextra/issues/5003)
and of
[search indexing finding no pages on 16.3.8](https://github.com/shuding/nextra/issues/5060).

### Why Astro

- **It fits the shape of the site.** Pages are HTML. A component gets
  JavaScript only when a page marks it as interactive (`client:visible`,
  `client:paint`). Everything else on the page costs the visitor nothing.
- **It keeps what we have.** The React components run unchanged, on the
  server for every page and in the browser for the interactive ones. MDX,
  remark and rehype plugins, Tailwind and Shiki all carry over.
- **It is one system.** Content pages and hand-built pages share the same
  layouts, head and fonts. There is no second router to keep in step.
- **It leaves more doors open.** The output is HTML files and one
  server function, and Astro maintains adapters for four platforms. Next.js 14
  can still be hosted in three places. The site stays on Vercel either way;
  what was tested, and what was not, is under
  [Where it can run](#where-it-can-run).
- **It is where comparable sites have gone.**
  [Cloudflare's developer documentation](https://github.com/cloudflare/cloudflare-docs),
  [Express.js](https://github.com/expressjs/expressjs.com) and
  [Mocha](https://github.com/mochajs/mocha/tree/HEAD/docs) build with Astro 7,
  as does [The Guild's own website](https://github.com/the-guild-org/website).
- **The field data points the same way**, with a caveat. In the HTTP Archive's
  October 2026 data, 72.2% of origins built with Astro pass Core Web Vitals on
  mobile (38,350 of 53,101), against 37.2% for Next.js (154,449 of 414,664)
  and 67.5% for Nextra (52 of 77)
  ([data](https://cdn.httparchive.org/v1/cwv?technology=Astro,Next.js,Docusaurus,VitePress,Gatsby,Nuxt.js,Hugo,Eleventy,Starlight,VuePress,Nextra&geo=ALL&rank=ALL&start=latest)).
  That says as much about the kind of site each tool is used for as about the
  tools, which is why the numbers that matter are the ones measured on our
  own pages below.

## What changes and what does not

| Area          | Today                                         | On the branch                                                                                          |
| ------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Content       | MDX in `src/pages/`, ordered by `_meta` files | The same files in `src/content/`, same paths, same `_meta` files                                       |
| Components    | React 18                                      | The same components on React 19                                                                        |
| Styling       | Tailwind 3, one Less file                     | Tailwind 3, same config; no Less                                                                       |
| Code blocks   | Shiki 1.29.2 through Nextra                   | Shiki 1.29.2 and `rehype-pretty-code`, the versions Nextra 3 used, so the markup is identical          |
| Social images | `next/og`                                     | `@vercel/og` 0.6.3, the renderer Next.js 14 bundles                                                    |
| Images        | `next/image` and Vercel's optimizer           | `@/lib/image` and the same Vercel optimizer, same sizes and blur-up previews                           |
| Search        | FlexSearch, built by Nextra                   | [Pagefind](https://pagefind.app), behind the same search box                                           |
| Navigation    | Client-side routing                           | Ordinary page loads, prefetched on hover                                                               |
| Routing       | Pages Router and App Router                   | One: `src/pages/`                                                                                      |
| Hosting       | Vercel                                        | Vercel; redirects, proxies and headers still live in `vercel.json`, which now also names the framework |
| Commands      | `pnpm dev`, `pnpm build`, `pnpm start`        | The same three                                                                                         |
| Patches       | 3                                             | 1 (`mermaid-isomorphic`)                                                                               |
| Sitemap, RSS  | `next-sitemap` (not served), `/blog/rss.xml`  | `/sitemap.xml` with 942 URLs, `/blog/rss.xml`                                                          |

For someone writing a blog post or fixing a Learn page, the change is the
folder name. For someone writing components, the one new idea is the island:
a component is static HTML unless a page gives it a `client:*` directive. The
rules are in [`CLAUDE.md`](../CLAUDE.md) and
[`CONTRIBUTING.md`](../CONTRIBUTING.md).

### Where it can run

Nothing about hosting changes with this branch. What changes is what would be
possible, so that was tried.

| Host                         | Today (Next.js 14)                                                                                                                                                                                                                          | Branch (Astro 7)                                                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vercel                       | Yes                                                                                                                                                                                                                                         | Yes                                                                                                                                                                              |
| A Node server                | Yes, all of it: [`next start`](https://nextjs.org/docs/app/guides/self-hosting) applies the redirects and proxies itself                                                                                                                    | Pages, images and endpoints (`pnpm start`). Pattern redirects and the two proxies are rules that Vercel applies; see [What it costs](#what-it-costs)                             |
| Netlify                      | Through [Netlify's adapter](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/), which supports Next.js from 13.5                                                                                            | Built with Astro's adapter after changing one line of `astro.config.ts`. The build wrote 97 of our redirects to `_redirects`                                                     |
| Cloudflare                   | No: [OpenNext](https://opennext.js.org/cloudflare) no longer supports Next.js 14                                                                                                                                                            | Not as it is. The build fails: the code that prepares images uses Sharp, which Cloudflare's runtime does not have                                                                |
| Static hosts (GitHub Pages…) | No: a [static export](https://nextjs.org/docs/14/app/building-your-application/deploying/static-exports) supports neither redirects, rewrites, headers, the default image optimizer nor dynamic routes with a fallback, and we use all five | The pages already are plain files. Three endpoints, image resizing and the rules in `vercel.json` still need a server ([how to remove that](./AfterAstroMigration.md#5-hosting)) |

What follows from that, and what does not:

- **More options, yes.** Astro maintains
  [adapters for Node.js, Netlify, Vercel and Cloudflare](https://docs.astro.build/en/guides/on-demand-rendering/)
  and has [deploy guides](https://docs.astro.build/en/guides/deploy/) for 35
  hosts.
- **Cheaper, not shown.** What hosting costs depends on the plan the
  Foundation is on, which this note does not know. The part that was measured
  is the build: 38% less time and 30% less memory.
- **Faster, not shown.** Both builds serve prerendered HTML from the same
  CDN, and no other host was measured.
- **What ties the site to Vercel is the same before and after:** 139
  redirects, two proxies to another origin and a CORS rule in `vercel.json`,
  and the image optimizer. They would have to be translated for any other
  host. Netlify's redirects
  [do not support status 307](https://docs.netlify.com/manage/routing/redirects/redirect-options/),
  and Cloudflare's
  [cannot proxy to another origin](https://developers.cloudflare.com/workers/static-assets/redirects/).
- **Size matters on some hosts.** The site deploys as 744 MB in about 2,700
  files, the largest 22 MiB. That is under
  [GitHub Pages' 1 GB](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
  and
  [Cloudflare's 25 MiB per file](https://developers.cloudflare.com/workers/platform/limits/),
  and over
  [Azure Static Web Apps' 500 MB](https://learn.microsoft.com/en-us/azure/static-web-apps/quotas).

## Measurements

Both builds were measured on the same machine (Apple M2, 8 cores, 24 GB) with
the same Node.js (26.13.1), from the same committed data: the current site at
`57c6f6e9` (`source` when the branch was cut, 1 December 2026) and the branch
at its head. The branch was later rebased onto `source` at `4152af78`
(12 December 2026), and the comparisons of pages, addresses and links under
"Is it the same site?" were run again there, with the same results; the
numbers below them are from that run.
Everything can be rerun with the scripts in [`benchmarks/`](../benchmarks);
the raw output is in [`benchmarks/results/`](../benchmarks/results), and the
tables below are printed from it by `benchmarks/report.ts`.

### Build

|             | Next.js 14 + Nextra 3 | Astro 7 | Change |
| ----------- | --------------------- | ------- | ------ |
| Wall clock  | 163.6 s               | 102.2 s | −38%   |
| CPU time    | 732 s                 | 463 s   | −37%   |
| Peak memory | 3890 MB               | 2730 MB | −30%   |

Three cold builds each, alternating between the two so that both see the same
machine, with output and caches deleted before every run
(`benchmarks/build-time.sh`). Both render the same pages and the same 539
social images from the same data. The data sync that runs before a build
talks to GitHub and Sched and is the same code on both, so it is not included.
The Astro build also renders ahead of time 20 session pages that the current
site renders on request.

### What a page downloads

| Page                                           | JavaScript on load   | JavaScript after scrolling | HTML              | Everything after scrolling |
| ---------------------------------------------- | -------------------- | -------------------------- | ----------------- | -------------------------- |
| `/`                                            | 319 → 191            | 565 → 380                  | 38 → 45           | 4,209 → 3,949              |
| `/learn/`                                      | 343 → 193            | 379 → 193                  | 15 → 27           | 1,266 → 1,157              |
| `/learn/queries/`                              | 541 → 373            | 592 → 373                  | 17 → 24           | 1,407 → 1,190              |
| `/learn/federation/`                           | 341 → 192            | 420 → 192                  | 17 → 22           | 1,459 → 1,007              |
| `/faq/`                                        | 323 → 195            | 343 → 195                  | 19 → 22           | 1,155 → 1,007              |
| `/blog/`                                       | 327 → 197            | 659 → 197                  | 16 → 21           | 1,857 → 1,391              |
| `/blog/2026-06-15-introducing-graphql-js-v17/` | 317 → 194            | 368 → 194                  | 14 → 18           | 1,176 → 1,002              |
| `/community/tools-and-libraries/`              | 337 → 200            | 370 → 200                  | 130 → 93          | 3,626 → 1,084              |
| `/community/events/`                           | 367 → 195            | 385 → 250                  | 49 → 35           | 2,003 → 1,343              |
| `/community/team/`                             | 367 → 191            | 385 → 191                  | 18 → 14           | 1,773 → 1,052              |
| `/resources/`                                  | 378 → 191            | 446 → 195                  | 22 → 18           | 2,084 → 1,149              |
| `/resources/frontend/`                         | 421 → 197            | 439 → 197                  | 22 → 17           | 2,101 → 1,177              |
| `/ai/`                                         | 389 → 198            | 603 → 378                  | 26 → 24           | 2,376 → 1,575              |
| `/conf/2026/`                                  | 436 → 75             | 454 → 123                  | 40 → 36           | 5,499 → 4,982              |
| `/conf/2026/schedule/`                         | 441 → 161            | 467 → 201                  | 60 → 59           | 5,084 → 3,125              |
| `/conf/2026/speakers/`                         | 444 → 70             | 462 → 110                  | 41 → 35           | 4,736 → 3,559              |
| `/conf/2025/`                                  | 431 → 77             | 446 → 123                  | 38 → 33           | 15,740 → 15,235            |
| `/conf/2024/`                                  | 337 → 72             | 343 → 72                   | 35 → 24           | 2,359 → 1,909              |
| `/conf/2023/`                                  | 355 → 72             | 358 → 72                   | 22 → 19           | 2,612 → 2,030              |
| `/day/`                                        | 407 → 122            | 417 → 124                  | 15 → 14           | 1,670 → 1,164              |
| `/day/2026/paris/`                             | 404 → 70             | 411 → 123                  | 25 → 22           | 3,724 → 3,248              |
| `/brand/`                                      | 318 → 192            | 343 → 199                  | 12 → 16           | 1,220 → 1,077              |
| **Average of 22**                              | **379 → 164** (−57%) | **439 → 195** (−56%)       | **31 → 29** (−8%) | **3,143 → 2,473** (−21%)   |

Each page was loaded with an empty cache, measured, then scrolled to the
bottom and measured again (`benchmarks/page-weight.ts`). Sizes are the
response bodies compressed here with Brotli, because the two local servers
compress differently and production serves both through the same CDN.

- Images, fonts and CSS are the same files on both builds. The difference is
  JavaScript: on average a page asks for 164 kB of it instead of 379 kB
  before any scrolling.
- Content pages still hydrate the navigation, the search box and the theme
  switch, so they sit near 190 kB. Conference pages need less and sit near
  75 kB.
- HTML is a few kB larger on content pages, where the island runtime and the
  styles of a section are inline, and smaller elsewhere.
- Tools and Libraries is the outlier. On the current site, scrolling it
  triggers 42 background requests for React payloads of linked pages: 2.3 MB
  compressed, 49.8 MB uncompressed. On the branch there are none, and the
  page goes from 3.6 MB to 1.1 MB.
- Two things weigh on both builds and have nothing to do with the framework:
  a 602 kB decorative image in the footer of every page, and a 658 kB one in
  the landing page hero. Re-encoding them is a small, separate change.

### Lighthouse

| Page                                           | Performance score | First contentful paint (s) | Largest contentful paint (s) | Total blocking time (ms) | Speed index (s) | Time to interactive (s) |
| ---------------------------------------------- | ----------------- | -------------------------- | ---------------------------- | ------------------------ | --------------- | ----------------------- |
| `/`                                            | 75 → 100          | 1.20 → 1.35                | 11.55 → 1.35                 | 83 → 0                   | 2.03 → 2.26     | 11.94 → 1.35            |
| `/learn/queries/`                              | 98 → 100          | 1.20 → 1.20                | 1.20 → 1.20                  | 155 → 35                 | 2.16 → 1.77     | 6.01 → 3.39             |
| `/blog/2026-06-15-introducing-graphql-js-v17/` | 100 → 100         | 1.05 → 1.20                | 1.05 → 1.20                  | 54 → 0                   | 1.46 → 1.43     | 4.61 → 1.20             |
| `/community/tools-and-libraries/`              | 82 → 100          | 1.51 → 1.50                | 1.51 → 1.50                  | 707 → 8                  | 1.89 → 1.50     | 6.26 → 4.47             |
| `/resources/`                                  | 100 → 100         | 1.35 → 1.20                | 1.35 → 1.20                  | 63 → 46                  | 1.82 → 1.39     | 7.65 → 6.36             |
| `/conf/2026/`                                  | 74 → 78           | 1.35 → 1.20                | 17.71 → 6.00                 | 119 → 30                 | 1.35 → 1.20     | 18.53 → 8.76            |
| `/conf/2026/schedule/`                         | 98 → 100          | 1.50 → 1.35                | 1.50 → 1.35                  | 144 → 44                 | 1.68 → 1.35     | 9.16 → 7.35             |
| `/day/`                                        | 100 → 100         | 1.50 → 1.35                | 1.50 → 1.35                  | 28 → 33                  | 1.50 → 1.35     | 7.80 → 5.70             |

Lighthouse ran five times per page with its default mobile profile (simulated
slow 4G, CPU slowed 4×), through the same compressing proxy for both builds.
The table shows the median; the result files keep every run.

- **Scores** are equal or higher on all eight pages.
- **Blocking time and time to interactive** are where the builds differ
  most, and they follow from the JavaScript numbers above. Tools and
  Libraries goes from 707 ms of blocking time to 8 ms.
- **First paint** is within one network round trip (0.15 s in Lighthouse's
  model) either way: earlier on four pages, the same on two, later on two.
  The two that are later, the landing page and the blog post, have HTML that
  is a few kB larger on the branch.
- **Largest paint on the landing page** needs a caveat. The largest element
  above the fold is a decorative 658 kB image that fades in. On the current
  site it appears after React has hydrated, and Lighthouse times the page by
  it (11.6, 15.4, 11.6, 11.6, 11.6 s across the five runs). On the branch a
  small inline script reveals it as soon as it has loaded, and in these runs
  Lighthouse timed the page by the headline instead (1.3, 1.4, 1.4, 1.4,
  1.4 s). On an earlier build of the branch it still picked the image in
  three runs of five, at about 11.5 s. The image is equally heavy on both;
  re-encoding it would settle the number on either stack. Speed index on that
  page is slightly worse on the branch.
- **Largest paint on the conference home page** is the hero photo on both
  builds. It has no `sizes` attribute, so a phone asks for the 3,840-pixel
  version. Lighthouse puts it at 17.7, 17.2, 17.7, 17.7, 17.2 s on the
  current site and 6.0, 3.1, 15.2, 3.1, 15.2 s on the branch, where the
  result depends on the run. That is one attribute to add, on either stack.
  The schedule page shows the same run-to-run effect on a smaller scale
  (1.4, 2.9, 1.4, 2.9, 1.4 s on the branch).

One thing we learned on the way is worth knowing if you write islands. Astro's
stock `client:load` and `client:idle` start fetching a component's code while
the stylesheet is still downloading, and module scripts are fetched at high
priority. With them the branch painted later than the current site in this
test. The branch uses its own directive, `client:paint`
([`plugins/client-paint-directive.ts`](../plugins/client-paint-directive.ts)):
hydrate once the page has finished painting, or as soon as the visitor moves
the pointer, touches the page or presses a key.

### Dev server

|                                      | Next.js 14 + Nextra 3 | Astro 7 |
| ------------------------------------ | --------------------- | ------- |
| Server answers                       | 8.98 s                | 6.13 s  |
| First request for `/`                | 14.64 s               | 5.44 s  |
| Second request for `/`               | 0.04 s                | 0.03 s  |
| First request for `/learn/queries/`  | 2.27 s                | 0.27 s  |
| Second request for `/learn/queries/` | 0.02 s                | 0.03 s  |
| First request for `/conf/2026/`      | 1.77 s                | 0.65 s  |
| Second request for `/conf/2026/`     | 0.04 s                | 0.02 s  |

`pnpm dev` started three times from cold caches (`benchmarks/dev-startup.ts`).
The first request for a page includes compiling it.

### Dependencies

|                        | Today  | Branch |
| ---------------------- | ------ | ------ |
| Direct dependencies    | 102    | 114    |
| Packages installed     | 1,444  | 1,585  |
| `node_modules` on disk | 979 MB | 1.1 GB |
| Patches                | 3      | 1      |

The dependency tree is larger, not smaller. Astro brings two adapters (Vercel
for production, Node for `pnpm start`), a type checker and Pagefind; fourteen
packages left with Next.js and Nextra. The tools used for these measurements
are not part of it: they install separately into `benchmarks/`.

## Is it the same site?

The brief for the branch was "the same site, or better", and it was checked
rather than assumed.

**Pixels.** `benchmarks/visual-diff.ts` takes a full-page screenshot of each
build after scrolling through the page, and compares the two pixel by pixel.
For 22 pages, at desktop and mobile widths, in light and dark mode (88 pairs):

- 78 pairs have exactly the same page height, and 46 differ in fewer than
  0.1% of their pixels (29 are identical to the pixel). Every Learn, blog,
  FAQ, resources and team page is in that group.
- The rest differ for reasons that are not the port:
  - `/conf/2023/` and `/conf/2024/` show three sessions picked at random at
    build time, on both builds.
  - `/day/`, the GraphQL Day city pages, `/community/events/` and the
    conference pages have photo strips, marquees and a WebGL map that are
    caught at a different moment in each screenshot. The diagram on the
    landing page is animated too.
  - `/community/tools-and-libraries/` lists libraries with the same number
    of stars in a different order. On the current site that order changes
    from build to build, because the glob that finds the files does not
    return them in a stable order (of twelve runs in a row, eleven returned
    a different order from the first). The branch sorts them.
  - `/brand/` is 56 pixels taller: a heading that overlapped the row of logos
    below it no longer does.

**Pages and metadata.** `benchmarks/head-diff.ts` requested all 942 pages in
the new sitemap from both builds and compared the status, the URL each ends
up at, `<title>`, the canonical link, `<h1>`, the description, `robots`, and
the Open Graph and Twitter tags. All 942 match in every field. It also
compared the ids of the headings on each page, which is what a link ending in
`#fields` points at: every id the current site has is there on the branch.
(The branch adds one, on the title of 65 pages.)

**Every path.** `benchmarks/route-diff.ts` does not trust a sitemap. It takes
its list from the current site's own build: all 942 pages with and without a
trailing slash, the 543 generated images and feeds, the 724 files in
`public/`, the three endpoints, and the source of every redirect and proxy
rule in `vercel.json`, 3,436 requests in all. It follows each one to where it
ends, on the current build and on the branch as Vercel would route it, and
compares status, final address, content type and, for files, the bytes.

2,873 requests end in the same place. The other 563:

- **539 social images** moved from `…/opengraph-image` to
  `…/opengraph-image.png`. The old address redirects to the new one.
- **10 requests for a conference session or speaker that does not exist**
  answer 404. Today they answer 500.
- **4 exist only as rules.** `/conf/attendee/…` answers 404 on both (the rule
  is broken today), and `/conf/gallery/` reaches the same photo album through
  a slightly different hop.
- **3 are files the current site does not have:** `/sitemap.xml`,
  `/404.html`, and `index.html` behind a page's address.
- **7 are cosmetic:** the two feeds name their generator and build date,
  `favicon.ico` gets a different but equivalent content type (twice),
  `/day/2026` redirects from a rule instead of from the page (with and
  without the slash), and `//learn/` is served where it used to redirect to
  `/learn/`.

The same requests, without the files in `public/`, were then made to
graphql.org itself instead of a local build of it: 2,712 requests, of which
2,149 end in the same place. The differences are the same groups, plus three
addresses that answer 200 on the live site and 404 on the branch
(`/_meta/`, `/learn/_meta/` and `/500/`, none of them a page).

"As Vercel would route it" needs explaining. The local Node server cannot
stand in for production here, because pattern redirects, the two proxies and
the CORS rule are applied by Vercel, not by the site. So the branch was built
for Vercel (`VERCEL=1`), and `benchmarks/vercel-emulator.ts` served the result
through the routing table that `vercel build` would produce: the adapter's
routes merged with `vercel.json` by Vercel's own
[`@vercel/routing-utils`](https://github.com/vercel/vercel/tree/main/packages/routing-utils).
It is an emulation, and what it cannot prove is listed under "Not yet
verified".

This check paid for itself. It found five things that every earlier check had
missed, all fixed on the branch:

- The public demo API at `/graphql`, the `/swapi-graphql` proxy and their CORS
  headers would have answered 404. Their rules matched the address without a
  trailing slash, and Astro's adapter adds the slash before they run.
- For the same reason, `/foundation/…/` and `/graphql-js/…/` with a trailing
  slash would have answered 404 instead of redirecting.
- The 539 old social image addresses had no redirect.
- Relative links in four content pages (`./requirements`) pointed one folder
  too deep.
- The sitemap listed 113 speaker pages at an address that redirects.

**Links.** `benchmarks/link-check.ts` follows every internal link on every
page. The branch has the same 11 broken links as the current site, no more and
no fewer; they are listed in
[what to do after](./AfterAstroMigration.md#links-that-lead-nowhere).

**Tests.** The 117 unit tests pass. Of the 56 end-to-end tests, 53 pass on
both builds and the same three fail on both; they are tests of the events
page that also fail on `source`. Two tests assumed a page is interactive the
instant it has loaded; they now wait for that explicitly.

**What is deliberately different.**

- The site now serves `/sitemap.xml` (942 URLs). Today that URL is a 404.
- Generated social images have a `.png` extension. The old addresses
  redirect.
- Nextra's `_meta` files are no longer reachable as pages (`/learn/_meta/`
  answers 200 today).
- Search is Pagefind.
- Twenty 2023 session pages that had no speaker are now built ahead of time;
  an unknown session ID answers 404 where it used to answer 500.
- Interactive pieces come alive at a different moment: at the top of a page,
  once it has finished painting or the visitor touches it; below the fold,
  when they scroll into view. Before, everything hydrated at once when the
  JavaScript had loaded.
- Photos show the same blurred preview while they load. The previews are
  generated at build time by a small plugin instead of by `next/image`.
- Analytics is exactly where it was (see the open questions below).

## What it costs

This is not free, and some of it is permanent.

- **A large diff.** 733 files: 272 moved, 210 changed, 187 added, 64 deleted.
  Leaving out the lockfile and the benchmarks it is about 10,500 lines added
  and 5,600 removed. A quarter of the files (190) change by six lines or
  fewer, mostly an import (`next/link` to `@/lib/link`).
- **Code we now own.** Nextra did things for us that the repository now does
  itself: about 1,100 lines in `plugins/` (the page map built from `_meta`
  files, the Markdown pipeline, sitemap, redirects, the local image
  optimizer) and about 1,300 in `src/components/docs/` (callouts, tabs, code
  blocks, and `normalizePages` copied from Nextra 3.3.1 so `_meta` files keep
  their meaning). That replaces patches against someone else's build output
  with ordinary source files, but it is more source.
- **Islands are separate React trees.** Context does not cross from one to
  another. State that several share (the mobile menu, the theme, the active
  heading) lives in small module-level stores. New interactive features have
  to be written with that in mind.
- **Page loads instead of client-side routing.** Moving between pages is a
  normal navigation, prefetched when a link is hovered or focused. Nothing
  persists across it.
- **Search ranks differently.** Pagefind and FlexSearch do not order results
  the same way. The search box, shortcuts and result layout are unchanged.
- **Astro's own risks.** It has one corporate owner:
  [Cloudflare bought the company in January 2026](https://blog.cloudflare.com/astro-joins-cloudflare/),
  with a stated commitment to keep it MIT-licensed and platform-neutral. It
  has shipped three major versions in nineteen months
  ([5](https://astro.build/blog/astro-5/), [6](https://astro.build/blog/astro-6/),
  [7](https://astro.build/blog/astro-7/)), so expect upgrade work about once a
  year. And because we use remark and rehype plugins, Markdown goes through
  the `unified` pipeline rather than
  [Astro 7's faster built-in processor](https://docs.astro.build/en/guides/upgrade-to/v7/).
- **No typed routes.** Next.js checked internal `href`s at build time
  (`typedRoutes`). Astro does not. `pnpm check:links` still checks the links
  in content.
- **The local server is no longer the whole site.** `next start` applied
  every redirect and proxy itself. `pnpm start` applies redirects for fixed
  addresses only, and always with status 301; pattern redirects, the two
  proxies and the CORS rule are applied by Vercel. To test those locally
  there is `benchmarks/vercel-emulator.ts`.
- **Addresses under `/_next/` stop existing.** They were never stable (they
  change with the file and with Next.js), but another site or an old link
  preview that points straight at one of our images there will lose it.

### Not yet verified

These need a Vercel preview deployment, which the fork does not have. One
command checks the first two against it:
`benchmarks/route-diff.ts --a https://graphql.org --b https://<preview>`.

- **`vercel.json` behind the Astro adapter.** Vercel's build
  [merges it](https://github.com/vercel/vercel/blob/main/packages/routing-utils/src/merge.ts)
  with the routes the adapter writes, and the emulator does the same with the
  same library. That is strong evidence, not a deployment. Vercel's Astro
  guide also says that rewriting paths in `vercel.json` is
  [not officially supported with Astro](https://vercel.com/docs/frameworks/frontend/astro),
  while its rewrite documentation says rewrites to
  [another origin work with every framework](https://vercel.com/docs/routing/rewrites);
  ours are all of the second kind.
- **The 113 speaker pages with a dot in their ID.** The adapter redirects
  `/conf/2025/speakers/jane.doe/` to the address without the slash, which is
  what Next.js does today, so these pages keep their address. Vercel then has
  to serve `jane.doe/index.html` for it. It does that for ordinary folders;
  we found no document or test that says so for a folder with a dot in its
  name.
- **Whether a redirect keeps the query string.** The emulator assumes it
  does.
- Vercel's image optimizer with the adapter's configuration (sizes, the one
  remote host). Locally a stand-in with the same interface was used.
- The three on-demand routes (`/og/`, `/api/contributors/`,
  `/social/meetup-banner/`) as a Vercel function. Locally they ran on Node.
- Anything about real visitors. Field data needs a deployment and a few
  weeks.

### Open questions for maintainers

- **Analytics on content pages.** The branch keeps today's behaviour exactly:
  `gtag` loads on community, resources and conference pages and not on the
  landing page, Learn or the blog. Turning it on everywhere is one condition
  in `src/layouts/base.astro`. It would add two third-party scripts to those
  pages, so it is a decision, not a fix to slip in.
- **`robots.txt`.** There is none today and the branch does not add one. With
  a sitemap now being served, a `robots.txt` that points to it would help
  crawlers find it.

## Alternatives considered

| Option                                                                                             | Why not                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stay on Next.js 14 and Nextra 3                                                                    | Unsupported framework, no upstream releases, three patches to carry.                                                                                                                     |
| Next.js 16 and Nextra 4                                                                            | The same porting work (see above), onto a docs framework with a stalled release line, and every page still ships and hydrates React.                                                     |
| Next.js 16 and [Fumadocs](https://fumadocs.dev/blog/v16)                                           | The strongest way to stay all-React, and actively maintained. It is a docs toolkit, so the landing, community and conference pages stay a separate app, and content pages still hydrate. |
| [Starlight](https://starlight.astro.build)                                                         | Astro's docs theme. Best field numbers of any tool in the HTTP Archive data, but theme-first: our design would be a set of overrides on top of it.                                       |
| [Docusaurus](https://docusaurus.io/blog/releases/3.10)                                             | A React single-page app with its own theme system; 3.10 is announced as the last 3.x release and 4 has no date.                                                                          |
| VitePress                                                                                          | Vue. Every interactive component would be rewritten.                                                                                                                                     |
| Hugo, Eleventy                                                                                     | Fast, but no MDX or React. The landing page, the editors and the conference pages would be rewritten.                                                                                    |
| [TanStack Start](https://tanstack.com/start/latest/docs/framework/react/guide/static-prerendering) | An application framework: full hydration, and no content layer. The Guild tried it for its own site before settling on Astro.                                                            |

## Rolling it out

1. Review on the fork.
2. Deploy a Vercel preview, run `benchmarks/route-diff.ts` against it and
   go through the rest of "Not yet verified" above.
3. Open the pull request against `graphql/graphql.github.io`. Content moved
   with `git mv`, so pull requests that touch MDX rebase onto it without
   conflicts in the text itself.
4. Merge. Vercel keeps the previous deployment, so going back is a rollback
   in the dashboard and a revert of one merge commit.

What comes after that, including the things this work found broken on the
site today, is in [After the Astro migration](./AfterAstroMigration.md).
