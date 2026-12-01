import sharp from "sharp"
import type { Plugin } from "vite"

const RASTER = /\.(png|jpe?g|webp|avif)$/
const SIZE = 8
const previews = new Map<string, Promise<Preview>>()

interface Preview {
  blurDataURL: string
  blurWidth: number
  blurHeight: number
}

async function preview(file: string): Promise<Preview> {
  const format = /\.png$/.test(file)
    ? "png"
    : /\.jpe?g$/.test(file)
      ? "jpeg"
      : "webp"
  const { data, info } = await sharp(file)
    .resize(SIZE, SIZE, { fit: "inside" })
    .toFormat(format, { quality: 70 })
    .toBuffer({ resolveWithObject: true })
  return {
    blurDataURL: `data:image/${format};base64,${data.toString("base64")}`,
    blurWidth: info.width,
    blurHeight: info.height,
  }
}

/**
 * Gives every imported photo a tiny preview of itself:
 *
 *   import photo from "./photo.webp"
 *   photo.blurDataURL  // 8px-wide data URL
 *
 * `@/lib/image` paints it behind `<Image placeholder="blur">` until the real
 * image arrives. Astro's own image modules carry `src`, `width` and `height`;
 * this adds to them, on the server and in client bundles alike, so an island
 * hydrates to the markup it was rendered with.
 */
export function blurPlaceholder(): Plugin {
  return {
    name: "graphql-org:blur-placeholder",
    enforce: "post",
    async transform(code, id) {
      if (!RASTER.test(id) || !/^export default /m.test(code)) return
      if (!previews.has(id)) previews.set(id, preview(id))
      const fields = await previews.get(id)!
      return {
        code:
          code.replace(/^export default /m, "const __image = ") +
          `\nObject.assign(__image, ${JSON.stringify(fields)});\nexport default __image;`,
        map: null,
      }
    },
  }
}
