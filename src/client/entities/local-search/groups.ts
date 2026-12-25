import type {ISearchProvider, SearchProject} from '@diplodoc/components';

import type {SearchResources} from './types';

interface SearchWindow extends Window {
    __DATA__?: {search?: {resources?: SearchResources}};
}

export function localResources() {
    return typeof window === 'undefined'
        ? undefined
        : (window as SearchWindow).__DATA__?.search?.resources;
}

export function localSearchGroups(search: {provider?: string}) {
    if (search.provider && search.provider !== 'local') return undefined;

    const groups = localResources()?.groups;
    return Array.isArray(groups) &&
        groups.every(
            (item) =>
                typeof item?.value === 'string' &&
                item.value &&
                typeof item.title === 'string' &&
                item.title,
        )
        ? groups
        : undefined;
}

export function resolveSearchGroup(value: string, groups?: SearchProject[]) {
    return groups?.some((group) => group.value === value) ? value : '';
}

interface GroupProvider extends ISearchProvider {
    suggest(query: string, group?: string): ReturnType<ISearchProvider['suggest']>;
    search(
        query: string,
        page?: number,
        count?: number,
        tags?: string[],
        group?: string,
    ): ReturnType<ISearchProvider['search']>;
    link(query: string, page?: number, tags?: string[], group?: string): string | null;
}

// SearchSuggest caches results per provider, including the unfiltered view.
// The owner initializes and disposes the shared worker once across filter changes.
export function withSearchGroup(base: GroupProvider, group: string): ISearchProvider {
    return {
        init: () => undefined,
        suggest: (query) => base.suggest(query, group),
        search: (query, page, count, tags) => base.search(query, page, count, tags, group),
        link: (query, page, tags) => base.link(query, page, tags, group),
    };
}
