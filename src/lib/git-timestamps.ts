import { execFileSync } from "node:child_process"

let cache: Map<string, number> | undefined

/**
 * Time of the last commit that changed a file's content, in milliseconds.
 * Pure renames are skipped, so moving a file does not make it look updated.
 * Returns `undefined` outside a git checkout or for uncommitted files.
 */
export function getGitTimestamp(filePath: string) {
  cache ??= readTimestamps()
  return cache.get(filePath)
}

function readTimestamps() {
  const timestamps = new Map<string, number>()
  let log: string
  try {
    log = execFileSync(
      "git",
      ["log", "--format=%x00%ct", "--name-status", "-M", "--", "src"],
      { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 },
    )
  } catch {
    return timestamps
  }
  // Newest commit first. `names` maps a path as it was at the commit being
  // read to the path it has today.
  const names = new Map<string, string>()
  const today = (path: string) => names.get(path) ?? path
  for (const commit of log.split("\0").slice(1)) {
    const [time, ...lines] = commit.split("\n")
    const renames: [from: string, to: string][] = []
    for (const line of lines) {
      if (!line) continue
      const [status, path, renamedTo] = line.split("\t")
      if (status.startsWith("R")) {
        const current = today(renamedTo)
        if (status !== "R100" && !timestamps.has(current)) {
          timestamps.set(current, Number(time) * 1000)
        }
        renames.push([path, current])
      } else if (status !== "D") {
        const current = today(path)
        if (!timestamps.has(current)) {
          timestamps.set(current, Number(time) * 1000)
        }
      }
    }
    for (const [from, current] of renames) names.set(from, current)
  }
  return timestamps
}
