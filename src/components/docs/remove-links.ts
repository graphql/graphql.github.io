/**
 * @file Extracted from Nextra 3.3.1 (MIT).
 */
import {
  Children,
  cloneElement,
  type ReactElement,
  type ReactNode,
} from "react"

type WithProps = ReactElement<{ href?: string; children?: ReactNode }>

function isLink(node: ReactNode): node is WithProps {
  return (
    !!node &&
    typeof node === "object" &&
    "props" in node &&
    !!(node as WithProps).props.href
  )
}

/** Strips anchors out of a heading so it can be used as link text. */
export function removeLinks(node: ReactNode): ReactNode {
  if (typeof node === "string") return node
  return Children.map(node, child => {
    let current: ReactNode = child
    if (isLink(current)) current = current.props.children
    if (typeof current === "string") return current
    if (Array.isArray(current)) return removeLinks(current)
    if (!current || typeof current !== "object" || !("props" in current)) {
      return current
    }
    const element = current as WithProps
    return cloneElement(element, {
      children: removeLinks(element.props.children),
    })
  })
}
