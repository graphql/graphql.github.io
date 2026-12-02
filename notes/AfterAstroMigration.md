# After the Astro migration

A working list of what to do once the move to Astro
([the case for it](./AstroMigration.md)) has landed. Most of it was found while
comparing the two builds path by path and page by page; some of it has nothing
to do with the migration and is broken on graphql.org today.

Every item says where the evidence is. Sizes are estimates: **S** is an hour or
two, **M** a day or two, **L** a week or more.

The order of the sections is the suggested order of work.

## 1. With the merge

Checks and chores that belong to the rollout itself.

| What                                        | Why                                                                                                                                                                                                                                                                                                       | Size |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| Run the path comparison against the preview | `pnpm exec tsx benchmarks/route-diff.ts --next-build <checkout of source, built> --a https://graphql.org --b https://<preview>` asks both for every page, generated image, endpoint, redirect and proxy the current site has. Until now the branch side was an emulation of Vercel's routing, not Vercel. | S    |
| Look at the 113 speaker pages with a dot    | `/conf/2025/speakers/jane.doe` is served without a trailing slash today, and Vercel's Astro adapter keeps it that way. Whether Vercel then finds `jane.doe/index.html` for that URL is the one thing no document or test we found confirms. The comparison above covers it.                               | S    |
| Check the three functions and the optimizer | `/og/`, `/api/contributors/`, `/social/meetup-banner/` and `/_vercel/image` ran locally on Node and on a stand-in for the optimizer.                                                                                                                                                                      | S    |
| Tell the authors of open pull requests      | 29 were open on 2 December 2026. Ten change content under `src/pages/`, which is now `src/content/` (same relative paths, moved with `git mv`, so a rebase follows them). Two change components that were edited (#2532, #2595). Ten are dependency updates that the bot will redo.                       | S    |
| Submit the sitemap                          | `/sitemap.xml` answers for the first time (941 URLs). Add it in Search Console, and see `robots.txt` below.                                                                                                                                                                                               | S    |
| Watch field data for a few weeks            | Everything measured so far is lab data. Core Web Vitals from real visitors (CrUX, or Vercel Speed Insights) are the numbers that count.                                                                                                                                                                   | S    |
| Decide what happens to `benchmarks/`        | It is useful for the next comparison (a Tailwind or Shiki upgrade, a redesign) and installs separately. It can also simply be deleted with these notes.                                                                                                                                                   | S    |
| Delete what Next.js left in `public/`       | `public/nextImageExportOptimizer/` (86 files) and `public/images/next-image-export-optimizer-hashes.json` are not referenced by anything in `src/`, `scripts/` or `plugins/`.                                                                                                                             | S    |

## 2. Broken on graphql.org today

None of these come from the migration; the branch keeps them as they are
unless noted. Each is small and can be fixed on `source` right now.

### Links that lead nowhere

`benchmarks/link-check.ts` follows every internal link on every page. On the
current site, 11 targets answer 404
([`links-next.json`](../benchmarks/results/links-next.json)):

| Link                                                      | On                                           | Cause                                                             |
| --------------------------------------------------------- | -------------------------------------------- | ----------------------------------------------------------------- |
| `/community/ambassadors/standards-of-excellence/`         | `/community/ambassadors/requirements/`       | The page is `standards`; the link says `standards-of-excellence`. |
| `/conf/2023/sponsor/`, `/conf/schedule/`                  | two 2023 blog posts                          | Pages that no longer exist.                                       |
| `/join/`, `/news/2019/03/12/…`                            | `/community/foundation/annual-reports/2019/` | Paths from the old foundation site.                               |
| `/tags/developer-experience/`                             | `/resources/`                                | No such tag.                                                      |
| `/learn/schema/)`                                         | a 2026 session page                          | A closing bracket inside the URL, from the schedule data.         |
| `/conf/2025/speakers/BoD/JRAF.org` and three more like it | speaker and session pages                    | Speaker bios with links written without `https://`.               |

The last two rows come from Sched data. One fix in the code that renders
descriptions and bios (treat `example.org/…` as external, stop a URL at a
bracket) covers them and whatever next year's data brings. **S**

### Links to a heading that is not there

The same crawl checks `#fragment` links against the HTML of the page they
point at. 388 of them point at an id that is not there; four patterns account
for almost all of them:

- **`/#speakers`**, on 348 conference pages: the "Speakers" item in the
  conference navigation points at the site's home page.
- **`…/resources/#contact`**, on 348 pages of the 2025 and 2026 conference
  sites: there is no `contact` anchor on the resources page.
- **`#faq`**, on about 340 session and speaker pages of 2025 and 2026: the
  navigation offers a FAQ link on pages that have no FAQ section.
- **About fifteen links in Learn, FAQ and blog posts** to headings that were
  renamed: `/learn/best-practices/#versioning`, `/learn/best-practices/#http`,
  `/learn/execution/#root-fields-resolvers`,
  `/learn/serving-over-http/#response`, `/code/#generic-tools`,
  `/community/developers/#the-graphql-working-group`, and others in the
  result file.

**S** for each pattern. To stop it recurring, run the crawl in CI (see
section 4).

### Redirects that do not do what they say

Found by `benchmarks/route-diff.ts`, which requests the source of every rule
in `vercel.json`.

| Rule                              | What happens                                                                                                                                                                                                                               | Fix                                                             | Size |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- | ---- |
| `/graphql-js/express-graphql`     | Ends on a 404 at `graphql-js.org/docs/express-graphql`. The rule that should catch it sits below `/graphql-js/:path*`, which matches first. `/docs/api-reference-express-graphql` lands on the right page only because it is listed first. | Move the rule above the wildcard.                               | S    |
| `/conf/attendee/:path*`           | 404. It is written as a redirect with `"statusCode": 200`, which Next.js refuses and Vercel does not treat as a proxy.                                                                                                                     | Make it a rewrite, or delete it if the attendee app is retired. | S    |
| `/conf/sponsor` → `/conf/partner` | `/conf/partner` does not exist.                                                                                                                                                                                                            | Point it at the current year, or delete.                        | S    |
| `/schedule/`, `/conf/speak/`      | Go to the 2025 conference.                                                                                                                                                                                                                 | See "one place for the current year" below.                     | S    |
| `/community` and `/community/`    | Each is listed twice with different targets; the first wins.                                                                                                                                                                               | Delete the second pair.                                         | S    |

### Other

| What                                          | Evidence                                                                                                                                                                                                                                                                                                                            | Size |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| Analytics is probably recording nothing       | The ID in the code is `UA-44373548-16`, a Universal Analytics property. Google [stopped processing data for those on 1 July 2023](https://support.google.com/analytics/answer/11583528). On top of that, the script is only loaded on community, resources and conference pages. Someone with access to the account should confirm. | S    |
| No `robots.txt`                               | `https://graphql.org/robots.txt` answers 404. With a sitemap now being served, a two-line `robots.txt` that names it helps crawlers find it.                                                                                                                                                                                        | S    |
| Three end-to-end tests fail on `source`       | All in `test/e2e/community-events.spec.ts`. They fail the same way on both builds, so CI is red for a reason nobody is looking at.                                                                                                                                                                                                  | S    |
| An unknown speaker or session ID answers 500  | `/conf/2025/speakers/nobody/` on the live site. Fixed by the branch (404).                                                                                                                                                                                                                                                          | done |
| `/sitemap.xml` answers 404                    | Fixed by the branch.                                                                                                                                                                                                                                                                                                                | done |
| Tools and Libraries changes order every build | Fixed by the branch (the file list is sorted).                                                                                                                                                                                                                                                                                      | done |

## 3. Speed: what is left on the table

The migration removed JavaScript. What weighs most on the pages now is the
same on both builds: images. Numbers are from
[`benchmarks/results/`](../benchmarks/results) and from the files in the
repository.

| What                                      | Evidence                                                                                                                                                                                                                                                                                                     | Size |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- |
| Re-encode two decorative images           | A 658 kB mask in the landing page hero and a 602 kB one in the footer of every page. The first is what Lighthouse times the landing page by (11.6 s largest paint on the current site).                                                                                                                      | S    |
| Give the conference hero photo a `sizes`  | Without it a phone downloads the 3,840-pixel version; largest paint on `/conf/2026/` is 17.7 s on the current site and 3 to 15 s on the branch.                                                                                                                                                              | S    |
| Stop fetching the mask images twice       | The hero mask and one `blur-bean` image are requested twice per page on both builds (CSS mask and `<img>`).                                                                                                                                                                                                  | S    |
| Shrink `/conf/2025/`                      | 15.2 MB after scrolling, six times the average page.                                                                                                                                                                                                                                                         | M    |
| Resize the photos in the repository       | 192 JPEGs make up 308 MB of the 744 MB the site deploys. The largest are 11 MB each (`conf/2024/gallery/images/hero1.jpg`, `hero2.jpg`); an 11 MB PNG and two 5 MB GIFs sit in blog posts. The optimizer serves smaller versions, but the originals are what it starts from, and what every clone downloads. | M    |
| Re-encode or move the two GraphiQL videos | `public/img/graphiql-light.mp4` (23 MB) and `graphiql-dark.mp4` (19 MB).                                                                                                                                                                                                                                     | S    |
| Remove duplicated files                   | `blur-bean.webp` (5.2 MB) exists in `conf/2025` and `conf/2026`; the event photos under `day/2026/components/gallery-strip` are copied in `(main)/community/events/gallery-strip` (same checksums).                                                                                                          | S    |
| Cache the generated social images         | 539 PNGs are drawn again on every build, although the conferences of 2023 to 2025 no longer change. Keeping them between builds, keyed by their inputs, would cut the build further.                                                                                                                         | M    |
| Take more JavaScript off content pages    | A Learn page still downloads about 190 kB for the navigation, the search box and the theme switch. The search code could load when the box is focused, and the navigation needs very little of React.                                                                                                        | M    |
| Slim the server function                  | It is about 100 MB unpacked in a local build; 67 MB of that is files from `src/` that the bundler traced in, most likely through the social image code.                                                                                                                                                      | M    |

## 4. Simpler code, now that it is one system

| What                                          | Why                                                                                                                                                                                                                                                                                              | Size |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- |
| Check links in CI                             | Next.js checked internal `href`s at build time (`typedRoutes`); Astro does not, and `pnpm check:links` only reads MDX. `benchmarks/link-check.ts` already crawls a built site; moved to `scripts/` it can fail the build on a new broken link.                                                   | S    |
| Test the redirects                            | `vercel.json` has 139 redirect rules and no test. A unit test that feeds each source through `plugins/redirects.ts` and checks that the target exists would have caught every row in the redirect table above.                                                                                   | S    |
| Keep the JavaScript budget                    | A check on the size of the built `_astro/*.js` per page type keeps the win from eroding.                                                                                                                                                                                                         | S    |
| One place for the current conference year     | The year is written in `package.json` (`sync-sched --year 2026`), in several redirects in `vercel.json` and in the navigation. Each new conference means finding them all; two were missed (see the redirect table).                                                                             | S    |
| Rename what still carries Next.js names       | `src/app/` is no longer a router, and `(main)` is a route group that means nothing to Astro. Folding these into `src/components/` or `src/sections/` removes a question every new contributor will ask.                                                                                          | M    |
| Retire the compatibility layer                | `@/lib/metadata`, `@/lib/dynamic`, `@/lib/image` and `@/lib/link` keep the interfaces of `next/*` so that most components only changed an import. They can become plain Astro one section at a time.                                                                                             | M    |
| Validate front matter                         | Content collections can check each page's front matter against a schema. Today a typo in `date` or `tags` shows up as a wrong page.                                                                                                                                                              | S    |
| Replace the copy of Nextra's `normalizePages` | About 1,300 lines in `src/components/docs/` exist so `_meta` files keep their exact meaning. A smaller navigation builder that covers what this site uses would do.                                                                                                                              | L    |
| Drop the last patch                           | `patches/mermaid-isomorphic.patch`.                                                                                                                                                                                                                                                              | M    |
| Make the local server follow every rule       | `pnpm start` applies fixed-path redirects only. Pattern redirects and the two proxies exist at Vercel's edge, and Astro answers 301 where `vercel.json` says 307. The emulator in `benchmarks/` covers this for testing; a small Node entry in front of Astro's handler would cover it for real. | M    |
| Report the status-code behaviour to Astro     | A configured redirect keeps its status only when its target is a known route (`computeRedirectStatus` in `astro/dist/core/redirects/render.js`). External targets always answer 301 on the Node adapter.                                                                                         | S    |

### Upgrades that were held back on purpose

The branch pins versions so that its output could be compared with the current
site pixel for pixel. Each of these is now an ordinary upgrade, and
`benchmarks/visual-diff.ts` will show what it changes.

| Package                     | Now            | Note                                                                                                                                            |
| --------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Shiki, `rehype-pretty-code` | 1.29.2, 0.14.0 | The versions Nextra 3 used. Moving to Astro's built-in highlighter would also let Markdown use Astro 7's faster processor instead of `unified`. |
| Tailwind CSS                | 3.4            | 4 is a config rewrite.                                                                                                                          |
| `@vercel/og`                | 0.6.3          | The renderer Next.js 14 bundled.                                                                                                                |
| ESLint                      | 8.57.1         | End of life; two update pull requests are open (#1918, #1920).                                                                                  |
| `@base-ui-components/react` | 1.0.0-rc.0     | Renamed to `@base-ui/react` at 1.0 (#2475).                                                                                                     |

## 5. Hosting

The site stays on Vercel. What the migration changes is how hard it would be
to leave, and what would still tie it there.

| What                                         | Why                                                                                                                                                                                                                                                                                                                                       | Size |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| Draw the per-page social cards at build time | `/og/?path=…&title=…` is the only endpoint ordinary pages depend on. Rendered at build like the conference cards, it leaves two endpoints, and neither is needed to serve a page.                                                                                                                                                         | M    |
| Make `/api/contributors/` static             | It reads one JSON file that is refreshed at build time. A static JSON file per project would do the same.                                                                                                                                                                                                                                 | S    |
| Move the meetup banner out of the site       | `/social/meetup-banner/` is a tool for organisers; `scripts/generate-social-banner.ts` already exists.                                                                                                                                                                                                                                    | S    |
| Own the demo API                             | `https://graphql.org/graphql` is a proxy to `swapi-graphql.netlify.app`. Tutorials all over the web point at it. It deserves an owner and a monitor.                                                                                                                                                                                      | M    |
| Keep `vercel.json` rewrites to other origins | Vercel's Astro guide says path rewrites in `vercel.json` are [not officially supported with Astro](https://vercel.com/docs/frameworks/frontend/astro); its rewrite documentation says rewrites to [external origins work with every framework](https://vercel.com/docs/routing/rewrites). Ours are the second kind. Do not add the first. | –    |

With the first three done the site would be static files plus redirect and
proxy rules, which is the form every host in the comparison in
[the migration note](./AstroMigration.md#where-it-can-run) accepts.

## 6. Decisions that are not ours to make

- **Analytics.** Replace the dead property, pick something lighter, or remove
  the script. And whether content pages should be counted at all.
- **Old asset URLs.** Addresses under `/_next/` (images that other sites or
  old social cards may have hot-linked) stop existing. They also changed on
  every Next.js upgrade, so nothing was done to keep them.
- **Client-side navigation.** Astro can animate between pages and keep state
  across them (`<ClientRouter />`). The branch uses plain page loads with
  prefetch on hover. Worth a look only if someone misses the old behaviour.
- **Where `client:paint` lives.** The directive is specific to nothing on this
  site and may be worth offering to Astro, or publishing.

## 7. Ideas, unrelated to the migration

Not measured, not urgent; written down so they are not lost.

- **Freeze past conferences.** 2023, 2024 and 2025 are about 500 pages and
  most of the 539 social images. As static snapshots they would no longer be
  rebuilt, type-checked or restyled by accident.
- **Markdown for agents.** `/llms.txt` exists. Serving each Learn page as
  Markdown next to its HTML (`/learn/queries.md`) is one endpoint in Astro.
- **Accessibility in CI.** Lighthouse was only run for performance. Its
  accessibility audits, or axe in the Playwright tests, cost little to add.
- **Stale pull requests.** Four open pull requests still target a layout from
  before the 2024 redesign (#1009, #1342, #1586, #1591). Close or port them.
