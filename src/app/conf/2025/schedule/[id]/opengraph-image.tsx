import { ImageResponse } from "@/lib/image-response"

import { loadFontsForOG } from "@/app/fonts/og/load-fonts-for-og"

import { schedule, speakers } from "../../_data"
import { getEventTitle } from "../../utils"
import { SessionOpengraphImage } from "@/components/og-image/conference/session-opengraph-image"

export const contentType = "image/png"
export const size = {
  width: 1200,
  height: 630,
}

export function generateStaticParams() {
  return schedule.filter(s => s.id).map(s => ({ id: s.id }))
}

export default async function SessionOGImage({
  params,
}: {
  params: { id: string }
}) {
  const decodedId = decodeURIComponent(params.id)
  const session = schedule.find(s => s.id === decodedId)

  if (!session) {
    throw new Error(`Speaker not found: ${decodedId}`)
  }

  const fonts = loadFontsForOG()

  return new ImageResponse(
    (
      <SessionOpengraphImage
        allSpeakers={speakers}
        getEventTitle={getEventTitle}
        session={session}
        date="September 8-10"
        year="2025"
        location="Amsterdam, Netherlands"
      />
    ),
    {
      ...size,
      fonts: await fonts,
    },
  )
}
