/**
 * `ImageResponse` renders JSX to a PNG (Satori + resvg). Used by the social
 * image endpoints in `src/pages`.
 *
 * Rendering is `@vercel/og`, pinned to the version Next.js 14 bundled as
 * `next/og`, so the generated images did not change with the move to Astro.
 *
 * Drawing an image takes a few hundred milliseconds of CPU, and the build
 * prerenders several hundred of them. During `astro build` the work is handed
 * to a pool of worker threads so it uses every core (the config sets
 * `SOCIAL_IMAGE_WORKERS` and renders routes concurrently). Everywhere else —
 * `astro dev`, the `/og/` endpoint at request time — images are drawn in
 * place.
 */
import { availableParallelism } from "node:os"
import path from "node:path"
import { Worker } from "node:worker_threads"

import { ImageResponse as VercelImageResponse } from "@vercel/og"
import type { ReactElement } from "react"

type Options = NonNullable<ConstructorParameters<typeof VercelImageResponse>[1]>

interface PlainElement {
  type: string
  props: Record<string, unknown>
}

/**
 * Function components are called here, so that what crosses to the worker is
 * plain data: host elements, styles and strings.
 */
async function resolve(node: unknown): Promise<unknown> {
  if (Array.isArray(node)) {
    return (await Promise.all(node.map(resolve))).flat()
  }
  if (!node || typeof node !== "object" || !("type" in node)) return node
  const { type, props } = node as ReactElement<Record<string, unknown>>
  if (typeof type === "function") {
    return resolve(await (type as (props: unknown) => unknown)(props))
  }
  if (typeof type !== "string") {
    // Fragment: only its children matter.
    return resolve(props.children)
  }
  const children = await resolve(props.children)
  return {
    type,
    props: { ...props, ...(children !== undefined && { children }) },
  } satisfies PlainElement
}

interface Job {
  resolve(png: ArrayBuffer): void
  reject(error: Error): void
}

let pool: { worker: Worker; busy: number }[] | undefined
let nextId = 0
const jobs = new Map<number, Job>()

function getPool() {
  if (pool) return pool
  const size = Math.max(1, Math.min(availableParallelism() - 1, 8))
  pool = Array.from({ length: size }, () => {
    const entry = {
      worker: new Worker(
        path.join(process.cwd(), "plugins/social-image-worker.mjs"),
      ),
      busy: 0,
    }
    entry.worker.unref()
    entry.worker.on("message", ({ id, png, error }) => {
      entry.busy -= 1
      const job = jobs.get(id)
      jobs.delete(id)
      if (error) job?.reject(new Error(error))
      else job?.resolve(png)
    })
    return entry
  })
  return pool
}

async function renderInWorker(element: unknown, options: Options) {
  const plain = await resolve(element)
  const entry = getPool().reduce((a, b) => (b.busy < a.busy ? b : a))
  entry.busy += 1
  const id = nextId++
  return new Promise<ArrayBuffer>((resolve, reject) => {
    jobs.set(id, { resolve, reject })
    entry.worker.postMessage({ id, element: plain, options })
  })
}

export class ImageResponse extends Response {
  constructor(element: ReactElement, options: Options = {}) {
    const { headers, status, statusText, ...renderOptions } = options
    const png = process.env.SOCIAL_IMAGE_WORKERS
      ? renderInWorker(element, renderOptions)
      : new VercelImageResponse(element, renderOptions).arrayBuffer()
    super(
      new ReadableStream({
        async start(controller) {
          controller.enqueue(new Uint8Array(await png))
          controller.close()
        },
      }),
      {
        status,
        statusText,
        headers: {
          "content-type": "image/png",
          "cache-control": import.meta.env.DEV
            ? "no-cache, no-store"
            : "public, immutable, no-transform, max-age=31536000",
          ...Object.fromEntries(new Headers(headers)),
        },
      },
    )
  }
}
