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
            tags,
            page: 2,
        });
        expect(searchLink(options.link, '')).toBe(options.link);
    });

    it('excludes private and duplicate tags and drops invalid page numbers', () => {
        expect(readSearchParams('?query=test+query&tags=A,a,_private,%ZZ&page=-2')).toEqual({
            query: 'test query',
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

    it('shares one lazily initialized worker and uses the publication base for nested pages', async () => {
        base.href = '/docs/';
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

    it('refuses missing resources and cross-origin scripts before starting a worker', async () => {
        const worker = vi.fn();
        vi.stubGlobal('Worker', worker);
        const provider = new LocalSearchProvider({...options, api: 'https://other.test/script'});

        await expect(provider.suggest('test')).rejects.toThrow('Missing local search resources');

        vi.stubGlobal('__DATA__', {search: {resources}});
        await expect(provider.search('test')).rejects.toThrow('publication origin');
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
