import type { APIRoute } from "astro"

import { GET as handler } from "@/app/llms.txt/route"

export const GET: APIRoute = () => handler()
