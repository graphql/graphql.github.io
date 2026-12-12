import type { Metadata } from "@/lib/metadata"
import Slugger from "github-slugger"

import { Button } from "@/app/conf/_design-system/button"

import { NavbarPlaceholder } from "../components/navbar"
import { Hero, HeroStripes } from "../components/hero"
import { metadata as layoutMetadata } from "../layout-metadata"

import Resources from "./resources.mdx?react"
import resourcesSource from "./resources.mdx?raw"
import "./prose.css"

// The headings of `resources.mdx`, which starts with a list of links to them.
// The ids are the ones the Markdown pipeline gives the headings.
const slugger = new Slugger()
const toc = [...resourcesSource.matchAll(/^(#{2,6}) (.+)$/gm)].map(
  ([, hashes, heading]) => ({
    depth: hashes.length,
    value: heading.trim(),
    id: slugger.slug(heading.trim()),
  }),
)

export const metadata: Metadata = {
  title: "Resources | 2025",
  openGraph: {
    ...layoutMetadata.openGraph,
    images: [
      {
        url: "/conf/2025/resources/opengraph-image.png",
        width: 1200,
        height: 630,
        type: "image/png",
      },
    ],
  },
}

export default function ResourcesPage() {
  return (
    <>
      <NavbarPlaceholder className="top-0 bg-neu-100 before:bg-white/30 dark:bg-[#181A12] dark:before:bg-blk/40" />
      <Hero
        pageName="Resources"
        year="2025"
        colorScheme="neutral"
        stripes={
          <HeroStripes
            className="-scale-x-100 dark:data-[loaded=true]:opacity-80"
            evenClassName="bg-[linear-gradient(180deg,hsl(var(--color-sec-light))_0%,hsl(319deg_100%_90%_/_0.2)_100%)] dark:bg-[linear-gradient(180deg,hsl(var(--color-sec-dark))_0%,hsl(var(--color-neu-100))_100%)]"
            oddClassName="bg-[linear-gradient(180deg,hsl(319deg_100%_90%_/_0.2)_0%,hsl(var(--color-sec-base))_100%)] dark:bg-[linear-gradient(180deg,hsl(var(--color-sec-dark))_0%,hsl(var(--color-neu-0))_100%)]"
          />
        }
      >
        <Button
          href="mailto:graphql_events@linuxfoundation.org"
          className="w-fit"
        >
          Talk to us
        </Button>
      </Hero>
      <main className="gql-all-anchors-focusable gql-conf-navbar-strip text-neu-900 before:bg-white/40 before:dark:bg-blk/30">
        <div className="gql-container gql-section gql-prose xl:mb-16 xl:mt-8">
          <Resources
            toc={toc}
            components={{
              a: (props: React.AnchorHTMLAttributes<HTMLAnchorElement>) => {
                const isExternal = props.href?.startsWith("http")
                if (isExternal) {
                  return (
                    <a {...props} target="_blank" rel="noopener noreferrer" />
                  )
                }

                return <a {...props} />
              },
              h3: (props: React.HTMLAttributes<HTMLHeadingElement>) => {
                return (
                  <h3
                    className="typography-menu border-t border-neu-100 pt-2 text-pri-base dark:border-neu-50 dark:text-pri-light"
                    {...props}
                  >
                    {props.children}
                  </h3>
                )
              },
            }}
          />
        </div>
      </main>
    </>
  )
}
