/* eslint-env node */
// Worker thread that turns an element tree into a PNG. See
// `src/lib/image-response.ts` for why this exists.
import { parentPort } from "node:worker_threads"

import { ImageResponse } from "@vercel/og"

parentPort.on("message", async ({ id, element, options }) => {
  try {
    const png = await new ImageResponse(element, options).arrayBuffer()
    parentPort.postMessage({ id, png }, [png])
  } catch (error) {
    parentPort.postMessage({ id, error: String(error?.stack || error) })
  }
})
