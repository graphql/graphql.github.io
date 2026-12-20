/* eslint-env node */
// Worker thread that turns an element tree into a PNG. See
// `src/lib/image-response.ts` for why this exists.
import { parentPort } from "node:worker_threads"

import { ImageResponse } from "@vercel/og"

// `@vercel/og` downloads emoji (and glyphs our fonts lack) from a CDN while it
// draws. One failed download used to fail the whole production build, so a
// render that throws is tried again before the error is passed on.
const ATTEMPTS = 3

parentPort.on("message", async ({ id, element, options }) => {
  for (let attempt = 1; ; attempt++) {
    try {
      const png = await new ImageResponse(element, options).arrayBuffer()
      parentPort.postMessage({ id, png }, [png])
      return
    } catch (error) {
      if (attempt === ATTEMPTS) {
        parentPort.postMessage({ id, error: String(error?.stack || error) })
        return
      }
      await new Promise(resolve => setTimeout(resolve, attempt * 2000))
    }
  }
})
