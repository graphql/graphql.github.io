import type { Plugin } from "vite"

/**
 * `import url from "./sheet.svg?resource"` → the emitted file's URL, without
 * any of the processing a bare import of that file type would get.
 */
export function resourceQuery(): Plugin {
  return {
    name: "graphql-org:resource-query",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (!source.endsWith("?resource")) return
      const resolved = await this.resolve(
        source.replace(/\?resource$/, "?url&no-inline"),
        importer,
        { ...options, skipSelf: true },
      )
      return resolved
    },
  }
}
