import { fileURLToPath } from "node:url"

import { unified } from "@astrojs/markdown-remark"
import mdx from "@astrojs/mdx"
import node from "@astrojs/node"
import react from "@astrojs/react"
import sitemap from "@astrojs/sitemap"
import vercel from "@astrojs/vercel"
import type { AstroIntegration } from "astro"
import { defineConfig, fontProviders } from "astro/config"
import svgr from "vite-plugin-svgr"

import { blurPlaceholder } from "./plugins/blur-placeholder"
import { clientPaint } from "./plugins/client-paint"
import { rehypePlugins, remarkPlugins } from "./plugins/markdown"
import { pageMap } from "./plugins/page-map"
import { pagefindDev } from "./plugins/pagefind-dev"
import { reactMdx } from "./plugins/react-mdx"
import { redirectsFromVercelJson } from "./plugins/redirects"
import { resourceQuery } from "./plugins/resource-query"

const root = (path: string) => fileURLToPath(new URL(path, import.meta.url))

const CONTENT_DIR = "src/content"

/** The one remote host whose images are resized: speaker photos from Sched. */
const remotePatterns = [
  { protocol: "https" as const, hostname: "avatars.sched.co" },
]

/**
 * Production runs on Vercel. Any other build (local preview, CI, self-hosting)
 * produces a standalone Node server: `pnpm build && pnpm start`.
 */
const isVercel = !!process.env.VERCEL

/** SVGO pass + JSX, as `*.svg?svgr` imports have always been processed. */
const svgrWithSvgo: NonNullable<Parameters<typeof svgr>[0]>["svgrOptions"] = {
  plugins: ["@svgr/plugin-svgo", "@svgr/plugin-jsx"],
  svgoConfig: {
    plugins: [
      {
        name: "preset-default",
        params: {
          overrides: {
            minifyStyles: false,
            removeViewBox: false,
            removeTitle: false,
          },
        },
      },
      "removeXMLNS",
      "removeXlink",
      "prefixIds",
    ],
  },
}

/**
 * `/resources/internal/` and `/workroom/` are tools for people working on the
 * site. They exist in `astro dev` and on Vercel preview deployments, never in
 * production, which is why they live in `src/dev-pages` and not `src/pages`.
 */
const developmentPages: AstroIntegration = {
  name: "graphql-org:development-pages",
  hooks: {
    "astro:config:setup"({ command, injectRoute }) {
      if (command !== "dev" && process.env.VERCEL_ENV !== "preview") return
      injectRoute({
        pattern: "/resources/internal",
        entrypoint: "./src/dev-pages/resources/internal.astro",
      })
      injectRoute({
        pattern: "/workroom",
        entrypoint: "./src/dev-pages/workroom.astro",
      })
    },
  },
}

/**
 * Static social images are drawn on worker threads while routes are
 * prerendered concurrently — see `src/lib/image-response.ts`.
 */
const socialImageWorkers: AstroIntegration = {
  name: "graphql-org:social-image-workers",
  hooks: {
    "astro:build:start": () => {
      process.env.SOCIAL_IMAGE_WORKERS = "1"
    },
    "astro:build:done": () => {
      delete process.env.SOCIAL_IMAGE_WORKERS
    },
  },
}

const markdownProcessor = unified({
  remarkPlugins: remarkPlugins({
    tabsModule: "@/components/docs/tabs",
  }) as never,
  rehypePlugins: rehypePlugins() as never,
})

