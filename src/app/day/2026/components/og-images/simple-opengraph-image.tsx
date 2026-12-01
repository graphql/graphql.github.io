import { ImageResponse } from "@/lib/image-response"

import { loadFontsForOG } from "@/app/fonts/og/load-fonts-for-og"

import { size } from "../../social-image"
import { GenericDayOpengraphImage } from "./generic-opengraph-image"

export async function SimpleOpengraphImage({
  city,
  date,
  location,
}: {
  city: string
  date: string
  location: string
}) {
  const fonts = loadFontsForOG()

  return new ImageResponse(
    <GenericDayOpengraphImage city={city} date={date} location={location} />,
    {
      ...size,
      fonts: await fonts,
    },
  )
}
