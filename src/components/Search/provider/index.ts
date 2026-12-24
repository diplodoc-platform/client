import type {ISearchProvider, ISearchResult} from '@diplodoc/components';
import type {SearchConfig, SearchProviderExtended, WorkerConfig} from '../types';

import {localSearchGroups} from './groups';
import {buildSearchLink} from './utils/searchLink';

export class DefaultSearchProvider implements ISearchProvider, SearchProviderExtended {
    private worker!: Promise<Worker>;

    private config: SearchConfig;

    constructor(config: SearchConfig) {
        this.config = config;
    }

    get groups() {
        return localSearchGroups(this.config);
    }

    init = () => {
        this.worker ??= initWorker({
            ...this.config,
            base: this.base,
            mark: 'Suggest__Item__Marker',
        });
    };

    async suggest(query: string, group?: string) {
        return this.request({
            type: 'suggest',
            group,
            query,
        }) as Promise<ISearchResult[]>;
    }

    async search(query: string, page = 1, count = 10, tags: string[] = [], group?: string) {
        return this.request({
            type: 'search',
            group,
            query,
            page,
            count,
            tags,
        }) as Promise<{items: ISearchResult[]; total: number; tagCounts?: Record<string, number>}>;
    }

    link = (query: string, page = 1, tags: string[] = [], group?: string) =>
        buildSearchLink(this.base, this.config, query, page, tags, group);

    private get base() {
        return window.location.href.split('/').slice(0, -this.config.depth).join('/');
    }

    private async request(message: object) {
        return request(await this.worker, message);
    }
}

const BAD_ORIGIN_ERROR = /Script at '(.*?)' cannot be accessed from origin/;

async function loadWorker() {
    try {
        return new Worker(new URL('../worker/index.ts', import.meta.url));
    } catch (error) {
        if (error instanceof DOMException) {
            const match = BAD_ORIGIN_ERROR.exec(error.message);
            if (match) {
                const url = match[1];
                const blob = new Blob([`importScripts('${url}');`], {type: 'text/javascript'});

                return new Worker(URL.createObjectURL(blob));
            }
        }

        throw error;
    }
}

async function initWorker(config: WorkerConfig) {
    const worker = await loadWorker();

    await request(worker, {...config, type: 'init'});

    return worker;
}

function request(worker: Worker, message: object) {
    const channel = new MessageChannel();

    return new Promise((resolve, reject) => {
        channel.port1.onmessage = (message) => {
            if (message.data.error) {
                reject(message.data.error);
            } else {
                resolve(message.data.result);
            }
        };

        channel.port1.onmessageerror = (message) => {
            reject(message.data.error);
        };

        worker.postMessage(message, [channel.port2]);
    });
}

export function createProvider(config: SearchConfig): DefaultSearchProvider | null {
    if (!config) {
        return null;
    }

    return new DefaultSearchProvider(config);
}

export const SearchProvider = DefaultSearchProvider;
