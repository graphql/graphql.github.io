/**
 * Runnable GraphQL editor (CodeMirror).
 *
 * Heavy: render it as an island that stays off the critical path —
 * `<InteractiveCodeBlock client:paint code="…" />` — which is what runnable
 * fences in content pages compile to (see `src/remark-graphiql-comment.js`).
 */
export { default as InteractiveCodeBlock } from "./mini-graphiQL"
