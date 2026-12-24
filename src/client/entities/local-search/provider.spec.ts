import {afterEach, describe, expect, it, vi} from 'vitest';

import {readSearchParams, searchLink} from './params';
import {LocalSearchProvider} from './provider';
import type {SearchRequest} from './types';

const options = {
    worker: '_search/worker.js',
    api: '_search/api.js',
    link: '_search/ru/index.html',
    tolerance: 0,
    confidence: 'sparsed',
};
const resources = {
    index: '_search/ru/doc-index.js',
    registry: '_search/ru/doc-registry.js',
    language: '_search/ru/language.js',
};

describe('Local search URL', () => {
    it('preserves escaped tag separators, query punctuation, and the publication path', () => {
        const query = 'пример & 1+1';
        const tags = ['first', 'two, three'];
        const link = searchLink(options.link, query, 2, tags);

        expect(link).toContain('tags=first,two%2C%20three');
        expect(readSearchParams(new URL(link, 'https://docs.test/guide/').search)).toEqual({
            query,
            group: '',
            tags,
            page: 2,
        });
        expect(searchLink(options.link, '')).toBe(options.link);
    });

    it('round-trips an encoded guide independently of filter tags and pagination', () => {
        const group = 'Руководство & A+B,1';
        const link = searchLink(options.link, 'docs', 2, ['api'], group);
        expect(readSearchParams(new URL(link, 'https://docs.test/').search)).toEqual({
            query: 'docs',
            page: 2,
            tags: ['api'],
            group,
        });
        expect(searchLink(options.link, '', 1, [], group)).toBe(
            options.link + '?searchGroup=' + encodeURIComponent(group),
        );
    });

    it('excludes private and duplicate tags and drops invalid page numbers', () => {
        expect(readSearchParams('?query=test+query&tags=A,a,_private,%ZZ&page=-2')).toEqual({
            query: 'test query',
            group: '',
            tags: ['a', '%zz'],
            page: 1,
        });
    });
});

