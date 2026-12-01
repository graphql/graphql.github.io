import type { APIRoute } from "astro"
import sharp from "sharp"

import { IMAGE_SIZES, REMOTE_IMAGE_HOSTS } from "./image-optimizer"

/**
 * Local stand-in for Vercel's image optimizer (see `./image-optimizer.ts`):
 * `GET /_vercel/image?url=<path or allowed remote URL>&w=<width>&q=<quality>`.
 */
export const prerender = false

const cache = new Map<string, { body: Uint8Array; type: string }>()

export const GET: APIRoute = async ({ request, url }) => {
  const src = url.searchParams.get("url")
  const width = Number(url.searchParams.get("w"))
  const quality = Number(url.searchParams.get("q") || 75)

  if (
    !src ||
    !IMAGE_SIZES.includes(width) ||
    !(quality >= 1 && quality <= 100)
  ) {
    return new Response("Invalid image parameters", { status: 400 })
  }

  let source: URL
  if (src.startsWith("/") && !src.startsWith("//")) {
    // The Host header, not `url.origin`: `astro preview --port` reports the
    // default port there.
    const host = request.headers.get("host")
    source = new URL(src, host ? `${url.protocol}//${host}` : url.origin)
  } else {
    source = new URL(src)
    if (
      source.protocol !== "https:" ||
      !REMOTE_IMAGE_HOSTS.includes(source.hostname)
    ) {
      return new Response("Image host is not allowed", { status: 400 })
    }
  }

  const webp = request.headers.get("accept")?.includes("image/webp") ?? false
  const key = `${source.href}|${width}|${quality}|${webp}`
  let entry = cache.get(key)

  if (!entry) {
    const upstream = await fetch(source)
    if (!upstream.ok) {
      return new Response("Image not found", { status: upstream.status })
    }
    const type = upstream.headers.get("content-type") || ""
    const input = new Uint8Array(await upstream.arrayBuffer())
    // Vector and animated images are passed through untouched.
    if (type.includes("svg") || type.includes("gif")) {
      entry = { body: input, type }
    } else {
      const pipeline = sharp(input)
        .rotate()
        .resize({ width, withoutEnlargement: true })
      const metadata = await sharp(input).metadata()
      const format = webp ? "webp" : metadata.format === "png" ? "png" : "jpeg"
      entry = {
        body: new Uint8Array(
          await pipeline.toFormat(format, { quality }).toBuffer(),
        ),
        type: `image/${format}`,
      }
    }
    cache.set(key, entry)
  }

  return new Response(entry.body as BodyInit, {
    headers: {
      "Content-Type": entry.type,
      "Cache-Control": "public, max-age=60, must-revalidate",
      Vary: "Accept",
    },
  })
}
