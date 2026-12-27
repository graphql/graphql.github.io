import { expect, test } from "@playwright/test"

// Between the xl breakpoint and ~1490px the layout touches the viewport edge,
// so nothing may stick out past it.
for (const width of [1280, 1443, 1920]) {
  test(`table of contents does not scroll the page sideways at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/learn/schema/")
    await expect(page.locator("nav.nextra-toc")).toBeVisible()

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
}
