import { useEffect, useRef, useState } from "react"
import Zoom from "react-medium-image-zoom"

import Image from "@/lib/image"

export interface ZoomableImageProps {
  src: string
  alt?: string
  width?: string | number
  height?: string | number
}

/**
 * An image in prose: click to zoom, unless it is inside a link.
 *
 * This is what a Markdown image (`![alt](src)`) compiles to on content pages
 * (see `remarkImages` in `plugins/markdown.ts`), as an island that hydrates
 * when the image scrolls into view.
 */
export function ZoomableImage({
  src,
  alt = "",
  width,
  height,
}: ZoomableImageProps) {
  const imgRef = useRef<HTMLImageElement>(null)
  const [isInsideAnchor, setIsInsideAnchor] = useState(false)
  useEffect(() => {
    setIsInsideAnchor(imgRef.current!.closest("a") !== null)
  }, [])

  const img =
    width && height ? (
      <Image
        ref={imgRef}
        src={{ src, width: Number(width), height: Number(height) }}
        alt={alt}
        placeholder="empty"
      />
    ) : (
      <img ref={imgRef} src={src} alt={alt || undefined} />
    )

  if (isInsideAnchor) return img

  return (
    <Zoom zoomMargin={40} zoomImg={{ src, alt }} wrapElement="span">
      {img}
    </Zoom>
  )
}
