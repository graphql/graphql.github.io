import { describe, it } from "node:test"
import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"

import {
  bareSource,
  compileRedirects,
  expandAlternation,
  firstRedirect,
} from "./redirects"

const { redirects } = JSON.parse(
  readFileSync(new URL("../vercel.json", import.meta.url), "utf-8"),
) as { redirects: { source: string; destination: string }[] }

const rules = compileRedirects(redirects)

// Rules written as a pair, `/a` and `/a/`, send to `/b` and `/b/`.
const withoutSlash = (path: string) => path.replace(/(.)\/$/, "$1")

/** Paths a rule is written to catch: parameters filled with sample values. */
function samplePaths(source: string) {
  // `:name(a|b)` takes the values `a` and `b`.
  const choicesAsValues = bareSource(source).replace(/:\w+(?=\()/g, "")
  return expandAlternation(choicesAsValues).map(path =>
    path.replace(/\/:\w+[*+]/g, "/sample/path").replace(/\/:\w+/g, "/sample"),
  )
}

describe("vercel.json redirects", () => {
  it("lists each source once", () => {
    const seen = new Set<string>()
    const repeated = redirects
      .map(redirect => redirect.source)
      .filter(source => seen.size === seen.add(source).size)
    assert.deepEqual(repeated, [])
  })

  it("reaches every rule: no earlier rule catches its paths", () => {
    const shadowed = rules.flatMap(({ redirect }) =>
      samplePaths(redirect.source).flatMap(path => {
        const winner = firstRedirect(rules, path)!.redirect
        return withoutSlash(winner.destination) ===
          withoutSlash(redirect.destination)
          ? []
          : [`${path}: ${redirect.source} loses to ${winner.source}`]
      }),
    )
    assert.deepEqual(shadowed, [])
  })
})
