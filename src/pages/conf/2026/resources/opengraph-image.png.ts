import type { APIRoute } from "astro"

import Image from "@/app/conf/2026/resources/opengraph-image"

export const GET: APIRoute = () => Image()
