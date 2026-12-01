import type { AstroIntegration } from "astro"

/**
 * `client:paint` — hydrate once the page has finished appearing.
 *
 *   <Navbar client:paint />
 *
 * `client:load` and `client:idle` start downloading an island's code while
 * the browser is still fetching the stylesheet, fonts and hero image. Module
 * scripts are fetched at high priority, so on a slow connection they push the
 * first and the largest paint back. This directive waits until the page has
 * painted and nothing larger has appeared for half a second (at most 2.5 s
 * after first paint), or until the visitor moves the pointer, touches the
 * page or presses a key, whichever comes first. Everything server-rendered is
 * on screen by then, so it is the default for islands at the top of a page.
 */
export function clientPaint(): AstroIntegration {
  return {
    name: "graphql-org:client-paint",
    hooks: {
      "astro:config:setup": ({ addClientDirective }) => {
        addClientDirective({
          name: "paint",
          entrypoint: new URL("./client-paint-directive.ts", import.meta.url),
        })
      },
    },
  }
}
