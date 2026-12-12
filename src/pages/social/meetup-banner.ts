import type { APIRoute } from "astro"

import { GET as handler } from "@/app/social/meetup-banner/route"

// Used by `pnpm generate:social-banner`; driven by the query string.
export const prerender = false

export const GET: APIRoute = ({ request }) => handler(request)
