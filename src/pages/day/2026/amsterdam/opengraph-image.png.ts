import type { APIRoute } from "astro"

import Image from "@/app/day/2026/amsterdam/opengraph-image"

export const GET: APIRoute = () => Image()
