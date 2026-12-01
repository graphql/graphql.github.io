/* eslint-env node */
/**
 * Reverse proxy that compresses responses the way a CDN would.
 *
 *   node benchmarks/proxy.mjs --target http://localhost:3200 --port 3201
 *
 * The two local production servers compress differently (one gzips, one does
 * not compress at all); in production both sit behind the same CDN. Putting
 * each behind this proxy gives them identical Brotli/gzip treatment, so
 * transfer sizes and Lighthouse results are comparable.
 */
import http from "node:http"
import { parseArgs } from "node:util"
import { brotliCompressSync, constants, gzipSync } from "node:zlib"

const { values } = parseArgs({
  options: { target: { type: "string" }, port: { type: "string" } },
})
const target = new URL(values.target)
const COMPRESSIBLE = /javascript|json|css|html|xml|svg|text\//
const cache = new Map()

http
  .createServer((request, response) => {
    const accept = String(request.headers["accept-encoding"] || "")
    const encoding = accept.includes("br")
      ? "br"
      : accept.includes("gzip")
        ? "gzip"
        : "identity"
    const key = `${request.method} ${request.url} ${encoding} ${request.headers.accept?.includes("image/webp")}`
    const cached = request.method === "GET" && cache.get(key)
    if (cached) {
      response.writeHead(cached.status, cached.headers)
      response.end(cached.body)
      return
    }
    const upstream = http.request(
      {
        hostname: target.hostname,
        port: target.port,
        path: request.url,
        method: request.method,
        headers: {
          ...request.headers,
          host: target.host,
          "accept-encoding": "identity",
        },
      },
      result => {
        const chunks = []
        result.on("data", chunk => chunks.push(chunk))
        result.on("end", () => {
          let body = Buffer.concat(chunks)
          const headers = { ...result.headers }
          delete headers["content-length"]
          delete headers["transfer-encoding"]
          const type = String(headers["content-type"] || "")
          if (
            encoding !== "identity" &&
            !headers["content-encoding"] &&
            COMPRESSIBLE.test(type) &&
            body.length > 256
          ) {
            body =
              encoding === "br"
                ? brotliCompressSync(body, {
                    params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
                  })
                : gzipSync(body, { level: 6 })
            headers["content-encoding"] = encoding
            headers.vary = "Accept-Encoding"
          }
          headers["content-length"] = String(body.length)
          if (request.method === "GET" && result.statusCode === 200) {
            cache.set(key, { status: 200, headers, body })
          }
          response.writeHead(result.statusCode || 502, headers)
          response.end(body)
        })
      },
    )
    upstream.on("error", () => {
      response.writeHead(502)
      response.end()
    })
    request.pipe(upstream)
  })
  .listen(Number(values.port), "127.0.0.1", () => {
    console.log(`proxy :${values.port} → ${target.origin}`)
  })
