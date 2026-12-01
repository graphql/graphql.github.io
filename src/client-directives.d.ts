// `client:paint`: see `plugins/client-paint.ts`.
// Kept out of `env.d.ts`: an augmentation has to live in a module, and the
// declarations in that file have to stay global.
import "astro"

declare module "astro" {
  interface AstroClientDirectives {
    "client:paint"?: boolean
  }
}
