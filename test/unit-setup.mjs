/* eslint-env node */
// Unit tests run in plain Node, which cannot import assets the way the
// bundler does (`import iconUrl from "./icon.svg?url"`). An asset import
// resolves to its file path here, which is all the tests need.
import { registerHooks } from "node:module"

const ASSET = /\.(svg|png|jpe?g|webp|avif|gif|woff2?|ttf|css)(\?.*)?$/

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!ASSET.test(specifier) || !/^[./]/.test(specifier)) {
      return nextResolve(specifier, context)
    }
    const url = new URL(specifier.replace(/\?.*$/, ""), context.parentURL)
    url.searchParams.set("asset", "")
    return { url: url.href, format: "module", shortCircuit: true }
  },
  load(url, context, nextLoad) {
    if (!new URL(url).searchParams.has("asset")) return nextLoad(url, context)
    return {
      format: "module",
      shortCircuit: true,
      source: `export default ${JSON.stringify(new URL(url).pathname)}`,
    }
  },
})
