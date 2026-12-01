/**
 * @file Inline/block `<code>` extracted from Nextra 3.3.1 (MIT).
 */
import cn from "clsx"
import type { ComponentProps, ReactElement } from "react"

export function Code({
  children,
  className,
  "data-language": _language,
  ...props
}: ComponentProps<"code"> & { "data-language"?: string }): ReactElement {
  return (
    <code
      className={cn(
        "nextra-code",
        "data-line-numbers" in props && "[counter-reset:line]",
        className,
      )}
      dir="ltr"
      {...props}
    >
      {children}
    </code>
  )
}
