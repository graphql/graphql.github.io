import type { APIRoute } from "astro"

import { GET as handler } from "@/app/api/contributors/route"

// Paginated by query string: rendered on demand.
export const prerender = false

export const GET: APIRoute = ({ request }) => handler(request)
