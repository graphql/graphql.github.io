// Combined regex that matches either existing anchor tags OR standalone URLs
// (Link text from Sched can span lines, so `[\s\S]` rather than `.`.)
const COMBINED_REGEX =
  /(<a\s+[^>]*href\s*=\s*[^>]*>[\s\S]*?<\/a>)|(https?:\/\/[^\s<]+)/gi

// Punctuation that ends a sentence rather than the URL before it, as in
// "(https://graphql.org/learn/schema/)". A closing bracket stays when the URL
// opens one itself.
function splitTrailingPunctuation(url: string) {
  let end = url.length
  while (end > 0) {
    const char = url[end - 1]
    if (".,;:!?'\"".includes(char)) end--
    else if (char === ")" && !url.slice(0, end - 1).includes("(")) end--
    else break
  }
  return [url.slice(0, end), url.slice(end)]
}

export function formatDescription(text: string): string {
  return text.replace(COMBINED_REGEX, (match, anchorTag, standaloneUrl) => {
    if (anchorTag) {
      const linkMatch = anchorTag.match(
        /<a\s+([^>]*href\s*=\s*[^>]*)>([\s\S]*?)<\/a>/i,
      )
      if (!linkMatch) return anchorTag

      const [, attributes, content] = linkMatch
      let attrs = attributes

      if (!attrs.includes("rel=")) {
        attrs += ' rel="noopener noreferrer"'
      }

      if (!attrs.includes("target=")) {
        attrs += ' target="_blank"'
      }

      if (!attrs.includes("class=")) {
        attrs += ' class=" typography-link"'
      } else if (!attrs.includes("typography-link")) {
        attrs = attrs.replace(
          /class\s*=\s*["']([^"']*)/gi,
          'class="$1 typography-link',
        )
      }

      const urlContent = content.replace(
        /https?:\/\/[^\s]+/g,
        (url: string) => {
          return url.replace(/^https?:\/\//, "")
        },
      )

      return `<a ${attrs}>${urlContent}</a>`
    } else if (standaloneUrl) {
      const [url, trailing] = splitTrailingPunctuation(standaloneUrl)
      const displayUrl = url.replace(/^https?:\/\//, "")
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="typography-link">${displayUrl}</a>${trailing}`
    }

    return match
  })
}