export default defineConfig({
  site: "https://graphql.org",
  trailingSlash: "always",
  // Every page is prerendered. The adapter is there for the three endpoints
  // that answer per request (`/og/`, `/api/contributors/`, the meetup banner).
  output: "static",
  adapter: isVercel
    ? vercel({
        imagesConfig: {
          sizes: [
            16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920,
            2048, 3840,
          ],
          formats: ["image/webp"],
          minimumCacheTTL: 60,
          remotePatterns,
        },
      })
    : node({ mode: "standalone" }),
  // Astro's own image endpoint, which resizes images in `astro dev` and in the
  // Node build. On Vercel, Vercel's optimizer does it (`imagesConfig` above).
  image: { remotePatterns },
  build: {
    // Routes are rendered a few at a time, so that the social image workers
    // all have something to do.
    concurrency: 8,
  },
  redirects: redirectsFromVercelJson(
    new URL("./vercel.json", import.meta.url),
    {
      contentDir: new URL("./src/content/", import.meta.url),
    },
  ),
  // Navigations are document loads; fetch the next page when a link is hovered.
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  markdown: { processor: markdownProcessor, syntaxHighlight: false },
  integrations: [
    react(),
    clientPaint(),
    mdx({ processor: markdownProcessor, syntaxHighlight: false }),
    sitemap({
      // Tools for people working on the site, on preview deployments only,
      // and the standalone Wrapped story.
      filter: page =>
        !/\/(workroom|resources\/internal|wrapped-2026)\/$/.test(page),
      // A last segment with a dot in it (`/speakers/jane.doe/`) reads as a
      // file name: Vercel serves that page without the slash and redirects
      // the other form, as Next.js did.
      serialize: item => ({
        ...item,
        url: item.url.replace(/(\/[^/]+\.\w+)\/$/, "$1"),
      }),
    }),
    pagefindDev(),
    developmentPages,
    socialImageWorkers,
  ],
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Host Grotesk",
      cssVariable: "--font-sans",
      fallbacks: ["sans-serif"],
      options: {
        variants: [
          {
            src: ["./src/app/fonts/HostGrotesk-VariableFont_wght.woff2"],
            weight: "300 800",
            style: "normal",
          },
          {
            src: ["./src/app/fonts/HostGrotesk-Italic-VariableFont_wght.woff2"],
            weight: "300 800",
            style: "italic",
          },
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: "Commit Mono",
      cssVariable: "--font-mono",
      fallbacks: ["monospace"],
      options: {
        variants: [
          {
            src: ["./src/app/fonts/CommitMono-VariableFont.woff2"],
            weight: "200 700",
            style: "normal",
            featureSettings:
              "'ss01' on, 'ss02' on, 'ss04' on, 'ss05' on, 'cv08' on",
          },
        ],
      },
    },
    // Brand guidelines page: the typeface the wordmark is set in.
    {
      provider: fontProviders.google(),
      name: "Rubik",
      cssVariable: "--font-rubik",
      weights: [300],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["sans-serif"],
    },
    // The 2023 and 2024 conference sites.
    {
      provider: fontProviders.google(),
      name: "Roboto Flex",
      cssVariable: "--font-roboto-flex",
      weights: ["100 1000"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["sans-serif"],
    },
  ],
  vite: {
    build: {
      // esbuild keeps numbers as written; lightningcss rounds them to five
      // decimals, which is enough to move a line by a pixel now and then.
      cssMinify: "esbuild",
      // Stylesheets that belong to one section (the landing page, the code
      // editor) are a few kB each: inline them instead of spending a
      // render-blocking request on each. The shared stylesheet stays a file,
      // cached across pages. Other assets keep Vite's default limit.
      // (`cssCodeSplit: false` is not the answer: it yields two site-wide
      // files, both render-blocking on every page.)
      assetsInlineLimit: (file, content) =>
        file.endsWith(".css") ? content.length < 12 * 1024 : undefined,
    },
    define: {
      // How `@/lib/image` asks for a resized image: Vercel's optimizer in
      // production, Astro's endpoint (`image` above) everywhere else.
      "import.meta.env.PUBLIC_IMAGE_OPTIMIZER": JSON.stringify(
        isVercel
          ? "/_vercel/image?url={url}&w={width}&q={quality}"
          : "/_image/?href={url}&w={width}&q={quality}&f=webp",
      ),
    },
    plugins: [
      pageMap({ contentDir: CONTENT_DIR }),
      reactMdx(),
      blurPlaceholder(),
      resourceQuery(),
      // `*.svg?svgr` → React component. Files in an `icons/` directory go
      // through SVGO's defaults; everything else keeps its viewBox and title.
      svgr({
        include: /[\\/]icons[\\/].+\.svg\?svgr$/,
        svgrOptions: { plugins: ["@svgr/plugin-svgo", "@svgr/plugin-jsx"] },
      }),
      svgr({
        include: "**/*.svg?svgr",
        exclude: /[\\/]icons[\\/]/,
        svgrOptions: svgrWithSvgo,
      }),
    ],
    resolve: {
      alias: {
        "@": root("./src"),
        public: root("./public"),
      },
    },
  },
})
