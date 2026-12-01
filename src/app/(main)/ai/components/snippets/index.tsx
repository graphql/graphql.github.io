"use client"

import { Code } from "@/components/docs/code"

import { Pre } from "@/components/pre"

import NumbersIntrospection from "./numbers-introspection.mdx?react"
import NumbersResponse from "./numbers-response.mdx?react"
import NumbersSchema from "./numbers-schema.mdx?react"
import StepIntrospection from "./step-introspection.mdx?react"
import StepPrompt from "./step-prompt.mdx?react"
import StepQuery from "./step-query.mdx?react"
import StepResponse from "./step-response.mdx?react"
import UseCaseAgents from "./use-case-agents.mdx?react"
import UseCaseMcp from "./use-case-mcp.mdx?react"
import UseCaseRag from "./use-case-rag.mdx?react"
import WhyComposable from "./why-composable.mdx?react"
import WhySelfDescribing from "./why-self-describing.mdx?react"
import WhyStronglyTyped from "./why-strongly-typed.mdx?react"

const components = { pre: Pre, code: Code }

export function NumbersSchemaSnippet() {
  return <NumbersSchema components={components} />
}

export function NumbersIntrospectionSnippet() {
  return <NumbersIntrospection components={components} />
}

export function NumbersResponseSnippet() {
  return <NumbersResponse components={components} />
}

export function StepPromptSnippet() {
  return <StepPrompt components={components} />
}

export function StepIntrospectionSnippet() {
  return <StepIntrospection components={components} />
}

export function StepQuerySnippet() {
  return <StepQuery components={components} />
}

export function StepResponseSnippet() {
  return <StepResponse components={components} />
}

export function UseCaseMcpSnippet() {
  return <UseCaseMcp components={components} />
}

export function UseCaseRagSnippet() {
  return <UseCaseRag components={components} />
}

export function UseCaseAgentsSnippet() {
  return <UseCaseAgents components={components} />
}

export function WhySelfDescribingSnippet() {
  return <WhySelfDescribing components={components} />
}

export function WhyStronglyTypedSnippet() {
  return <WhyStronglyTyped components={components} />
}

export function WhyComposableSnippet() {
  return <WhyComposable components={components} />
}
