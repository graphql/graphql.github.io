import type { APIRoute } from "astro"

import Image, {
  generateStaticParams,
} from "@/app/conf/2023/speakers/[id]/opengraph-image"

export function getStaticPaths() {
  return generateStaticParams().map(params => ({ params }))
}

export const GET: APIRoute = ({ params }) =>
  Image({ params: { id: params.id! } })
