import type {ISearchProvider, SearchProject} from '@diplodoc/components';
import type {SearchData, SearchProviderExtended} from '../types';

export function localSearchGroups(config: SearchData) {
    return config.provider === 'local' ? config.resources?.groups : undefined;
}

export function resolveSearchGroup(value: string, groups?: SearchProject[]): string {
    return groups?.some((group) => group.value === value) ? value : '';
}

// A new provider identity isolates the suggestion cache while init reuses the worker.
export function withSearchGroup(
    base: SearchProviderExtended | null,
    group: string,
): ISearchProvider | null {
    if (!base || !group) {
        return base;
    }

    return {
        init: base.init,
        suggest: (query) => base.suggest(query, group),
        search: (query, page, count, tags) => base.search(query, page, count, tags, group),
        link: (query, page, tags) => base.link(query, page, tags, group),
    };
}
