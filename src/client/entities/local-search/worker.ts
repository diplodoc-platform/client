import type {SearchConfig, SearchRequest} from './types';
import type {SearchWorkerApi} from './worker-api';

// Both classic scripts register their API on the worker global. Only local
// search loads a generated index and registry during initialization.
const worker = globalThis as unknown as {
    config: SearchConfig;
    api: SearchWorkerApi;
    importScripts(url: string): void;
    onmessage: (event: MessageEvent<SearchRequest>) => void;
};

async function execute(request: SearchRequest) {
    switch (request.type) {
        case 'init':
            worker.config = request.config;
            worker.importScripts(request.api);
            return worker.api.init?.();
        case 'suggest':
            return worker.api.suggest(
                request.query,
                request.count,
                ...(request.group ? [request.group] : []),
            );
        case 'search':
            return worker.api.search(
                request.query,
                request.count,
                request.page,
                request.tags,
                ...(request.group ? [request.group] : []),
            );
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
