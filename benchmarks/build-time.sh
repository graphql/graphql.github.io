#!/usr/bin/env bash
# Times production builds of a checkout: wall clock, CPU time and peak memory.
#
#   benchmarks/build-time.sh <dir> <label> <runs> <out.tsv> -- <build command...>
#
# Before every run the framework's build output and caches are deleted, so
# each run is a cold build. The pre-build data sync scripts (`prebuild`) are
# not included: they are the same for every framework and depend on the network.
set -euo pipefail

dir=$1; label=$2; runs=$3; out=$4; shift 5

mkdir -p "$(dirname "$out")"
[ -f "$out" ] || printf 'label\trun\twall_s\tcpu_s\tpeak_rss_mb\n' > "$out"

for run in $(seq 1 "$runs"); do
  (cd "$dir" && rm -rf .next dist .astro .vercel node_modules/.astro node_modules/.vite node_modules/.cache)
  log=$(mktemp)
  (cd "$dir" && /usr/bin/time -l "$@" > "$log.out" 2> "$log") || { tail -20 "$log.out" "$log"; exit 1; }
  wall=$(awk '/ real / {print $1}' "$log")
  cpu=$(awk '/ real / {printf "%.2f", $3 + $5}' "$log")
  rss=$(awk '/maximum resident set size/ {printf "%.0f", $1 / 1048576}' "$log")
  printf '%s\t%s\t%s\t%s\t%s\n' "$label" "$run" "$wall" "$cpu" "$rss" | tee -a "$out"
done
