import { createReadStream, existsSync } from "node:fs"
import { extname, join, normalize } from "node:path"
import { fileURLToPath } from "node:url"

import type { AstroIntegration } from "astro"

const CONTENT_TYPES: Record<string, string> = {
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".wasm": "application/wasm",
}

/**
 * The search index (`/pagefind/`) is produced from the built HTML, so the dev
 * server has none of its own. This serves the index from the last
 * `pnpm build`; before the first build, search just reports that the index
 * could not be loaded.
 */
export function pagefindDev(): AstroIntegration {
  let warned = false
  return {
    name: "graphql-org:pagefind-dev",
    hooks: {
      "astro:server:setup": ({ server, logger }) => {
        const directory = fileURLToPath(
          new URL("../dist/client/pagefind", import.meta.url),
        )
        server.middlewares.use("/pagefind", (request, response, next) => {
          const path = (request.url ?? "/").split("?")[0]
          const file = join(
            directory,
            normalize(path).replace(/^(\.\.\/?)+/, ""),
          )
          if (!file.startsWith(directory) || !existsSync(file)) {
            if (!warned && !existsSync(directory)) {
              warned = true
              logger.warn(
                "No search index yet — run `pnpm build` once to enable search in dev.",
              )
            }
            return next()
          }
          response.setHeader(
            "Content-Type",
            CONTENT_TYPES[extname(file)] ?? "application/octet-stream",
          )
          createReadStream(file).pipe(response)
        })
      },
    },
  }
}
