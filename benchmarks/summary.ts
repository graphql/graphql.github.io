/**
 * Draws the one-page summary of the comparison from the files in `results/`
 * and saves it as images and a PDF, for the pull request and for people who
 * will not read the whole note.
 *
 *   tsx benchmarks/summary.ts --out notes/astro-migration
 *
 * Writes `overview.png` (the headline numbers and the two main charts),
 * `summary.png` (everything) and `summary.pdf`. Numbers come from the
 * results; the sentences around them are in this file, so check them against
 * `notes/AstroMigration.md` when the results change.
 */
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { parseArgs } from "node:util"

import { chromium } from "playwright"

const { values } = parseArgs({
  options: {
    results: { type: "string", default: "benchmarks/results" },
    out: { type: "string", default: "notes/astro-migration" },
    fonts: { type: "string", default: "src/app/fonts" },
  },
})

const json = async (name: string) =>
  JSON.parse(await readFile(join(values.results, name), "utf8"))

interface Weight {
  route: string
  initial: Record<string, { brotli: number }>
  full: Record<string, { brotli: number }>
}
interface Lighthouse {
  route: string
  median: Record<string, number>
}

const [weightNext, weightAstro, lhNext, lhAstro, devNext, devAstro] =
  await Promise.all(
    [
      "page-weight-next.json",
      "page-weight-astro.json",
      "lighthouse-next.json",
      "lighthouse-astro.json",
      "dev-next.json",
      "dev-astro.json",
    ].map(json),
  )
const builds = (await readFile(join(values.results, "build-time.tsv"), "utf8"))
  .trim()
  .split("\n")
  .slice(1)
  .map(line => line.split("\t"))

const median = (numbers: number[]) => {
  const sorted = [...numbers].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}
const average = (numbers: number[]) =>
  numbers.reduce((sum, n) => sum + n, 0) / numbers.length
const pair = <T extends { route: string }>(a: T[], b: T[]) =>
  a.flatMap(x => {
    const y = b.find(candidate => candidate.route === x.route)
    return y ? [[x, y] as const] : []
  })
const change = (before: number, after: number) => {
  const percent = Math.round(((after - before) / before) * 100)
  return percent < 0 ? `−${-percent}%` : `+${percent}%`
}
const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

const build = (label: string, column: number) =>
  median(builds.filter(row => row[0] === label).map(row => Number(row[column])))

const weights = pair<Weight>(weightNext.results, weightAstro.results)
const kB = (entry: Weight, phase: "initial" | "full") =>
  (entry[phase].script?.brotli ?? 0) / 1024
const jsOnLoad = weights.map(
  ([a, b]) => [a.route, kB(a, "initial"), kB(b, "initial")] as const,
)
const jsScrolled = weights.map(
  ([a, b]) => [a.route, kB(a, "full"), kB(b, "full")] as const,
)
const lighthouse = pair<Lighthouse>(lhNext.results, lhAstro.results)
const metric = (name: string, scale = 1) =>
  lighthouse.map(
    ([a, b]) =>
      [a.route, a.median[name] / scale, b.median[name] / scale] as const,
  )
const dev = (data: {
  runs: { ready: number; pages: Record<string, { first: number }> }[]
}) => ({
  ready: median(data.runs.map(run => run.ready)) / 1000,
  pages: Object.fromEntries(
    Object.keys(data.runs[0].pages).map(page => [
      page,
      median(data.runs.map(run => run.pages[page].first)) / 1000,
    ]),
  ),
})
const devBefore = dev(devNext)
const devAfter = dev(devAstro)

const tbtBefore = median(lighthouse.map(([a]) => a.median.tbt))
const tbtAfter = median(lighthouse.map(([, b]) => b.median.tbt))
const jsBefore = average(jsOnLoad.map(row => row[1]))
const jsAfter = average(jsOnLoad.map(row => row[2]))
const wallBefore = build("next", 2)
const wallAfter = build("astro", 2)

