import { visit } from "unist-util-visit"

const MINI_GRAPHIQL_COMPONENT = "InteractiveCodeBlock"
const MINI_GRAPHIQL_PATH = "@/components/interactive-code-block"

/**
 * Turns runnable GraphQL fences into the interactive editor.
 *
 * A `graphql` fence is runnable when its meta contains `graphiql` or its
 * first line is a comment like `# { "graphiql": true, "variables": { … } }`.
 *
 * On content pages the editor is an island that hydrates once the page has
 * painted (`client:paint`): CodeMirror stays off the critical path, and every
 * editor on the page is ready before the reader scrolls to it. Pass
 * `{ island: false }` when the output is a React component.
 */
export const remarkGraphiQLComment =
  ({ island = true } = {}) =>
  ast => {
    const nodes = []

    visit(ast, { type: "code", lang: "graphql" }, node => {
      if ((node.meta || "").split(" ").includes("graphiql")) {
        nodes.push(node)
        return
      }

      const [firstLine] = node.value.split("\n")
      if (/graphiql["']?: ?true/.test(firstLine)) {
        nodes.push(node)
      }
    })

    if (!nodes.length) return

    ast.children.push({
      type: "mdxjsEsm",
      value: `import { ${MINI_GRAPHIQL_COMPONENT} } from "${MINI_GRAPHIQL_PATH}"`,
      data: {
        estree: {
          type: "Program",
          sourceType: "module",
          body: [
            {
              type: "ImportDeclaration",
              source: {
                type: "Literal",
                value: MINI_GRAPHIQL_PATH,
                raw: JSON.stringify(MINI_GRAPHIQL_PATH),
              },
              specifiers: [
                {
                  type: "ImportSpecifier",
                  imported: {
                    type: "Identifier",
                    name: MINI_GRAPHIQL_COMPONENT,
                  },
                  local: { type: "Identifier", name: MINI_GRAPHIQL_COMPONENT },
                },
              ],
            },
          ],
        },
      },
    })

    for (const node of nodes) {
      Object.assign(node, {
        type: "mdxJsxFlowElement",
        name: MINI_GRAPHIQL_COMPONENT,
        attributes: [
          ...(island
            ? [{ type: "mdxJsxAttribute", name: "client:paint", value: null }]
            : []),
          {
            type: "mdxJsxAttribute",
            name: "code",
            // The editor reads the fence, including its comment line.
            value: "```graphql\n" + node.value + "\n```",
          },
        ],
        children: [],
      })
    }
  }
