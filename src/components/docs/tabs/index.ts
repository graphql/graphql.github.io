import TabAstro from "./tab.astro"
import TabsAstro from "./tabs.astro"

export const Tab = TabAstro
export const Tabs = Object.assign(TabsAstro, { Tab: TabAstro })
