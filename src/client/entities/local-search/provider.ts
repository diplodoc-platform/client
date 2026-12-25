import type {ISearchProvider, SearchSuggestPageItem} from '@diplodoc/components';

import {localResources, localSearchGroups, resolveSearchGroup} from './groups';
import {searchLink} from './params';
import type {AlgoliaSearchOptions, SearchOptions, SearchRequest, SearchResults} from './types';

interface HttpItem {
    title: string;
    url: string;
    description: string;
}

type ProviderResults = Omit<SearchResults, 'items'> & {items: SearchSuggestPageItem[] | HttpItem[]};

// Components renders these fields as HTML for highlighting. Only accept bare
// emphasis tags from a remote provider, never attributes or arbitrary markup.
function highlight(text: string) {
    return text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('&lt;span class="Suggest__Item__Marker"&gt;', '<mark>')
        .replaceAll('&lt;/span&gt;', '</mark>')
        .replace(/&lt;(\/?(?:b|em|mark|strong))&gt;/gu, '<$1>');
}

function externalPage(item: HttpItem | SearchSuggestPageItem) {
    const link = 'url' in item ? item.url : item.link;
    const url = new URL(link, document.baseURI);
    if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('Unsupported external search result URL');
    }

    return {
        type: 'page' as SearchSuggestPageItem['type'],
        title: highlight(item.title),
        description: highlight(item.description ?? ''),
        link,
    };
}

type AlgoliaInit = Pick<
    AlgoliaSearchOptions,
    'appId' | 'indexName' | 'searchApiKey' | 'querySettings'
> & {
    type: 'init';
    base: string;
    mark: string;
};

function localResource(path: string) {
    const url = new URL(path, document.baseURI);
    if (url.origin !== location.origin || url.protocol !== location.protocol) {
        throw new Error('Local search scripts must use the publication origin');
    }

    return url.href;
}

function readConfig(search: SearchOptions): SearchRequest | AlgoliaInit {
    const base = new URL('.', document.baseURI).href.slice(0, -1);
    const mark = 'Suggest__Item__Marker';
    if (search.provider === 'algolia') {
        // The extension accepts its options directly on the init message.
        const {appId, indexName, searchApiKey, querySettings} = search;
        return {type: 'init', base, mark, appId, indexName, searchApiKey, querySettings};
    }

    if (search.provider === 'external') {
        const {provider, api, endpoint, lang, options} = search;
        return {
            type: 'init',
            api: localResource(api),
            config: {provider, base, endpoint, lang, options},
        };
    }

    const {api, tolerance, confidence} = search;
    // The index is produced after the articles. A small script in the host manifest
    // supplies the final content-addressed paths when the browser loads a page.
    const resources = localResources();
    if (!resources?.index || !resources.registry) {
        throw new Error('Missing local search resources');
    }

    return {
        type: 'init',
        api: localResource(api),
        config: {
            base,
            mark,
            resources,
            ...(tolerance !== undefined && {tolerance}),
            ...(confidence && {confidence}),
        },
    };
}

export class LocalSearchProvider implements ISearchProvider {
    private worker?: Worker;
    private ready?: Promise<void>;
    private readonly pending = new Set<() => void>();

    private readonly options: SearchOptions;

    constructor(options: SearchOptions) {
        this.options = options;
    }

    init() {
        // SearchSuggest calls init on mount. Start a worker only on the first query.
        return () => this.dispose();
    }

    link(query: string, page = 1, tags: string[] = [], group = '') {
        return searchLink(this.options.link, query, page, tags, this.guide(group));
    }

    async suggest(query: string, selection = '') {
        const group = this.guide(selection);
        await this.start();
        const items = await this.request<SearchSuggestPageItem[]>({
            type: 'suggest',
            query,
            count: 10,
            ...(group && {group}),
        });
        return this.remote ? items.map(externalPage) : items;
    }

    async search(query: string, page = 1, count = 10, tags: string[] = [], selection = '') {
        const group = this.guide(selection);
        await this.start();
        const request = {type: 'search' as const, query, count, page, tags, ...(group && {group})};
        if (!this.remote) return this.request<SearchResults>(request);

        const result = await this.request<ProviderResults>(request);
        return {...result, items: result.items.map(externalPage)};
    }

    private guide(value: string) {
        return value && resolveSearchGroup(value, localSearchGroups(this.options));
    }

    private get remote() {
        return this.options.provider === 'external' || this.options.provider === 'algolia';
    }

    private start() {
        if (!this.ready) {
            const init = readConfig(this.options);
            const worker = new Worker(localResource(this.options.worker));
            this.worker = worker;
            const reset = () => {
                if (this.worker === worker) this.dispose();
            };
            worker.onerror = reset;
            this.ready = this.request<void>(init).catch((error: unknown) => {
                reset();
                throw error;
            });
        }

        return this.ready;
    }

    private dispose() {
        this.worker?.terminate();
        this.worker = undefined;
        this.ready = undefined;
        this.pending.forEach((abort) => abort());
    }

    private request<Result>(message: SearchRequest | AlgoliaInit) {
        const worker = this.worker;
        if (!worker) throw new Error('Local search worker is unavailable');

        const {port1, port2} = new MessageChannel();
        return new Promise<Result>((resolve, reject) => {
            const close = () => {
                port1.close();
                this.pending.delete(abort);
            };

            function abort() {
                close();
                reject(new Error('Local search request failed'));
            }

            this.pending.add(abort);
            port1.onmessageerror = abort;
            port1.onmessage = ({data}) => {
                close();
                if (data.error === undefined) resolve(data.result);
                else reject(new Error(data.error));
            };

            try {
                worker.postMessage(message, [port2]);
            } catch (error) {
                close();
                reject(error);
            }
        });
    }
}
