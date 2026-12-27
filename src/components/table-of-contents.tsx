// todo: paste table of contents from Nextra and customize styles

import { clsx } from "clsx"
import type { Heading } from "@/components/docs/normalize-pages"
import { removeLinks } from "@/components/docs/remove-links"
import { useActiveAnchor } from "@/components/docs/active-anchor"
import {
  getEditUrl,
  getFeedbackUrl,
  themeConfig,
} from "@/components/docs/theme-config"
import { useEffect, useRef, type ReactElement } from "react"
import scrollIntoView from "scroll-into-view-if-needed"

import { Anchor } from "../app/conf/_design-system/anchor"
import { BackToTop } from "./back-to-top"

export type TableOfContentsProps = {
  toc: Heading[]
  filePath: string
  pageTitle: string
}

const linkClassName = clsx(
  "text-xs",
  "text-neu-700",
  "hover:text-neu-800 hover:underline",
)

export function TableOfContents({
  toc,
  filePath,
  pageTitle,
}: TableOfContentsProps): ReactElement {
  const activeAnchor = useActiveAnchor()
  const tocRef = useRef<HTMLUListElement>(null)

  const hasHeadings = toc.length > 0

  const activeSlug = Object.entries(activeAnchor).find(
    ([, { isActive }]) => isActive,
  )?.[0]
  const activeIndex = toc.findIndex(({ id }) => id === activeSlug)

  useEffect(() => {
    if (!activeSlug) return
    const anchor = tocRef.current?.querySelector(`a[href="#${activeSlug}"]`)

    if (anchor) {
      scrollIntoView(anchor, {
        behavior: "smooth",
        block: "center",
        inline: "center",
        scrollMode: "always",
        boundary: tocRef.current!.parentElement,
      })
    }
  }, [activeSlug])

  return (
    <div
      className={clsx(
        "nextra-scrollbar sticky top-16 overflow-y-auto px-4 pt-6 text-sm [hyphens:auto]",
        "max-h-[calc(100vh-var(--nextra-navbar-height)-env(safe-area-inset-bottom))] 2xl:ltr:-mr-4 2xl:rtl:-ml-4",
      )}
    >
      {hasHeadings && (
        <>
          <p className="typography-menu mb-4 text-xs">
            {themeConfig.toc.title}
          </p>
          <ul ref={tocRef}>
            {toc.map(({ id, value, depth }) => (
              <li className="_my-2 _scroll-my-6 _scroll-py-6" key={id}>
                <a
                  href={`#${id}`}
                  className={clsx(
                    "gql-focus-visible break-words text-neu-700 hover:text-neu-800 hover:underline contrast-more:text-neu-900",
                    {
                      2: "",
                      3: "ltr:ml-4 rtl:mr-4",
                      4: "ltr:ml-8 rtl:mr-8",
                      5: "ltr:ml-12 rtl:mr-12",
                      6: "ltr:ml-16 rtl:mr-16",
                    }[depth],
                    "block",
                    activeAnchor[id]?.isActive
                      ? "text-pri-base contrast-more:!text-pri-base dark:text-pri-light"
                      : "",
                  )}
                >
                  {removeLinks(value)}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}

      <div
        className={clsx(
          hasHeadings &&
            "nextra-toc-footer mt-8 bg-[rgb(var(--nextra-bg))] pt-8",
          "sticky bottom-0 flex flex-col items-start gap-2 pb-8",
          "-mx-1 px-1", // to hide focused toc links
        )}
      >
        <Anchor
          className={linkClassName}
          href={getFeedbackUrl(pageTitle) as `http${string}`}
        >
          {themeConfig.feedback.content}
        </Anchor>

        <a
          className={clsx("nextra-focus", linkClassName)}
          href={getEditUrl(filePath)}
        >
          {themeConfig.editLink.content}
        </a>

        <BackToTop className={linkClassName} hidden={activeIndex < 2}>
          {null}
        </BackToTop>
      </div>
    </div>
  )
}