function chart(
  title: string,
  caption: string,
  rows: (readonly [string, number, number])[],
  digits = 0,
) {
  // Four steps of a round number: 0, 50, 100, 150, 200.
  const largest = Math.max(...rows.flatMap(([, a, b]) => [a, b]))
  const magnitude = 10 ** Math.floor(Math.log10(largest / 4))
  const step =
    [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]
      .map(m => m * magnitude)
      .find(m => m * 4 >= largest) ?? 10 * magnitude
  const top = step * 4
  const at = (value: number) => `${((value / top) * 100).toFixed(2)}%`
  const ticks = [0, 0.25, 0.5, 0.75, 1]
  const grid = ticks
    .map(t => `<i class="grid" style="left:${t * 100}%"></i>`)
    .join("")
  return `<figure class="chart">
  <figcaption><h3>${title}</h3><p>${caption}</p></figcaption>
  <div class="legend"><span><i class="dot before"></i>Today (Next.js 14, Nextra 3)</span><span><i class="dot after"></i>Branch (Astro 7)</span></div>
  <div class="plot">
    <div class="axis">${ticks.map(t => `<span style="left:${t * 100}%">${+(t * top).toFixed(2)}</span>`).join("")}</div>
    ${rows
      .map(([route, a, b]) => {
        const [low, high] = a < b ? [a, b] : [b, a]
        return `<div class="row"><span class="name">${escape(route)}</span><span class="track">${grid}<i class="link" style="left:${at(low)};width:calc(${at(high)} - ${at(low)})"></i><i class="dot before" style="left:${at(a)}"></i><i class="dot after" style="left:${at(b)}"></i></span><span class="val"><span class="was">${a.toFixed(digits)}</span> → <b>${b.toFixed(digits)}</b></span></div>`
      })
      .join("\n    ")}
  </div>
</figure>`
}

const tile = (
  label: string,
  value: string,
  unit: string,
  was: string,
  note: string,
) =>
  `<div class="tile"><p class="label">${label}</p><p class="value">${value}<span class="unit">${unit}</span></p><p class="was">${was}</p><p class="note">${note}</p></div>`

