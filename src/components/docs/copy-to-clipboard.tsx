import cn from "clsx"
import type { ReactElement } from "react"

import { classes } from "./button"
import { CheckIcon, CopyIcon } from "./icons"

/**
 * "Copy code" button for a code block.
 *
 * Rendered as plain markup so code blocks in static content need no
 * hydration. The click is handled by one delegated listener for the whole
 * page (`src/layouts/code-block-script.astro`), which copies the text of the
 * nearest code block and flips `data-copied` for two seconds.
 */
export function CopyToClipboard({
  className,
  tabIndex,
}: {
  className?: string
  tabIndex?: number
}): ReactElement {
  return (
    <button
      type="button"
      title="Copy code"
      tabIndex={tabIndex}
      data-copy-code=""
      className={cn(
        "_transition focus-visible:nextra-focusable group/copy",
        classes.border,
        "_rounded-md _p-1.5",
        className,
      )}
    >
      <CopyIcon
        height="16"
        className="nextra-copy-icon group-data-[copied]/copy:hidden"
      />
      <CheckIcon
        height="16"
        className="nextra-copy-icon hidden group-data-[copied]/copy:block"
      />
    </button>
  )
}
