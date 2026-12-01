import { Code } from "@/components/docs/code"
import { ComponentPropsWithoutRef } from "react"
import { clsx } from "clsx"

import { Pre } from "@/components/pre"

import DescribeYourData from "./describe-your-data.mdx?react"
import AskForWhatYouWant from "./ask-for-what-you-want.mdx?react"
import GetPredictableResults from "./get-predictable-results.mdx?react"

import _Code1 from "./code1.mdx?react"
import _Code2 from "./code2.mdx?react"
import _Code3 from "./code3.mdx?react"
import _Code4 from "./code4.mdx?react"
export { default as V1 } from "./v1.mdx?react"
export { default as V2 } from "./v2.mdx?react"
export { default as V3 } from "./v3.mdx?react"
export { default as V4 } from "./v4.mdx?react"
export { default as V5 } from "./v5.mdx?react"
export { default as Query } from "./query.mdx?react"
export { default as Schema } from "./schema.mdx?react"
import _QueryHeroFriends from "./query.hero-friends.mdx?react"
import _ResponseHeroFriends from "./response.hero-friends.mdx?react"
import _PredictableResult from "./predictable-result.mdx?react"

const components = {
  pre: Pre,
  code: Code,
}

export const LandingPagePre = (props: ComponentPropsWithoutRef<typeof Pre>) => (
  <Pre
    {...props}
    className={clsx(
      props.className,
      "!bg-neu-0/[.48] backdrop-blur-[6px] [scrollbar-width:none] [&::-webkit-scrollbar]:size-0 max-xs:[&_span]:!text-xs",
    )}
    tabIndex={-1}
  />
)

// Since we use `layout: 'raw'` in index page, only `<a />` element will be replaced, but not
// `<pre />` and `<code />`, for this reason we pass `components` to each MDX partial file.
// This code could be removed in Nextra v4

export const Code1 = () => <_Code1 components={components} />
export const Code2 = () => <_Code2 components={components} />
export const Code3 = () => <_Code3 components={components} />
export const Code4 = () => <_Code4 components={components} />

export const HowItWorks_Schema = () => (
  <DescribeYourData components={components} />
)
export const HowItWorks_Query = () => (
  <AskForWhatYouWant components={components} />
)
export const HowItWorks_Result = () => (
  <GetPredictableResults components={components} />
)

export const QueryHeroFriends = () => (
  <_QueryHeroFriends components={components} />
)
export const ResponseHeroFriends = () => (
  <_ResponseHeroFriends components={components} />
)
