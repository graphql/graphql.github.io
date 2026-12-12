import type { APIRoute } from "astro"

import { GET as handler } from "@/app/og/route"

// One social card per page, described by the query string: rendered on demand.
export const prerender = false

export const GET: APIRoute = ({ request }) => handler(request)