describe('Local search worker', () => {
    const base = document.createElement('base');

    afterEach(() => {
        base.remove();
        vi.unstubAllGlobals();
    });

    const bases = ['/docs/', location.origin + '/docs/'];
    it.each(bases)('shares one lazy worker under %s', async (href) => {
        base.href = href;
        document.head.prepend(base);
        vi.stubGlobal('__DATA__', {search: {resources}});
        const loaded = vi.fn();
        const terminated = vi.fn();
        const messages: SearchRequest[] = [];

        vi.stubGlobal(
            'Worker',
            class {
                terminate = terminated;

                constructor(url: string) {
                    loaded(url);
                }

                postMessage(request: SearchRequest, [port]: MessagePort[]) {
                    messages.push(request);
                    const result = request.type === 'search' ? {items: [], total: 0} : [];
                    port.postMessage({result});
                    port.close();
                }
            },
        );

        const provider = new LocalSearchProvider(options);
        const cleanup = provider.init();
        expect(loaded).not.toHaveBeenCalled();

        const [suggestions, results] = await Promise.all([
            provider.suggest('test'),
            provider.search('query', 2, 10, ['guides']),
        ]);
        expect(suggestions).toEqual([]);
        expect(results).toEqual({items: [], total: 0});
        expect(loaded).toHaveBeenCalledExactlyOnceWith(location.origin + '/docs/_search/worker.js');
        expect(messages).toEqual([
            {
                type: 'init',
                api: location.origin + '/docs/_search/api.js',
                config: expect.objectContaining({
                    base: location.origin + '/docs',
                    resources,
                    tolerance: 0,
                    confidence: 'sparsed',
                }),
            },
            {type: 'suggest', query: 'test', count: 10},
            {type: 'search', query: 'query', page: 2, count: 10, tags: ['guides']},
        ]);
        cleanup();
        expect(terminated).toHaveBeenCalledOnce();
    });

    it('starts a new worker after an initialization error reported through its port', async () => {
        vi.stubGlobal('__DATA__', {search: {resources}});
        const terminated = vi.fn();
        let attempts = 0;
        vi.stubGlobal(
            'Worker',
            class {
                terminate = terminated;
                postMessage(request: SearchRequest, [port]: MessagePort[]) {
                    const failed = request.type === 'init' && ++attempts === 1;
                    port.postMessage(failed ? {error: 'Unavailable API'} : {result: []});
                    port.close();
                }
            },
        );

        const provider = new LocalSearchProvider(options);
        const cleanup = provider.init();
        await expect(provider.suggest('first')).rejects.toThrow('Unavailable API');
        expect(terminated).toHaveBeenCalledOnce();
        await expect(provider.suggest('next')).resolves.toEqual([]);
        expect(attempts).toBe(2);
        cleanup();
    });

    it('refuses missing resources and cross-origin scripts before starting a worker', async () => {
        const worker = vi.fn();
        vi.stubGlobal('Worker', worker);
        const provider = new LocalSearchProvider({...options, api: 'https://other.test/script'});

        await expect(provider.suggest('test')).rejects.toThrow('Missing local search resources');

        vi.stubGlobal('__DATA__', {search: {resources}});
        await expect(provider.search('test')).rejects.toThrow('publication origin');
        expect(worker).not.toHaveBeenCalled();
    });

    it('refuses to load scripts from an absolute base on a different origin', async () => {
        base.href = 'https://other.example.test/docs/';
        document.head.prepend(base);
        vi.stubGlobal('__DATA__', {search: {resources}});
        const worker = vi.fn();
        vi.stubGlobal('Worker', worker);

        await expect(new LocalSearchProvider(options).suggest('test')).rejects.toThrow(
            'publication origin',
        );
        expect(worker).not.toHaveBeenCalled();
    });

    it('rejects pending requests on unmount', async () => {
        vi.stubGlobal('__DATA__', {search: {resources}});
        vi.stubGlobal(
            'Worker',
            class {
                terminate = vi.fn();

                postMessage(_request: SearchRequest, [port]: MessagePort[]) {
                    port.close();
                }
            },
        );

        const provider = new LocalSearchProvider(options);
        const cleanup = provider.init();
        const request = provider.suggest('test');
        cleanup();

        await expect(request).rejects.toThrow('Local search request failed');
    });
});

describe('Algolia extension protocol', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('sends public configuration in the init message to the supplied worker', async () => {
        const loaded = vi.fn();
        const messages: unknown[] = [];
        const page = {
            type: 'page',
            title: '<span class="Suggest__Item__Marker">Guide</span>',
            link: '/docs/guide.html',
            description: 'Guide',
        };

        vi.stubGlobal(
            'Worker',
            class {
                terminate = vi.fn();

                constructor(url: string) {
                    loaded(url);
                }

                postMessage(request: {type: string}, [port]: MessagePort[]) {
                    messages.push(request);
                    const result = request.type === 'search' ? {items: [page], total: 1} : [page];
                    port.postMessage({result});
                    port.close();
                }
            },
        );

        const settings = {
            appId: 'DEMO',
            indexName: 'docs-en',
            searchApiKey: 'search-only',
            querySettings: {filters: 'visible'},
        };
        const provider = new LocalSearchProvider({
            ...settings,
            provider: 'algolia',
            worker: '_search/algolia.js',
            link: '_search/en/index.html',
        });
        const cleanup = provider.init();

        try {
            const suggestions = await provider.suggest('Guide');
            const results = await provider.search('Guide', 2, 5, ['public']);

            expect(suggestions[0].title).toBe('<mark>Guide</mark>');
            expect(results.items).toEqual(suggestions);
            expect(loaded).toHaveBeenCalledExactlyOnceWith(location.origin + '/_search/algolia.js');
            expect(messages).toEqual([
                {type: 'init', ...settings, mark: 'Suggest__Item__Marker', base: location.origin},
                {type: 'suggest', query: 'Guide', count: 10},
                {type: 'search', query: 'Guide', page: 2, count: 5, tags: ['public']},
            ]);
        } finally {
            cleanup();
        }
    });
});