const fonts = pathToFileURL(join(process.cwd(), values.fonts)).href

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>graphql.org on Astro</title>
<style>
  @font-face { font-family: "Host Grotesk"; src: url("${fonts}/HostGrotesk-VariableFont_wght.woff2") format("woff2"); font-weight: 300 800; }
  @font-face { font-family: "Commit Mono"; src: url("${fonts}/CommitMono-VariableFont.woff2") format("woff2"); font-weight: 200 700; }
  :root {
    --bg: #fff; --surface: hsl(75 57% 97%); --rule: hsl(77 14% 88%);
    --ink: hsl(75 15% 5%); --ink-2: hsl(77 14% 22%); --muted: hsl(76 15% 36%);
    --accent: hsl(319 100% 44.1%); --link: hsl(319 100% 34%); --tag: hsl(79 82% 80%);
    --before: #90947f; --after: #c00082;
    --sans: "Host Grotesk", system-ui, sans-serif; --mono: "Commit Mono", ui-monospace, monospace;
  }
  * { box-sizing: border-box; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 400 16px/1.55 var(--sans); }
  .wrap { width: 1100px; margin: 0 auto; padding: 56px 48px 64px; }
  .prose { max-width: 44rem; }
  h1, h2, h3 { font-weight: 500; margin: 0; letter-spacing: -0.01em; text-wrap: balance; }
  h1 { font-size: 3.5rem; line-height: 1; }
  h2 { font-size: 2rem; line-height: 1.1; }
  h3 { font-size: 1.125rem; line-height: 1.25; }
  p { margin: 0; text-wrap: pretty; }
  a { color: var(--link); }
  code { font: 0.875em var(--mono); background: var(--surface); padding: 0.1em 0.3em; }
  .eyebrow { font: 500 0.75rem/1 var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); display: flex; gap: 0.75rem; align-items: center; }
  .tag { background: var(--tag); padding: 0.35rem 0.5rem; color: var(--ink); }
  header { display: grid; gap: 1.5rem; }
  .lead { font-size: 1.25rem; line-height: 1.45; color: var(--ink-2); }
  section { border-top: 1px solid var(--rule); margin-top: 3rem; padding-top: 2rem; display: grid; gap: 1.5rem; }
  section > .prose { display: grid; gap: 1rem; }
  ul { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.6rem; }
  li::marker { color: var(--accent); }
  .tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1px; background: var(--rule); border: 1px solid var(--rule); margin-top: 2.5rem; }
  .tile { background: var(--bg); padding: 1.25rem; display: grid; gap: 0.4rem; align-content: start; }
  .tile .label { font: 500 0.75rem/1.3 var(--mono); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
  .tile .value { font-size: 2.75rem; line-height: 1; font-weight: 500; letter-spacing: -0.02em; }
  .tile .unit { font-size: 1.125rem; color: var(--muted); letter-spacing: 0; }
  .tile .was { color: var(--ink-2); font-size: 0.9375rem; }
  .tile .note { color: var(--muted); font-size: 0.8125rem; }
  .facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px; background: var(--rule); border: 1px solid var(--rule); }
  .facts > div { background: var(--bg); padding: 1.25rem; display: grid; gap: 0.5rem; align-content: start; }
  .facts p { color: var(--ink-2); font-size: 0.9375rem; }
  .charts { display: grid; gap: 2.75rem; }
  .chart { margin: 0; display: grid; gap: 0.75rem; }
  .chart figcaption { display: grid; gap: 0.25rem; }
  .chart figcaption p, .legend { color: var(--muted); font-size: 0.875rem; }
  .legend { display: flex; gap: 1.25rem; }
  .legend span { display: inline-flex; align-items: center; gap: 0.5rem; }
  .legend .dot { position: static; transform: none; }
  .plot { --name: 22rem; --val: 7.5rem; display: grid; }
  .axis { position: relative; height: 1.25rem; margin: 0 var(--val) 0 var(--name); font: 0.6875rem/1 var(--mono); color: var(--muted); }
  .axis span { position: absolute; transform: translateX(-50%); }
  .axis span:first-child { transform: none; }
  .axis span:last-child { transform: translateX(-100%); }
  .row { display: grid; grid-template-columns: var(--name) 1fr var(--val); align-items: center; min-height: 1.75rem; border-top: 1px solid var(--rule); break-inside: avoid; }
  .name { font: 0.75rem/1.2 var(--mono); color: var(--ink-2); padding-right: 0.75rem; overflow-wrap: anywhere; }
  .track { position: relative; height: 1.75rem; }
  .grid { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--rule); }
  .link { position: absolute; top: 50%; height: 2px; margin-top: -1px; background: var(--before); opacity: 0.55; }
  .dot { position: absolute; top: 50%; width: 10px; height: 10px; border-radius: 50%; transform: translate(-50%, -50%); display: inline-block; }
  .dot.before { background: var(--bg); border: 2px solid var(--before); }
  .dot.after { background: var(--after); box-shadow: 0 0 0 2px var(--bg); }
  .val { text-align: right; font: 0.8125rem/1 var(--mono); white-space: nowrap; }
  .val .was { color: var(--muted); }
  .val b { font-weight: 600; }
  table { border-collapse: collapse; width: 100%; font-size: 0.9375rem; }
  th, td { text-align: left; padding: 0.5rem 0.75rem 0.5rem 0; border-top: 1px solid var(--rule); font-variant-numeric: tabular-nums; }
  th { font: 500 0.6875rem/1.3 var(--mono); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); border-top: 0; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 3rem; align-items: start; }
  .small { color: var(--muted); font-size: 0.875rem; }
  /* The overview is saved on its own: give it the page's margins. */
  #overview { margin: -56px -48px 0; padding: 56px 48px 40px; }
  li, .facts > div, .tile, table { break-inside: avoid; }
  h2, h3 { break-after: avoid; }
  @page { size: 1100px 1556px; margin: 48px 0; }
  @media print {
    .wrap { padding-top: 0; padding-bottom: 0; }
    #overview { margin-top: 0; padding-top: 0; }
    .chart { break-inside: avoid; }
    section { display: block; }
    section > * + *, .charts > * + * { margin-top: 1.5rem; }
    .charts { display: block; }
  }
</style></head><body><div class="wrap">

<div id="overview">
<header>
  <p class="eyebrow"><span class="tag">Proposal</span><span>graphql.org · website infrastructure</span></p>
  <h1>graphql.org on Astro</h1>
  <p class="lead prose">The same content, components, URLs and design, built with Astro&nbsp;7 instead of Next.js&nbsp;14 and Nextra&nbsp;3. Pages become plain HTML, and JavaScript is sent only for the parts that are interactive. Measured on a working branch against the current site.</p>
</header>

