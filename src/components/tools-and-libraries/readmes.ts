/**
 * README HTML of each library on the code page, by library id.
 *
 * The READMEs are large (well over a megabyte together). They are rendered
 * into the page once, on the server; passing them to the island as props
 * would embed all of them a second time for hydration. So the server fills
 * this store before rendering, and the browser reads the HTML back from the
 * server-rendered markup.
 */
const readmes = new Map<string, string>()
let collected = false

/** Server: called by `code-page.astro` before the list renders. */
export function setReadmes(entries: Record<string, string>) {
  for (const [id, html] of Object.entries(entries)) readmes.set(id, html)
}

export function getReadme(id: string) {
  if (!collected && typeof document !== "undefined") {
    collected = true
    for (const element of document.querySelectorAll<HTMLElement>(
      "[data-readme]",
    )) {
      readmes.set(element.dataset.readme!, element.innerHTML)
    }
  }
  return readmes.get(id) ?? ""
}

const text = new Map<string, string>()

/** A README as plain text, for the search box. */
export function getReadmeText(id: string) {
  let value = text.get(id)
  if (value === undefined) {
    value = getReadme(id).replace(/<[^>]+>/g, " ")
    text.set(id, value)
  }
  return value
}
