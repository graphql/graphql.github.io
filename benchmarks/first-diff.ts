/**
 * Prints the rows where `a.png` and `b.png` of a visual-diff output folder
 * start and stop differing, as bands — a quick way to find what moved.
 *
 *   tsx benchmarks/first-diff.ts <dir>
 */
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { PNG } from "pngjs"

const dir = process.argv[2]
const a = PNG.sync.read(readFileSync(join(dir, "a.png")))
const b = PNG.sync.read(readFileSync(join(dir, "b.png")))
const width = Math.min(a.width, b.width)
const height = Math.min(a.height, b.height)
const bands: [number, number][] = []
let start = -1
for (let y = 0; y < height; y++) {
  let differs = false
  for (let x = 0; x < width && !differs; x++) {
    const i = (y * a.width + x) * 4
    const j = (y * b.width + x) * 4
    differs =
      Math.abs(a.data[i] - b.data[j]) +
        Math.abs(a.data[i + 1] - b.data[j + 1]) +
        Math.abs(a.data[i + 2] - b.data[j + 2]) >
      24
  }
  if (differs && start === -1) start = y
  if (!differs && start !== -1) {
    bands.push([start, y - 1])
    start = -1
  }
}
if (start !== -1) bands.push([start, height - 1])
// Merge bands separated by a few identical rows.
const merged: [number, number][] = []
for (const band of bands) {
  const last = merged.at(-1)
  if (last && band[0] - last[1] < 12) last[1] = band[1]
  else merged.push([...band])
}
console.log(`a: ${a.width}x${a.height}  b: ${b.width}x${b.height}`)
console.log(
  merged
    .slice(0, 12)
    .map(([from, to]) => `${from}–${to}`)
    .join("  ") + (merged.length > 12 ? `  …(+${merged.length - 12})` : ""),
)
