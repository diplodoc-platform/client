import type {SearchSuggestPageItem} from '@diplodoc/components';

import type {SearchConfig, SearchRequest, SearchResults} from './types';

interface SearchApi {
    init(): Promise<void>;
    suggest(query: string, count: number): Promise<SearchSuggestPageItem[]>;
    search(query: string, count: number, page: number, tags: string[]): Promise<SearchResults>;
}

// The classic search-extension script registers its API on the worker global.
// Loading it in this scope also lets it import the generated index and registry.
const worker = globalThis as unknown as {
    config: SearchConfig;
    api: SearchApi;
    importScripts(url: string): void;
    onmessage: (event: MessageEvent<SearchRequest>) => void;
};

async function execute(request: SearchRequest) {
    switch (request.type) {
        case 'init':
            worker.config = request.config;
            worker.importScripts(request.api);
            return worker.api.init();
        case 'suggest':
            return worker.api.suggest(request.query, request.count);
        case 'search':
            return worker.api.search(request.query, request.count, request.page, request.tags);
        default:
            throw new Error('Unsupported search request');
    }
}

async function respond({data, ports: [port]}: MessageEvent<SearchRequest>) {
    try {
        port.postMessage({result: await execute(data)});
    } catch (error) {
        port.postMessage({error: String(error)});
    } finally {
        port.close();
    }
}

worker.onmessage = (event) => {
    respond(event).catch((error: unknown) => globalThis.reportError(error));
};
