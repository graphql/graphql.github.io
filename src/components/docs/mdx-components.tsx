/**
 * @file How Markdown elements render on content pages.
 *
 * Passed to `<Content components={…} />` in `src/layouts/docs-layout.astro`.
 * The element styles are the ones Nextra's docs theme applied (its CSS is
 * vendored in `src/nextra-theme-docs.css`); links, code blocks and headings
 * are the site's own components.
 */
import cn from "clsx"
import type { ComponentProps, ComponentType } from "react"

import { mdxComponents } from "@/_design-system/mdx-components"

import { Code } from "./code"

const HTML_TO_REACT: Record<string, string> = {
  class: "className",
  tabindex: "tabIndex",
  colspan: "colSpan",
  rowspan: "rowSpan",
  for: "htmlFor",
  srcset: "srcSet",
  crossorigin: "crossOrigin",
  allowfullscreen: "allowFullScreen",
  frameborder: "frameBorder",
  datetime: "dateTime",
  readonly: "readOnly",
  maxlength: "maxLength",
  autoplay: "autoPlay",
  playsinline: "playsInline",
}

function parseStyle(style: string) {
  const result: Record<string, string> = {}
  for (const declaration of style.split(";")) {
    const index = declaration.indexOf(":")
    if (index === -1) continue
    const property = declaration.slice(0, index).trim()
    const name = property.startsWith("--")
      ? property
      : property.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())
    result[name] = declaration.slice(index + 1).trim()
  }
  return result
}

/**
 * Astro's MDX hands element overrides their attributes as written in HTML
 * (`class`, `tabindex`, a `style` string). React components want the DOM
 * property names, so every override goes through this adapter.
 */
function fromHtml<P extends object>(Component: ComponentType<P>) {
  return function HtmlProps(props: Record<string, unknown>) {
    const mapped: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(props)) {
      if (key === "style" && typeof value === "string") {
        mapped.style = parseStyle(value)
      } else {
        mapped[HTML_TO_REACT[key] || key] = value
      }
    }
    return <Component {...(mapped as P)} />
  }
}

const components = {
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
        "_not-prose",
        "_block _overflow-x-auto",
        "nextra-scrollbar [&:not(:first-child)]:_mt-6 _p-0",
        className,
      )}
      {...props}
    />
  ),
  p: (props: ComponentProps<"p">) => (
    <p className="[&:not(:first-child)]:_mt-6 _leading-7" {...props} />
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
  code: Code,
  ...mdxComponents,
}

export const docsMdxComponents = Object.fromEntries(
  Object.entries(components).map(([tag, Component]) => [
    tag,
    fromHtml(Component as ComponentType<object>),
  ]),
)
