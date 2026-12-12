---
name: "@paymos/graphql"
description: GraphQL SDL schema, typed resolvers, per-request DataLoaders, and verified webhook handler for integrating Paymos crypto payments into Apollo Server, GraphQL Yoga, and graphql-js.
url: https://paymos.io/docs/server-sdks
github: Paymos-labs/graphql-paymos
npm: "@paymos/graphql"
tags:
  - tools-and-libraries
  - tools
---

`@paymos/graphql` integrates the [Paymos Merchant API v1](https://paymos.io/docs/server-sdks) into GraphQL servers with zero runtime dependencies beyond `graphql` (`^16.8.0`). It ships modular GraphQL SDL (`@paymos/graphql/sdl`), typed resolvers with authorization hooks, bounded per-request DataLoaders for relational fields, and a standalone Web Fetch webhook handler (`@paymos/graphql/webhooks`) with constant-time `X-Webhook-Signature` verification.

- Works with Apollo Server, GraphQL Yoga, Envelop, Mercurius, and plain `graphql-js`.
- Keeps refund, payout, and sandbox operations strictly opt-in at both the SDL and resolver levels.
- Coalesces concurrent relational lookups (such as `PaymosPaymentChannelDeposit.paymentChannel` and `PaymosRefund.invoice`) per request without cross-request cache leaks.
- Maps upstream errors to static GraphQL `extensions.code` values without leaking credentials or raw error bodies.

```ts
import {
  PaymosClient,
  createPaymosExecutableSchema,
  createPaymosGraphQLContext,
} from "@paymos/graphql"
import { createYoga } from "graphql-yoga"

const client = new PaymosClient({
  apiKey: process.env.PAYMOS_API_KEY!,
  apiSecret: process.env.PAYMOS_API_SECRET!,
})

const schema = createPaymosExecutableSchema({
  client,
  authorize: async (action, ctx) => {
    if (!ctx.merchantUser) {
      return false
    }
  },
})

export const yoga = createYoga({
  schema,
  context: ({ request }) => ({
    merchantUser: authenticate(request),
    ...createPaymosGraphQLContext({ client }),
  }),
})
```
