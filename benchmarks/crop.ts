/**
 * Stacks the same horizontal band of `a.png` and `b.png` from a visual-diff
 * output folder into one image, for a close look at a difference.
 *
 *   tsx benchmarks/crop.ts <dir> <y> <height> [out.png]
 */
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { PNG } from "pngjs"

const [dir, yArg, heightArg, out = join(dir, "crop.png")] =
  process.argv.slice(2)
const y = Number(yArg)
const height = Number(heightArg)
const a = PNG.sync.read(readFileSync(join(dir, "a.png")))
const b = PNG.sync.read(readFileSync(join(dir, "b.png")))
const width = Math.max(a.width, b.width)
const gap = 8
const result = new PNG({ width, height: height * 2 + gap })
result.data.fill(0)
for (let i = 3; i < result.data.length; i += 4) result.data[i] = 255
PNG.bitblt(a, result, 0, y, a.width, Math.min(height, a.height - y), 0, 0)
PNG.bitblt(
  b,
  result,
  0,
  y,
  b.width,
  Math.min(height, b.height - y),
  0,
  height + gap,
)
writeFileSync(out, PNG.sync.write(result))
console.log(out)
