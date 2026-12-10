import * as tabsReact from '@diplodoc/tabs-extension/react';

// The published entry is CommonJS. Node ESM exposes it through `default`.
export const useDiplodocTabs =
    tabsReact.useDiplodocTabs ??
    (tabsReact as typeof tabsReact & {default: typeof tabsReact}).default.useDiplodocTabs;

export function loadTabsRuntime() {
    return import('@diplodoc/tabs-extension/runtime');
}
