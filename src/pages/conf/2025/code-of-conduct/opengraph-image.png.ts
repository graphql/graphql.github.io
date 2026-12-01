import type { APIRoute } from "astro"

import Image from "@/app/conf/2025/code-of-conduct/opengraph-image"

export const GET: APIRoute = () => Image()
