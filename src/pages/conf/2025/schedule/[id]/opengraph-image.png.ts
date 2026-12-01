import type { APIRoute } from "astro"

import Image, {
  generateStaticParams,
} from "@/app/conf/2025/schedule/[id]/opengraph-image"

export function getStaticPaths() {
  return generateStaticParams().map(params => ({ params }))
}

export const GET: APIRoute = ({ params }) =>
  Image({ params: params as { id: string } })
