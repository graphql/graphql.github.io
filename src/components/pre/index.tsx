import cn from "clsx"
import type { ComponentPropsWithoutRef, FC, ReactElement } from "react"

import { classes as buttonClasses } from "@/components/docs/button"
import { CopyToClipboard } from "@/components/docs/copy-to-clipboard"
import {
  CsharpIcon,
  GraphQLIcon,
  JavaScriptIcon,
  PythonIcon,
  TerminalIcon,
  TypeScriptIcon,
  WordWrapIcon,
} from "@/components/docs/icons"

import classes from "./pre.module.css"
import { CodeBlockLabel } from "./code-block-label"

export interface PreProps extends ComponentPropsWithoutRef<"pre"> {
  "data-filename"?: string
  "data-copy"?: ""
  "data-language"?: string
  "data-word-wrap"?: ""
  icon?: FC<{ className?: string }>
  containerClassName?: string
}

/** Icon shown next to the filename, picked from the fence language. */
const LANGUAGE_ICONS: Record<string, FC<{ className?: string }>> = {
  js: JavaScriptIcon,
  jsx: JavaScriptIcon,
  ts: TypeScriptIcon,
  tsx: TypeScriptIcon,
  sh: TerminalIcon,
  bash: TerminalIcon,
  csharp: CsharpIcon,
  cs: CsharpIcon,
  "c#": CsharpIcon,
  graphql: GraphQLIcon,
  python: PythonIcon,
  py: PythonIcon,
}

/**
 * Code block. Static markup: the copy and word-wrap buttons are wired up by
 * the delegated listeners in `src/layouts/code-block-script.astro`, so a page
 * of code samples ships no component JavaScript.
 */
export function Pre({
  children,
  className,
  "data-filename": filename,
  "data-copy": copy,
  "data-language": language,
  "data-word-wrap": hasWordWrap,
  icon: Icon = language ? LANGUAGE_ICONS[language] : undefined,
  containerClassName,
  ...props
}: PreProps): ReactElement {
  const copyButton = copy === "" && (
    <CopyToClipboard
      tabIndex={props.tabIndex}
      className={cn(
        "-mr-1.5 !border-0 hover:bg-neu-100 hover:duration-0 dark:hover:bg-neu-50",
        filename && "_ml-auto",
      )}
    />
  )

  return (
    <div
      className={cn(classes.pre, "relative", containerClassName)}
      data-code-block=""
    >
      {filename && (
        <CodeBlockLabel
          text={filename}
          icon={Icon}
          button={copyButton}
          className="rounded-t-md border border-b-0 border-neu-200 bg-neu-0/[.64] backdrop-blur-[6px] dark:border-neu-50"
        />
      )}
      <pre
        className={cn(
          "overflow-x-auto border border-neu-200 py-4 subpixel-antialiased focus-visible:gql-focus-outline contrast-more:contrast-150 dark:border-neu-50",
          filename ? "rounded-b-md" : "rounded-md",
          className,
        )}
        {...props}
      >
        {children}
      </pre>
      <div
        className={cn(
          "_opacity-0 _transition [div:hover>&]:_opacity-100 focus-within:_opacity-100",
          "_flex _gap-1 _absolute _right-4",
          filename ? "_top-14" : "_top-2",
        )}
      >
        {hasWordWrap === "" && (
          <button
            type="button"
            data-toggle-word-wrap=""
            className={cn(
              "_transition focus-visible:nextra-focusable",
              buttonClasses.border,
              "_rounded-md _p-1.5",
              "md:_hidden",
            )}
            title="Toggle word wrap"
          >
            <WordWrapIcon height="16" />
          </button>
        )}
        {!filename && copyButton}
      </div>
    </div>
  )
}
