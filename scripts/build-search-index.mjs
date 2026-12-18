/* eslint-env node */
// Builds the Pagefind search index from the generated HTML. Runs after
// `astro build` (see the `postbuild` script).
import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"

// The Vercel adapter and the Node adapter put static files in different places.
const site = [".vercel/output/static", "dist/client", "dist"].find(directory =>
  existsSync(directory),
)

if (!site) {
  throw new Error("No build output found. Run `astro build` first.")
}

execFileSync("pagefind", ["--site", site], { stdio: "inherit" })
