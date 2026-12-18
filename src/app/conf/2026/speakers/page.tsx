import type { Metadata } from "@/lib/metadata"
import { speakers } from "../_data"
import { Hero } from "../components/hero"
import { Button } from "../../_design-system/button"
import { GET_TICKETS_LINK } from "../links"
import { SpeakerCard } from "../components/speaker-card"
import { CtaCardSection } from "../components/cta-card-section"
import { FAQ } from "../faq"
import { metadata as layoutMetadata } from "../layout-metadata"

export const metadata: Metadata = {
  title: "Speakers",
  openGraph: {
    ...layoutMetadata.openGraph,
    images: [
      {
        url: "/conf/2026/speakers/opengraph-image.png",
        width: 1200,
        height: 630,
        type: "image/png",
      },
    ],
  },
}

export default function Page({
  marquee,
}: {
  /** The hydrated `<MarqueeRows>`, passed as a slot by the route. */
  marquee?: React.ReactNode
}) {
  const year = "2026"

  return (
    <main className="gql-all-anchors-focusable bg-neu-50 dark:bg-neu-0">
      <Hero pageName="Speakers" year={year}>
        <div className="mt-[18px] flex gap-4">
          <Button className="opacity-55" href={GET_TICKETS_LINK} disabled>
            Get tickets
          </Button>
          <Button variant="tertiary" href={`/conf/${year}/schedule`}>
            See the schedule
          </Button>
        </div>
      </Hero>

      <div className="gql-container gql-section">
        <div className="grid lg:grid-cols-2 lg:gap-5 max-lg:[&>:not(:first-child)]:border-t-0">
          {speakers.length === 0 ? (
            <>Speakers not yet announced</>
          ) : (
            speakers.map(speaker => (
              <SpeakerCard
                key={speaker.username}
                speaker={speaker}
                year="2026"
              />
            ))
          )}
        </div>
      </div>

      <div className="gql-conf-navbar-strip border-t border-neu-200 bg-neu-0 py-8 text-neu-900 before:bg-white/40 dark:border-neu-100 before:dark:bg-blk/30 xl:py-16">
        <div className="gql-container">
          <FAQ />

          <CtaCardSection
            title="Get your ticket"
            description="Join two transformative days of expert insights and innovation to shape the next decade of APIs!"
          >
            <Button
              disabled
              className="opacity-55"
              variant="primary"
              href={GET_TICKETS_LINK}
            >
              Get tickets
            </Button>
          </CtaCardSection>
          <div className="py-8">{marquee}</div>
        </div>
      </div>
    </main>
  )
}