<div class="tiles">
  ${tile("Cold production build", wallAfter.toFixed(0), " s", `today ${wallBefore.toFixed(0)} s · ${change(wallBefore, wallAfter)}`, "Median of three builds, same machine")}
  ${tile("JavaScript when a page opens", jsAfter.toFixed(0), " kB", `today ${jsBefore.toFixed(0)} kB · ${change(jsBefore, jsAfter)}`, `Average of ${jsOnLoad.length} pages, Brotli`)}
  ${tile("Total blocking time", tbtAfter.toFixed(0), " ms", `today ${tbtBefore.toFixed(0)} ms · ${change(tbtBefore, tbtAfter)}`, `Median of ${lighthouse.length} pages, Lighthouse mobile`)}
  ${tile("Patches against dependencies", "1", "", "today 3", "The patches to Nextra's build output are gone")}
</div>
<p class="small" style="margin-top:0.75rem">Lab measurements on one machine (Apple M2), both builds on the same Node.js and the same data. Not field data.</p>

<section>
  <div class="charts">
    ${chart("JavaScript downloaded when a page opens", `Kilobytes after Brotli, same-origin scripts, before any scrolling. ${jsOnLoad.length} pages. Hollow: the site today. Filled: the branch.`, jsOnLoad)}
    ${chart("Lighthouse performance score", "Mobile profile: simulated slow 4G, 4× slower CPU. Median of 5 runs per page. Higher is better.", metric("performance"))}
  </div>
</section>
</div>

<section>
  <div class="prose"><h2>Why now</h2><p>The site works. The stack under it has stopped moving, and the way forward on that stack is a rewrite of the same parts.</p></div>
  <div class="facts">
    <div><h3>Next.js 14 is unsupported</h3><p>The <a href="https://nextjs.org/support-policy">Next.js support policy</a> lists 14.x under unsupported versions. The current line is 16.</p></div>
    <div><h3>Nextra 3 is frozen</h3><p>Its last release, 3.3.1, is from <a href="https://registry.npmjs.org/nextra">December 2024</a>. The site carries three patches against its dependencies, two of them against Nextra's compiled output.</p></div>
    <div><h3>Upgrading is the same port</h3><p><a href="https://the-guild.dev/blog/nextra-4">Nextra 4</a> is App Router only, drops <code>theme.config</code> and replaces the search. Every content page, the docs layout and the search get ported either way.</p></div>
  </div>
</section>

<section>
  <div class="prose"><h2>Page loads</h2><p>Same Lighthouse runs as the score above. Lower is better.</p></div>
  <div class="charts">
    ${chart("Total blocking time", "Milliseconds the main thread is too busy to respond while the page loads.", metric("tbt"))}
    ${chart("Largest contentful paint", "Seconds until the largest element above the fold is on screen.", metric("lcp", 1000), 2)}
    ${chart("JavaScript after scrolling to the bottom", "Kilobytes after Brotli, including code that loads as sections come into view.", jsScrolled)}
  </div>
  <p class="small" style="max-width:44rem">Two caveats on largest contentful paint. On the landing page the largest element is a decorative 658 kB image; the current site is timed by it, and in these runs the branch was timed by the headline instead. On the conference home page the hero photo is requested at 3,840 pixels on a phone on both builds, and the branch's result varies between 3.1 and 15.2 s from run to run. Both are images to fix on either stack.</p>
</section>

<section>
  <div class="two">
    <div style="display:grid;gap:1rem"><h2>Building</h2>
      <table><thead><tr><th></th><th>Today</th><th>Branch</th></tr></thead><tbody>
        <tr><td>Wall clock</td><td>${wallBefore.toFixed(1)} s</td><td>${wallAfter.toFixed(1)} s</td></tr>
        <tr><td>CPU time</td><td>${build("next", 3).toFixed(0)} s</td><td>${build("astro", 3).toFixed(0)} s</td></tr>
        <tr><td>Peak memory</td><td>${build("next", 4).toLocaleString("en")} MB</td><td>${build("astro", 4).toLocaleString("en")} MB</td></tr>
      </tbody></table>
      <p class="small">Cold production build, median of three, alternating between the two.</p>
    </div>
    <div style="display:grid;gap:1rem"><h2>Developing</h2>
      <table><thead><tr><th>pnpm dev, cold caches</th><th>Today</th><th>Branch</th></tr></thead><tbody>
        <tr><td>Server answers</td><td>${devBefore.ready.toFixed(1)} s</td><td>${devAfter.ready.toFixed(1)} s</td></tr>
        ${Object.keys(devBefore.pages)
          .map(
            page =>
              `<tr><td>First request for <code>${page}</code></td><td>${devBefore.pages[page].toFixed(1)} s</td><td>${devAfter.pages[page].toFixed(1)} s</td></tr>`,
          )
          .join("")}
      </tbody></table>
    </div>
  </div>
