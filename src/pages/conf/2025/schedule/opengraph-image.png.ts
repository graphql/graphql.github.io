import type { APIRoute } from "astro"

import Image from "@/app/conf/2025/schedule/opengraph-image"

export const GET: APIRoute = () => Image()
