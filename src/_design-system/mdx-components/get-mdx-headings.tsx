/**
 * @file MDX heading components.
 *
 * Each h2–h6 with an id gets a permalink anchor. The table of contents and
 * the sidebar find these anchors in the DOM to track the active section (see
 * `@/components/docs/active-anchor`), so the headings themselves stay static.
 */

import { clsx } from "clsx"

const headingClasses = {
  h1: "typography-h2 mt-2",
  h2: "typography-h3 mt-10",
  h3: "typography-body-lg mt-8",
  h4: "typography-body-md font-semibold mt-8",
  h5: "typography-label",
  h6: "typography-label",
}

const createHeading = (Tag: `h${2 | 3 | 4 | 5 | 6}`) =>
  function Heading({
    children,
    id,
    className,
    ...props
  }: React.ComponentPropsWithoutRef<"h2"> & {
    size?: "h1" | "h2" | "h3" | "h4" | "h5" | "h6"
  }): React.ReactElement {
    return (
      <Tag
        id={id}
        className={
          className === "sr-only"
            ? // can be added by footnotes
              "sr-only"
            : clsx(headingClasses[props.size || Tag], "text-neu-900", className)
        }
        {...props}
      >
        {children}
        {id && (
          <a
            href={`#${id}`}
            className="nextra-focus subheading-anchor"
            aria-label="Permalink for this section"
          />
        )}
      </Tag>
    )
  }

export function getMdxHeadings() {
  return {
    h1: (props: React.ComponentPropsWithoutRef<"h1">) => (
      <h1
        {...props}
        className={clsx(headingClasses.h1, "text-neu-900", props.className)}
      />
    ),
    h2: createHeading("h2"),
    h3: createHeading("h3"),
    h4: createHeading("h4"),
    h5: createHeading("h5"),
    h6: createHeading("h6"),
  }
}