</section>

<section>
  <div class="prose">
    <h2>Is it the same site?</h2>
    <p>It was checked rather than assumed.</p>
    <ul>
      <li><strong>Pixels.</strong> Full-page screenshots of 22 pages, desktop and mobile, light and dark: of 88 pairs, 78 have exactly the same height and 46 differ in fewer than 0.1% of pixels. The rest show content that moves or is picked at random on both builds.</li>
      <li><strong>Metadata.</strong> Status, title, description, <code>&lt;h1&gt;</code>, social tags and the id of every heading, on every page in the sitemap: all match, and no <code>#anchor</code> is lost.</li>
      <li><strong>Every address.</strong> Every page with and without its trailing slash, every generated image and feed, every public file, the endpoints, and every redirect and proxy rule, followed to where it ends on both. Apart from social images that moved to a <code>.png</code> name (the old address redirects), the differences are a handful, listed in the write-up; ten of them are errors on today's site that the branch answers correctly.</li>
      <li><strong>Links.</strong> Every internal link on every page, followed: the branch has the same broken links as the current site, and no new ones.</li>
      <li><strong>Tests.</strong> Unit tests pass. End-to-end, the same three tests fail on both builds, and on <code>source</code>.</li>
    </ul>
  </div>
</section>

<section>
  <div class="two">
    <div class="prose" style="display:grid;gap:1rem">
      <h2>What it costs</h2>
      <ul>
        <li><strong>A large diff,</strong> most of it content moving from <code>src/pages/</code> to <code>src/content/</code> with its paths unchanged.</li>
        <li><strong>Code the repository now owns:</strong> about 2,500 lines that Nextra used to provide.</li>
        <li><strong>Islands.</strong> Interactive parts are separate React trees; context does not cross them.</li>
        <li><strong>Page loads,</strong> prefetched on hover, instead of client-side routing.</li>
        <li><strong>Search ranks differently:</strong> Pagefind replaces FlexSearch behind the same box.</li>
        <li><strong>More dependencies:</strong> 1,585 installed packages instead of 1,444.</li>
        <li><strong>Astro's own risks:</strong> one corporate owner since January 2026, and a major version about once a year.</li>
      </ul>
    </div>
    <div class="prose" style="display:grid;gap:1rem">
      <h2>Checked on a Vercel preview</h2>
      <p>The pull request's preview deployment was compared with the live site address by address. It behaves as the local checks predicted: every redirect and proxy, the 113 speaker pages whose address contains a dot, the image optimizer and the three on-demand routes. Still unknown: real-visitor data, which needs production and a few weeks.</p>
      <h2 style="margin-top:1rem">Hosting</h2>
      <p>The site stays on Vercel. The branch also builds for Netlify with a one-line change; Next.js 14 has fewer places left to run. Cheaper or faster hosting is not claimed: it was not measured.</p>
    </div>
  </div>
</section>

<section>
  <p class="small" style="max-width:44rem">Speed and build measured ${new Date(weightAstro.measuredAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} against <code>source</code> at <code>57c6f6e9</code>; pages, addresses and links checked again after rebasing onto <code>4152af78</code> on 12 December 2026. Scripts and raw results are in <code>benchmarks/</code>; the method and every caveat are in <code>notes/AstroMigration.md</code>, and what to do after the merge in <code>notes/AfterAstroMigration.md</code>.</p>
</section>

</div></body></html>`

const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: { width: 1100, height: 900 },
  deviceScaleFactor: 2,
})
await page.setContent(html, { waitUntil: "load" })
await page.evaluate(() => document.fonts.ready)
await page
  .locator("#overview")
  .screenshot({ path: join(values.out, "overview.png") })
await page.screenshot({ path: join(values.out, "summary.png"), fullPage: true })
await page.pdf({
  path: join(values.out, "summary.pdf"),
  preferCSSPageSize: true,
  printBackground: true,
})
await browser.close()
console.log(`wrote overview.png, summary.png and summary.pdf to ${values.out}`)
