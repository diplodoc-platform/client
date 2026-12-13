import type {ISearchProvider, SearchSuggestPageItem} from '@diplodoc/components';

import {searchLink} from './params';
import type {LocalSearchOptions, SearchRequest, SearchResources, SearchResults} from './types';

interface SearchWindow extends Window {
    __DATA__?: {search?: {resources?: SearchResources}};
}

function localResource(path: string) {
    const url = new URL(path, document.baseURI);
    if (url.origin !== location.origin || url.protocol !== location.protocol) {
        throw new Error('Local search scripts must use the publication origin');
    }

    return url.href;
}

function readConfig({api, tolerance, confidence}: LocalSearchOptions): SearchRequest {
    // The index is produced after the articles. A small script in the host manifest
    // supplies the final content-addressed paths when the browser loads a page.
    const resources = (window as SearchWindow).__DATA__?.search?.resources;
    if (!resources?.index || !resources.registry) {
        throw new Error('Missing local search resources');
    }

    return {
        type: 'init',
        api: localResource(api),
        config: {
            base: new URL('.', document.baseURI).href.slice(0, -1),
            mark: 'Suggest__Item__Marker',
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

    private readonly options: LocalSearchOptions;

    constructor(options: LocalSearchOptions) {
        this.options = options;
    }

    init() {
        // SearchSuggest calls init on mount. Start a worker only on the first query.
        return () => this.dispose();
    }

    link(query: string, page = 1, tags: string[] = []) {
        return searchLink(this.options.link, query, page, tags);
    }

    async suggest(query: string) {
        await this.start();
        return this.request<SearchSuggestPageItem[]>({type: 'suggest', query, count: 10});
    }

    async search(query: string, page = 1, count = 10, tags: string[] = []) {
        await this.start();
        return this.request<SearchResults>({type: 'search', query, count, page, tags});
    }

    private start() {
        if (!this.ready) {
            const init = readConfig(this.options);
            this.worker = new Worker(localResource(this.options.worker));
            this.worker.onerror = () => this.dispose();
            this.ready = this.request<void>(init);
        }

        return this.ready;
    }

    private dispose() {
        this.worker?.terminate();
        this.worker = undefined;
        this.ready = undefined;
        this.pending.forEach((abort) => abort());
    }

    private request<Result>(message: SearchRequest) {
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
