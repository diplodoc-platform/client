import {afterEach, describe, expect, it, vi} from 'vitest';

import {localSearchGroups, withSearchGroup} from './groups';
import {LocalSearchProvider} from './provider';
import type {ExternalSearchOptions, SearchRequest} from './types';

const options: ExternalSearchOptions = {
    provider: 'external',
    worker: '_search/worker.js',
    api: '_search/external-api.js',
    link: '_search/en/index.html',
    lang: 'en',
    endpoint: 'https://search.example.org/query',
    options: {version: 'v1'},
};

async function installWorker(
    suggest: ReturnType<typeof vi.fn>,
    search: ReturnType<typeof vi.fn>,
    scripts: ReturnType<typeof vi.fn>,
    terminate: ReturnType<typeof vi.fn>,
) {
    vi.stubGlobal('api', {suggest, search});
    vi.stubGlobal('config', undefined);
    vi.stubGlobal('importScripts', scripts);
    vi.stubGlobal('onmessage', null);
    await import('./worker');
    vi.stubGlobal(
        'Worker',
        class {
            terminate = terminate;

            postMessage(data: SearchRequest, ports: MessagePort[]) {
                window.onmessage?.(new MessageEvent('message', {data, ports}));
            }
        },
    );
}

describe('Search worker', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.resetModules();
    });

    it('scopes both worker calls to a published guide and keeps one worker across selections', async () => {
        const groups = [{value: 'guides', title: 'Guides'}];
        const resources = {index: 'i.js', registry: 'r.js', groups};
        const suggest = vi.fn().mockResolvedValue([]);
        const search = vi.fn().mockResolvedValue({items: [], total: 0});
        const terminate = vi.fn();
        const scripts = vi.fn();

        vi.stubGlobal('__DATA__', {search: {resources}});
        await installWorker(suggest, search, scripts, terminate);

        expect(localSearchGroups({})).toBe(groups);
        for (const provider of ['algolia', 'external', 'custom']) {
            expect(localSearchGroups({provider})).toBeUndefined();
        }

        const base = new LocalSearchProvider({
            worker: options.worker,
            link: options.link,
            api: 'search.js',
        });
        const cleanup = base.init();

        try {
            const filtered = withSearchGroup(base, 'guides');
            expect(filtered.init()).toBeUndefined();
            await filtered.suggest('doc');
            await filtered.search('doc', 2, 5, ['api']);
            expect(filtered.link('doc', 2, ['api'])).toBe(
                options.link + '?query=doc&tags=api&searchGroup=guides&page=2',
            );
            expect(suggest).toHaveBeenCalledWith('doc', 10, 'guides');
            expect(search).toHaveBeenCalledWith('doc', 5, 2, ['api'], 'guides');

            const all = withSearchGroup(base, '');
            await all.suggest('doc');
            await base.search('doc', 1, 10, [], 'unknown');
            expect(suggest).toHaveBeenLastCalledWith('doc', 10);
            expect(search).toHaveBeenLastCalledWith('doc', 10, 1, []);
            expect(scripts).toHaveBeenCalledOnce();
            expect(terminate).not.toHaveBeenCalled();
        } finally {
            cleanup();
        }

        expect(terminate).toHaveBeenCalledOnce();
    });

    it('serves suggestions and paginated results without an index or an API init method', async () => {
        const item = {
            title: '<mark>Guide</mark> & <img src=x>',
            description: 'A <b>guide</b>',
            url: 'en/guide.html',
        };
        const suggest = vi
            .fn()
            .mockResolvedValue([
                {title: item.title, description: item.description, link: item.url},
            ]);
        const search = vi.fn().mockResolvedValue({items: [item], total: 14, tagCounts: {guide: 2}});
        const scripts = vi.fn();
        const terminate = vi.fn();
        await installWorker(suggest, search, scripts, terminate);

        const provider = new LocalSearchProvider(options);
        const cleanup = provider.init();
        expect(scripts).not.toHaveBeenCalled();

        try {
            const page = {
                type: 'page',
                title: '<mark>Guide</mark> &amp; &lt;img src=x&gt;',
                description: 'A <b>guide</b>',
                link: 'en/guide.html',
            };

            await expect(provider.suggest('a')).resolves.toEqual([page]);
            expect(suggest).toHaveBeenCalledWith('a', 10);
            expect(scripts).toHaveBeenCalledExactlyOnceWith(
                new URL(options.api, document.baseURI).href,
            );
            expect(Reflect.get(globalThis, 'config')).toEqual({
                provider: 'external',
                lang: 'en',
                base: location.origin,
                endpoint: options.endpoint,
                options: options.options,
            });

            await expect(provider.search('guide', 2, 5, ['guide'])).resolves.toEqual({
                items: [page],
                total: 14,
                tagCounts: {guide: 2},
            });
            expect(search).toHaveBeenCalledWith('guide', 5, 2, ['guide']);

            suggest.mockResolvedValueOnce([{...page, link: 'data:text/plain,foo'}]);
            await expect(provider.suggest('bad')).rejects.toThrow(
                'Unsupported external search result URL',
            );

            search.mockRejectedValueOnce(new Error('HTTP 503'));
            await expect(provider.search('failed')).rejects.toThrow('HTTP 503');
        } finally {
            cleanup();
        }

        expect(terminate).toHaveBeenCalledOnce();
    });
});
