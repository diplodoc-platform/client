import {describe, expect, it, vi} from 'vitest';
import {RouterContextProvider} from 'react-router';

import {createPageService} from '@/client/entities/page/lib/page-service';
import type {PageResult} from '@/client/entities/page';
import {createQueryClient} from '@/client/shared/libs/query';

import {createPageLoader} from './page-route';

const fallback = {
    kind: 'redirect',
    location: '/docs/article',
    preserveFragment: true,
} as const;

describe('navigation fragment on redirects', () => {
    it('uses the latest navigation fragment for a cached fallback without changing page identity', async () => {
        const source = vi.fn(async () => fallback);
        const service = createPageService<unknown, unknown>(
            {id: 'fixture', resolveRequest: ({url}) => url.pathname},
            {load: source},
        );
        const queryClient = createQueryClient();
        let navigation = new URL('https://docs.test/docs/old#one');
        const loader = createPageLoader(service, queryClient, () => navigation);

        for (const hash of ['#one', '#two', '']) {
            navigation = new URL('https://docs.test/docs/old' + hash);
            const response: unknown = await loader({
                request: new Request('https://docs.test/docs/old'),
                params: {},
                context: new RouterContextProvider(),
                url: new URL('https://docs.test/docs/old'),
                pattern: '/docs/*',
            }).catch((error: unknown) => error);

            expect(response).toBeInstanceOf(Response);
            expect((response as Response).headers.get('location')).toBe('/docs/article' + hash);
        }
        expect(source).toHaveBeenCalledTimes(1);
        const query = queryClient.getQueryCache().getAll()[0];
        expect(query.queryKey).toEqual(['diplodoc.page', 'fixture', '"/docs/old"']);
        expect(query.state.data).toEqual(fallback);
        expect(JSON.stringify(query.state.data)).not.toMatch(/#one|#two/u);
        queryClient.clear();
    });

    it.each([
        [{...fallback, location: '/docs/article#own'}, '/docs/article#own'],
        [{...fallback, location: '/docs/article#'}, '/docs/article#'],
        [{...fallback, preserveFragment: false}, '/docs/article'],
    ] as const)(
        'keeps an explicit target fragment or an ordinary redirect: %j',
        async (result, expected) => {
            const service = createPageService<unknown, unknown>(
                {id: 'fixture', resolveRequest: () => 'old'},
                {load: async () => result},
            );
            const queryClient = createQueryClient();
            const loader = createPageLoader(
                service,
                queryClient,
                () => new URL('https://docs.test/docs/old#source'),
            );
            const response: unknown = await loader({
                request: new Request('https://docs.test/docs/old'),
                params: {},
                context: new RouterContextProvider(),
                url: new URL('https://docs.test/docs/old'),
                pattern: '/docs/*',
            }).catch((error: unknown) => error);

            expect((response as Response).headers.get('location')).toBe(expected);
            queryClient.clear();
        },
    );

    it('never borrows a fragment from a different pending navigation', async () => {
        const service = createPageService<unknown, unknown>(
            {id: 'fixture', resolveRequest: () => 'old'},
            {load: async () => fallback},
        );
        const queryClient = createQueryClient();
        const loader = createPageLoader(
            service,
            queryClient,
            () => new URL('https://docs.test/docs/other#unrelated'),
        );
        const response: unknown = await loader({
            request: new Request('https://docs.test/docs/old'),
            params: {},
            context: new RouterContextProvider(),
            url: new URL('https://docs.test/docs/old'),
            pattern: '/docs/*',
        }).catch((error: unknown) => error);

        expect((response as Response).headers.get('location')).toBe('/docs/article');
        queryClient.clear();
    });

    it('does not apply a late redirect after its navigation is cancelled', async () => {
        let finish!: (result: PageResult<unknown>) => void;
        const pending = new Promise<PageResult<unknown>>((resolve) => {
            finish = resolve;
        });
        const source = vi.fn(() => pending);
        const service = createPageService<unknown, unknown>(
            {id: 'fixture', resolveRequest: () => 'old'},
            {load: source},
        );
        const queryClient = createQueryClient();
        const getNavigationUrl = vi.fn(() => new URL('https://docs.test/docs/fast#current'));
        const loader = createPageLoader(service, queryClient, getNavigationUrl);
        const controller = new AbortController();
        const loading = loader({
            request: new Request('https://docs.test/docs/old', {signal: controller.signal}),
            params: {},
            context: new RouterContextProvider(),
            url: new URL('https://docs.test/docs/old'),
            pattern: '/docs/*',
        });
        const rejected = expect(loading).rejects.toThrow();
        controller.abort();
        finish(fallback);

        await rejected;
        expect(getNavigationUrl).not.toHaveBeenCalled();
        queryClient.clear();
    });
});
