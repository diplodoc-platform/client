import type {SearchConfig} from './types';

function isMenuItem({type}: {type: string}) {
    return type !== 'search';
}

// Keep page-only data out of the config sent to the search worker.
export function prepareSearchPage(data: SearchConfig['search']) {
    if (!data) {
        return {};
    }

    const {showPageNavigation, navigation, ...search} = data;
    if (showPageNavigation !== true || !navigation) {
        return {search};
    }

    const {logo, header} = navigation;
    const hasLogo = logo && (logo.text || logo.icon || 'light' in logo);
    const leftItems = header?.leftItems?.filter(isMenuItem) ?? [];
    const rightItems = header?.rightItems?.filter(isMenuItem) ?? [];

    if (!hasLogo && !leftItems.length && !rightItems.length) {
        return {search};
    }

    return {
        search,
        navigation: {
            // The search template sets <base> to the documentation root.
            logo: {...logo, icon: logo?.icon ?? '', url: logo?.url || './'},
            header: {leftItems, rightItems},
        },
    };
}
