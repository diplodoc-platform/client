import {describe, expect, it, vi} from 'vitest';

import {createQueryClient} from '@/client/shared/libs/query';

import {createPageService} from './page-service';
import {assertSerializable, serializePageRequest} from './serializable';

describe('page data boundary', () => {
    it('uses an order-independent JSON key, including prototype-looking names', () => {
        const first = JSON.parse(
            '{"__proto__":{"x":1},"constructor":"page","nested":{"b":2,"a":1}}',
        );
        const second = JSON.parse(
            '{"nested":{"a":1,"b":2},"constructor":"page","__proto__":{"x":1}}',
        );

        expect(serializePageRequest(first)).toBe(serializePageRequest(second));
        expect(serializePageRequest(first)).not.toBe(
            serializePageRequest({constructor: 'page', nested: {a: 1, b: 2}}),
        );
        expect(serializePageRequest(first)).toContain('__proto__');
        expect({}).not.toHaveProperty('x');
    });

    it.each([undefined, Number.NaN, new Date(), new Request('https://docs.test'), () => undefined])(
        'rejects non-JSON values instead of silently changing cache identity',
        (value) => {
            expect(() => assertSerializable(value)).toThrow(TypeError);
        },
    );

    it('rejects cycles but allows repeated JSON values', () => {
        const cycle: Record<string, unknown> = {};
        cycle.next = cycle;

        expect(() => assertSerializable(cycle)).toThrow(TypeError);
        const shared = {x: 1};
        expect(() => assertSerializable({left: shared, right: shared})).not.toThrow();
    });

    it('normalizes before loading, strips fragments, and deduplicates requests by all fields', async () => {
        const load = vi.fn(
            async (_request: unknown) => ({kind: 'page', data: {title: 'Page'}}) as const,
        );
        const resolver = vi.fn(({url}: {url: URL}) => ({
            path: url.pathname,
            search: url.search,
            hash: url.hash,
        }));
        const service = createPageService({id: 'fixture', resolveRequest: resolver}, {load});
        const client = createQueryClient();

        await service.load(
            client,
            {url: new URL('https://docs.test/a?q=1#first'), params: {}},
            new AbortController().signal,
        );
        await service.load(
            client,
            {url: new URL('https://docs.test/a?q=1#second'), params: {}},
            new AbortController().signal,
        );
        await service.load(
            client,
            {url: new URL('https://docs.test/a?q=2'), params: {}},
            new AbortController().signal,
        );

        expect(load).toHaveBeenCalledTimes(2);
        expect(load.mock.calls[0][0]).toEqual({path: '/a', search: '?q=1', hash: ''});
        client.clear();
    });

    it('does not call a source for an already cancelled route', async () => {
        const load = vi.fn(async () => ({kind: 'page', data: null}) as const);
        const service = createPageService({id: 'fixture', resolveRequest: () => 'page'}, {load});
        const controller = new AbortController();
        controller.abort();
        const client = createQueryClient();

        await expect(
            service.load(
                client,
                {url: new URL('https://docs.test/a'), params: {}},
                controller.signal,
            ),
        ).rejects.toThrow();
        expect(load).not.toHaveBeenCalled();
        client.clear();
    });
});
