import type {Query, QueryClient} from '@/client/shared/libs/query';

import type {PageDataSource, PageRouteLocation, PageRoutingOptions} from '../model/types';
import {assertSerializable, serializePageRequest} from './serializable';

export class PageSourceError extends Error {
    constructor(cause: unknown) {
        super('The page source failed', {cause});
        this.name = 'PageSourceError';
    }
}

export function canTransferPageQuery(query: Query): boolean {
    if (query.queryKey[0] !== 'diplodoc.page') {
        return true;
    }

    const result = query.state.data;

    return Boolean(
        query.state.status === 'success' &&
        result &&
        typeof result === 'object' &&
        'kind' in result &&
        result.kind === 'page',
    );
}

export function createPageService<Request, Page>(
    options: PageRoutingOptions<Request, Page>,
    source: PageDataSource<Request, Page>,
) {
    return {
        id: options.id,
        path: options.path ?? '*',
        selectMetadata(page: Page) {
            return options.selectMetadata?.(page);
        },
        resolveRequest(location: PageRouteLocation): Request {
            const url = new URL(location.url);
            url.hash = '';

            const request = options.resolveRequest({...location, url});
            assertSerializable(request);

            return request;
        },
        queryOptions(request: Request, routeSignal?: AbortSignal) {
            return {
                queryKey: ['diplodoc.page', options.id, serializePageRequest(request)] as const,
                async queryFn(context: {signal: AbortSignal}) {
                    const signal = routeSignal
                        ? AbortSignal.any([context.signal, routeSignal])
                        : context.signal;
                    signal.throwIfAborted();

                    let result;

                    try {
                        result = await source.load(request, {signal});
                    } catch (cause) {
                        throw new PageSourceError(cause);
                    }

                    signal.throwIfAborted();
                    assertSerializable(result);

                    if (!result || !['page', 'redirect', 'error'].includes(result.kind)) {
                        throw new TypeError('The page source returned an invalid result');
                    }

                    if (result.kind === 'page' && !Object.hasOwn(result, 'data')) {
                        throw new TypeError('A page result must contain data');
                    }

                    return result;
                },
                staleTime: Infinity,
                retry: false as const,
            };
        },
        async load(client: QueryClient, location: PageRouteLocation, signal: AbortSignal) {
            signal.throwIfAborted();

            const request = this.resolveRequest(location);
            const queryOptions = this.queryOptions(request, signal);
            const cancel = () => {
                client.cancelQueries({queryKey: queryOptions.queryKey, exact: true});
            };
            signal.addEventListener('abort', cancel, {once: true});

            try {
                return await client.ensureQueryData(queryOptions);
            } finally {
                signal.removeEventListener('abort', cancel);
            }
        },
    };
}

export type PageService = ReturnType<typeof createPageService<unknown, unknown>>;
