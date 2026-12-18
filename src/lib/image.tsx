import { forwardRef } from "react"

/**
 * What a static image import resolves to (`import photo from "./photo.jpg"`).
 * The blur fields are the 8px preview added by `plugins/blur-placeholder.ts`,
 * shown behind `placeholder="blur"` images while they load.
 */
export interface StaticImageData {
  src: string
  width: number
  height: number
  format?: string
  blurDataURL?: string
  blurWidth?: number
  blurHeight?: number
}

type PlaceholderValue = "blur" | "empty" | `data:image/${string}`

export interface ImageProps
  extends Omit<
    React.ImgHTMLAttributes<HTMLImageElement>,
    "src" | "width" | "height" | "placeholder" | "alt"
  > {
  src: string | StaticImageData
  alt: string
  width?: number | `${number}`
  height?: number | `${number}`
  /** Stretch to the nearest positioned ancestor instead of using width/height. */
  fill?: boolean
  /** Load eagerly with high fetch priority. Use for the LCP image only. */
  priority?: boolean
  quality?: number
  placeholder?: PlaceholderValue
  blurDataURL?: string
  unoptimized?: boolean
}

// Same ladders Next.js used, so the optimizer keeps serving the same variants.
const DEVICE_SIZES = [640, 750, 828, 1080, 1200, 1920, 2048, 3840]
const IMAGE_SIZES = [16, 32, 48, 64, 96, 128, 256, 384]
const ALL_SIZES = [...IMAGE_SIZES, ...DEVICE_SIZES]

/**
 * URL of a resized image, with `{url}`, `{width}` and `{quality}` to fill in:
 * Vercel's optimizer in production, Astro's image endpoint everywhere else
 * (see `astro.config.ts`). Unset: images are served as they are.
 */
const OPTIMIZER = import.meta.env.PUBLIC_IMAGE_OPTIMIZER

function optimizedUrl(src: string, width: number, quality: number) {
  return OPTIMIZER!
    .replace("{url}", encodeURIComponent(src))
    .replace("{width}", String(width))
    .replace("{quality}", String(quality))
}

function getWidths(width: number | undefined, sizes: string | undefined) {
  if (sizes) {
    const percentages = [...sizes.matchAll(/(^|\s)(1?\d?\d)vw/g)].map(match =>
      Number(match[2]),
    )
    if (percentages.length) {
      const smallest = Math.min(...percentages) * 0.01
      return {
        widths: ALL_SIZES.filter(size => size >= DEVICE_SIZES[0] * smallest),
        kind: "w" as const,
      }
    }
    return { widths: ALL_SIZES, kind: "w" as const }
  }
  if (typeof width !== "number") {
    return { widths: DEVICE_SIZES, kind: "w" as const }
  }
  const widths = [
    ...new Set(
      [width, width * 2].map(
        target => ALL_SIZES.find(size => size >= target) || ALL_SIZES.at(-1)!,
      ),
    ),
  ]
  return { widths, kind: "x" as const }
}

const blurSvg = (blurDataURL: string, width?: number, height?: number) => {
  const viewBox = width && height ? `viewBox='0 0 ${width} ${height}'` : ""
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' ${viewBox}><filter id='b' color-interpolation-filters='sRGB'><feGaussianBlur stdDeviation='20'/><feColorMatrix values='1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 100 -1' result='s'/><feFlood x='0' y='0' width='100%' height='100%'/><feComposite operator='out' in='s'/><feComposite in2='SourceGraphic'/><feGaussianBlur stdDeviation='20'/></filter><image width='100%' height='100%' x='0' y='0' preserveAspectRatio='none' style='filter: url(%23b);' href='${blurDataURL}'/></svg>`
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg).replace(/%23b/g, "%2523b")}")`
}

/**
 * Responsive image. Emits `width`/`height` (or fill styles) so layout never
 * shifts, lazy-loads unless `priority`, and builds a `srcset` against the
 * image optimizer when one is configured.
 */
const Image = forwardRef<HTMLImageElement, ImageProps>(function Image(
  {
    src,
    alt,
    width,
    height,
    fill,
    priority,
    quality = 75,
    placeholder = "empty",
    blurDataURL,
    unoptimized,
    sizes,
    style,
    loading,
    decoding = "async",
    ...rest
  },
  ref,
) {
  // A static import is an object — or, for `.svg`, a function carrying the
  // same `src`/`width`/`height` fields.
  const isStatic = typeof src !== "string"
  const url = isStatic ? src.src : src
  let w = width === undefined ? undefined : Number(width)
  let h = height === undefined ? undefined : Number(height)

  if (isStatic && !fill) {
    // Only one dimension given: keep the intrinsic aspect ratio.
    if (w === undefined && h === undefined) {
      w = src.width
      h = src.height
    } else if (w === undefined) {
      w = Math.round((src.width / src.height) * h!)
    } else if (h === undefined) {
      h = Math.round((src.height / src.width) * w)
    }
  }

  const isVector = url.split("?")[0].endsWith(".svg")
  const optimize =
    !!OPTIMIZER &&
    !unoptimized &&
    !isVector &&
    !url.startsWith("data:") &&
    !url.startsWith("blob:")

  let srcSet: string | undefined
  let finalSrc = url
  let finalSizes = sizes
  if (optimize) {
    if (!sizes && fill) finalSizes = "100vw"
    const { widths, kind } = getWidths(w, finalSizes)
    srcSet = widths
      .map(
        (candidate, index) =>
          `${optimizedUrl(url, candidate, quality)} ${kind === "w" ? candidate : index + 1}${kind}`,
      )
      .join(", ")
    finalSrc = optimizedUrl(url, widths.at(-1)!, quality)
  }

  const blur =
    placeholder === "blur"
      ? blurDataURL || (isStatic ? src.blurDataURL : undefined)
      : placeholder.startsWith("data:image/")
        ? placeholder
        : undefined

  return (
    <img
      ref={ref}
      alt={alt}
      loading={loading ?? (priority ? undefined : "lazy")}
      fetchPriority={priority ? "high" : undefined}
      width={fill ? undefined : w}
      height={fill ? undefined : h}
      decoding={decoding}
      data-fill={fill ? "" : undefined}
      // Cleared by the inline script in the base layout once the image paints.
      data-blur={blur ? "" : undefined}
      style={{
        ...(fill && {
          position: "absolute",
          height: "100%",
          width: "100%",
          left: 0,
          top: 0,
          right: 0,
          bottom: 0,
        }),
        color: "transparent",
        ...(blur && {
          backgroundSize: style?.objectFit || "cover",
          backgroundPosition: style?.objectPosition || "50% 50%",
          backgroundRepeat: "no-repeat",
          backgroundImage:
            isStatic && src.blurWidth && src.blurHeight && !blurDataURL
              ? // The preview scaled up 40×, as `next/image` drew it.
                blurSvg(blur, src.blurWidth * 40, src.blurHeight * 40)
              : blurSvg(blur, w, h),
        }),
        ...style,
      }}
      sizes={finalSizes}
      srcSet={srcSet}
      src={finalSrc}
      {...rest}
    />
  )
})

export default Image
