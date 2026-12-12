import { ImageResponse } from "@/lib/image-response"

import { SpeakerOpengraphImage } from "@/components/og-image/conference/speaker-opengraph-image"
import { loadFontsForOG } from "@/app/fonts/og/load-fonts-for-og"

import { speakers } from "../../_data"

export const alt = "GraphQLConf 2023 speakers"
export const contentType = "image/png"
export const size = {
  width: 1200,
  height: 630,
}

export function generateStaticParams() {
  return speakers.map(s => ({ id: s.username }))
}

export default async function SpeakerOGImage({
  params,
}: {
  params: { id: string }
}) {
  const decodedId = decodeURIComponent(params.id)
  const speaker = speakers.find(s => s.username === decodedId)

  if (!speaker) {
    throw new Error(`Speaker "${decodedId}" not found for social image`)
  }

  const fonts = loadFontsForOG()

  return new ImageResponse(
    (
      <SpeakerOpengraphImage
        speaker={speaker}
        date="September 19-21"
        year="2023"
        location="San Francisco Bay Area, California"
      />
    ),
    {
      ...size,
      fonts: await fonts,
    },
  )
}
