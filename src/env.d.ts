/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** URL of a resized image, with `{url}`, `{width}` and `{quality}`. */
  readonly PUBLIC_IMAGE_OPTIMIZER?: string
}

declare module "virtual:page-map" {
  import type { PageMapItem } from "@/components/docs/normalize-pages"
  export const pageMap: PageMapItem[]
}

declare module "virtual:page-map/nav" {
  import type { PageMapItem } from "@/components/docs/normalize-pages"
  export const pageMap: PageMapItem[]
}

// An MDX file as a React component (see `plugins/react-mdx.ts`).
declare module "*.mdx?react" {
  import type { ComponentType, FC } from "react"
  const ReactComponent: FC<
    { components?: Record<string, ComponentType<any> | string> } & Record<
      string,
      unknown
    >
  >
  export default ReactComponent
}

declare module "*.svg?svgr" {
  const content: React.FC<React.SVGProps<SVGElement> & { title?: string }>
  export default content
}

declare module "*.svg?resource" {
  const url: string
  export default url
}
