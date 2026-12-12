import type { APIRoute } from "astro"

import Image, {
  generateStaticParams,
} from "@/app/day/2026/[city]/talks/[id]/opengraph-image"

export function getStaticPaths() {
  return generateStaticParams().map(params => ({ params }))
}

export const GET: APIRoute = ({ params }) =>
  Image({ params: params as { city: string; id: string } })
