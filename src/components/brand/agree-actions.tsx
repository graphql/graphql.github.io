import { useState } from "react"

/** Download links on the brand page, unlocked by accepting the guidelines. */
export function AgreeActions() {
  const [agree, setAgree] = useState(false)
  return (
    <div className="flex flex-col items-center gap-5 rounded border bg-zinc-100 p-5 dark:bg-zinc-800">
      <div className="flex gap-2">
        <input
          id="agree"
          type="checkbox"
          checked={agree}
          onChange={event => setAgree(event.target.checked)}
        />
        <label htmlFor="agree" className="cursor-pointer">
          I have read and accept the brand and trademark guidelines.
        </label>
      </div>
      <a
        {...(agree
          ? { href: "/img/brand/graphql-brand-assets.zip" }
          : {
              className: "cursor-not-allowed text-gray-500 dark:text-gray-400",
            })}
      >
        Download Logo Files
      </a>
      <a
        {...(agree
          ? { href: "mailto:info@graphql.org?subject=Trademark%20Request" }
          : {
              className: "cursor-not-allowed text-gray-500 dark:text-gray-400",
            })}
      >
        Request Permission
      </a>
    </div>
  )
}
