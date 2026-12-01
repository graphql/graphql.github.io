/**
 * @file Element styles for library READMEs on the code page.
 *
 * READMEs are rendered to static HTML at build time (`./data.tsx`). These are
 * the docs theme's default prose styles; headings are flattened to bold text
 * so a README cannot disturb the page's heading outline.
 */
import cn from "clsx"
import type { ComponentProps } from "react"

import { classes as buttonClasses } from "@/components/docs/button"
import { Code } from "@/components/docs/code"
import { WordWrapIcon } from "@/components/docs/icons"

const Heading = (props: ComponentProps<"strong">) => <strong {...props} />

function Pre({
  children,
  className,
  "data-filename": _filename,
  "data-copy": _copy,
  "data-language": _language,
  "data-word-wrap": hasWordWrap,
  ...props
}: ComponentProps<"pre"> & Record<`data-${string}`, string | undefined>) {
  return (
    <div
      className="nextra-code _relative [&:not(:first-child)]:_mt-6"
      data-code-block=""
    >
      <pre
        className={cn(
          "nextra-focus",
          "_overflow-x-auto _subpixel-antialiased _text-[.9em]",
          "_bg-white dark:_bg-black _py-4",
          "_ring-1 _ring-inset _ring-gray-300 dark:_ring-neutral-700",
          "contrast-more:_ring-gray-900 contrast-more:dark:_ring-gray-50",
          "contrast-more:_contrast-150",
          "_rounded-md",
          className,
        )}
        {...props}
      >
        {children}
      </pre>
      <div
        className={cn(
          "_opacity-0 _transition [div:hover>&]:_opacity-100 focus-within:_opacity-100",
          "_flex _gap-1 _absolute _right-4",
          "_top-2",
        )}
      >
        {hasWordWrap === "" && (
          <button
            type="button"
            data-toggle-word-wrap=""
            className={cn(
              "_transition focus-visible:nextra-focusable",
              buttonClasses.border,
              "_rounded-md _p-1.5",
              "md:_hidden",
            )}
            title="Toggle word wrap"
          >
            <WordWrapIcon height="16" />
          </button>
        )}
      </div>
    </div>
  )
}

function Link({ href = "", className, ...props }: ComponentProps<"a">) {
  const external = /https?:\/\//.test(href)
  return (
    <a
      className={cn(
        "nextra-focus",
        "_text-primary-600 _underline hover:_no-underline _decoration-from-font [text-underline-position:from-font]",
        className,
      )}
      href={href}
      {...(external && { target: "_blank", rel: "noreferrer" })}
      {...props}
    />
  )
}

export const readmeComponents = {
  h1: Heading,
  h2: Heading,
  h3: Heading,
  h4: Heading,
  h5: Heading,
  h6: Heading,
  a: Link,
  pre: Pre,
  code: Code,
  p: (props: ComponentProps<"p">) => (
    <p className="[&:not(:first-child)]:_mt-6 _leading-7" {...props} />
  ),
  ul: (props: ComponentProps<"ul">) => (
    <ul
      className="[:is(ol,ul)_&]:_my-3 [&:not(:first-child)]:_mt-6 _list-disc ltr:_ml-6 rtl:_mr-6"
      {...props}
    />
  ),
  ol: (props: ComponentProps<"ol">) => (
    <ol
      className="[:is(ol,ul)_&]:_my-3 [&:not(:first-child)]:_mt-6 _list-decimal ltr:_ml-6 rtl:_mr-6"
      {...props}
    />
  ),
  li: (props: ComponentProps<"li">) => <li className="_my-2" {...props} />,
  blockquote: (props: ComponentProps<"blockquote">) => (
    <blockquote
      className={cn(
        "[&:not(:first-child)]:_mt-6 _border-gray-300 _italic _text-gray-700 dark:_border-gray-700 dark:_text-gray-400",
        "ltr:_border-l-2 ltr:_pl-6 rtl:_border-r-2 rtl:_pr-6",
      )}
      {...props}
    />
  ),
  hr: (props: ComponentProps<"hr">) => (
    <hr
      className="_my-8 _border-neutral-200/70 contrast-more:_border-neutral-400 dark:_border-primary-100/10 contrast-more:dark:_border-neutral-400"
      {...props}
    />
  ),
  table: ({ className, ...props }: ComponentProps<"table">) => (
    <table
      className={cn(
        "_not-prose _block _overflow-x-auto",
        "nextra-scrollbar [&:not(:first-child)]:_mt-6 _p-0",
        className,
      )}
      {...props}
    />
  ),
  tr: ({ className, ...props }: ComponentProps<"tr">) => (
    <tr
      className={cn(
        "_m-0 _border-t _border-gray-300 _p-0 dark:_border-gray-600",
        "even:_bg-gray-100 even:dark:_bg-gray-600/20",
        className,
      )}
      {...props}
    />
  ),
  th: ({ className, ...props }: ComponentProps<"th">) => (
    <th
      className={cn(
        "_m-0 _border _border-gray-300 _px-4 _py-2 _font-semibold dark:_border-gray-600",
        className,
      )}
      {...props}
    />
  ),
  td: ({ className, ...props }: ComponentProps<"td">) => (
    <td
      className={cn(
        "_m-0 _border _border-gray-300 _px-4 _py-2 dark:_border-gray-600",
        className,
      )}
      {...props}
    />
  ),
}
