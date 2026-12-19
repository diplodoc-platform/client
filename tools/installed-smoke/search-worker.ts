import type {ISearchProviderConfig, ISearchWorkerApi, ISearchWorkerConfig} from '@diplodoc/client';

// Existing search extensions extend the published interface with their index files.
interface IndexConfig extends ISearchWorkerConfig {
    resources: {index: string; registry: string};
}

export const config: IndexConfig = {
    base: '/docs',
    mark: 'mark',
    resources: {index: 'index.js', registry: 'registry.js'},
};

export const provider: ISearchProviderConfig = {
    lang: 'en',
    api: 'api.js',
    link: 'search.html',
    depth: 1,
};

export const api: ISearchWorkerApi = {
    init() {},
    async suggest(query) {
        return [{type: 'page' as const, title: query, description: query, link: 'index.html'}];
    },
    async search() {
        return {items: [], total: 0};
    },
};
